import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import Reservation from "@/models/Reservation";
import CheckoutOrder from "@/models/CheckoutOrder";
import {
  getLocalDateString,
  getFirstBookableHourForDate,
  parseSlotStartHour,
  isValidBookableYMD,
} from "@/lib/booking-datetime";
import { getAppUrl } from "@/lib/app-url";
import { resolveBookingItemPrices, computeItemsTotalPrice } from "@/lib/dynamic-pricing";
import { normalizeRequestedSlots, sameSlotSet } from "@/lib/booking/slots";
import { findSlotConflict } from "@/lib/booking/conflicts";
import { supersedeOpenCheckouts } from "@/lib/booking/checkout-orders";
import { getStripe, stripeNotConfiguredResponseBody } from "@/lib/stripe";
import { retrieveOwnerAccount, isAccountPaymentReady } from "@/lib/stripe-connect";
import { requireUser, AuthError } from "@/lib/auth/server-auth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

// Stripe requires expires_at to be at least 30 minutes after creation; a
// minute of margin absorbs clock skew between us and Stripe.
const CHECKOUT_SESSION_TTL_SECONDS = 31 * 60;
// Holds outlive the session slightly, so a payment completed in the last
// second still finds its slots held when the webhook arrives.
const HOLD_GRACE_SECONDS = 5 * 60;
const PLATFORM_FEE_RATE = 0.1;
const CURRENCY = "pkr";

const emailSchema = z.string().email();

function sanitizeMeta(meta, fallbackEmail) {
  const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  const email = text(meta?.playerEmail, 254);
  return {
    playerName: text(meta?.playerName, 100),
    playerEmail: emailSchema.safeParse(email).success ? email : fallbackEmail || "",
    specialRequests: text(meta?.specialRequests, 500),
  };
}

function conflictResponse(message) {
  return NextResponse.json({ message }, { status: 409 });
}

// POST /api/stripe/create-checkout-session
// Body: { groundId, date, reservationGroupId, items?, meta? }
//
// What is being bought is always the caller's own held slots (validated
// against the ground's slot grid) priced on the server -- client-sent
// items/prices are only used to confirm the player is paying for the
// selection they saw.
export async function POST(request) {
  try {
    const { uid: playerId, email: tokenEmail } = await requireUser(request);
    const limited = await checkRateLimit(request, "checkout-session", {
      limit: 10,
      windowMs: 10 * 60 * 1000,
      identifier: playerId,
    });
    if (!limited.allowed) return rateLimitResponse(limited.retryAfterSeconds);

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json(stripeNotConfiguredResponseBody(), { status: 500 });
    }

    const body = await request.json().catch(() => ({}));
    const { groundId, date, items, meta, reservationGroupId } = body;

    if (!groundId || !date || typeof date !== "string") {
      return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
    }
    if (!reservationGroupId || typeof reservationGroupId !== "string") {
      return NextResponse.json(
        { message: "Missing reservationGroupId. Please re-select your slots and try again." },
        { status: 400 }
      );
    }
    if (!mongoose.Types.ObjectId.isValid(groundId)) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    const now = new Date();
    if (!isValidBookableYMD(date, getLocalDateString(now))) {
      return NextResponse.json({ message: "Booking date must be within the next 30 days" }, { status: 400 });
    }

    await connectToDatabase();

    const ground = await Ground.findById(groundId).lean();
    if (!ground || !ground.isActive) {
      return NextResponse.json({ message: "This ground is not available for booking." }, { status: 404 });
    }

    const holds = await Reservation.find({
      reservationGroupId,
      playerId,
      groundId,
      date,
      expiresAt: { $gt: now },
    })
      .select("startTime endTime court")
      .lean();
    if (holds.length === 0) {
      return conflictResponse("Your slot reservation expired. Please select slots again.");
    }

    const held = normalizeRequestedSlots(holds, ground);
    if (!held.ok) {
      return conflictResponse("Your held slots are no longer valid. Please select slots again.");
    }
    const slots = held.slots;

    if (Array.isArray(items) && items.length > 0) {
      const requested = normalizeRequestedSlots(items, ground);
      if (!requested.ok || !sameSlotSet(requested.slots, slots)) {
        return conflictResponse(
          "Some selected slots are no longer reserved for you. Please re-select slots and try again."
        );
      }
    }

    const firstBookableHour = getFirstBookableHourForDate(date, now);
    if (slots.some((s) => parseSlotStartHour(s.startTime) < firstBookableHour)) {
      return NextResponse.json({ message: "Cannot book time slots in the past" }, { status: 400 });
    }

    const conflict = await findSlotConflict({ groundId, date, slots });
    if (conflict) {
      return conflictResponse(
        conflict.type === "blocked" ? "Selected slot is blocked by owner" : "Selected slot is already booked"
      );
    }

    // The payout destination is always the ground's own recorded owner,
    // never a client-supplied value.
    const ownerId = ground.ownerId;
    const owner = await User.findOne({ uid: ownerId }).lean();
    // The owner must be able to receive the transfer: a missing account, one
    // that doesn't exist in this Stripe mode, or unfinished onboarding would
    // otherwise only fail inside Stripe with a generic error.
    const ownerAccount = await retrieveOwnerAccount(stripe, owner?.stripeAccountId);
    if (!isAccountPaymentReady(ownerAccount)) {
      console.error(
        `Checkout blocked: owner ${ownerId} of ground ${groundId} can't receive payments (${
          ownerAccount ? "Stripe setup incomplete" : "no usable Stripe account"
        }).`
      );
      return conflictResponse(
        "This ground can't accept online payments yet. Please contact the ground owner."
      );
    }

    const pricedItems = await resolveBookingItemPrices({
      basePrice: ground.pricePerHour,
      dynamicPricingEnabled: !!owner.dynamicPricingEnabled,
      date,
      items: slots,
    });
    const totalPricePkr = computeItemsTotalPrice(pricedItems);

    // Stripe expects the smallest currency unit: PKR * 100 (paisa).
    const amount = Math.round(totalPricePkr * 100);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ message: "Invalid booking total" }, { status: 400 });
    }
    const platformFee = Math.round(amount * PLATFORM_FEE_RATE);
    const safeMeta = sanitizeMeta(meta, tokenEmail);

    // Only one payable session per selection at a time.
    await supersedeOpenCheckouts({ stripe, playerId, reservationGroupId });

    const expiresAtSeconds = Math.floor(now.getTime() / 1000) + CHECKOUT_SESSION_TTL_SECONDS;
    const order = await CheckoutOrder.create({
      playerId,
      ownerId,
      groundId,
      date,
      reservationGroupId,
      items: pricedItems.map((i) => ({
        startTime: i.startTime,
        endTime: i.endTime,
        court: i.court,
        pricePerHour: i.pricePerHour,
      })),
      meta: safeMeta,
      currency: CURRENCY,
      amount,
      totalPricePkr,
      platformFee,
      ownerStripeAccountId: ownerAccount.id,
      status: "open",
      expiresAt: new Date(expiresAtSeconds * 1000),
    });

    // Small, fixed-size metadata: everything else lives on the order.
    const metadata = {
      checkoutOrderId: String(order._id),
      playerId,
      groundId: String(groundId),
      date,
      reservationGroupId,
    };

    const appUrl = getAppUrl(request);
    let session;
    try {
      session = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          payment_method_types: ["card"],
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: CURRENCY,
                unit_amount: amount,
                product_data: {
                  name: `Booking: ${ground.name}`,
                  description: `Date: ${date} • Slots: ${slots.length}`,
                },
              },
            },
          ],
          success_url: `${appUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${appUrl}/booking/${encodeURIComponent(groundId)}?reservationGroupId=${encodeURIComponent(
            reservationGroupId
          )}&date=${encodeURIComponent(date)}&step=form`,
          customer_email: safeMeta.playerEmail || undefined,
          client_reference_id: String(order._id),
          expires_at: expiresAtSeconds,
          payment_intent_data: {
            application_fee_amount: platformFee,
            transfer_data: { destination: ownerAccount.id },
            metadata,
          },
          metadata,
        },
        { idempotencyKey: `checkout-session-${order._id}` }
      );
    } catch (stripeError) {
      await CheckoutOrder.deleteOne({ _id: order._id });
      throw stripeError;
    }

    await CheckoutOrder.updateOne({ _id: order._id }, { $set: { stripeSessionId: session.id } });

    // Keep the slots held for as long as this session can still be paid,
    // so nobody else can take them while the player is on Stripe's page.
    await Reservation.updateMany(
      { reservationGroupId, playerId, groundId, date },
      { $set: { expiresAt: new Date((expiresAtSeconds + HOLD_GRACE_SECONDS) * 1000) } }
    );

    return NextResponse.json({ url: session.url }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("❌ Error creating Stripe Checkout Session:", error);
    return NextResponse.json(
      { message: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
