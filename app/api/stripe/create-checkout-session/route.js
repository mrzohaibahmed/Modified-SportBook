import { NextResponse } from "next/server";
import Stripe from "stripe";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";
import Booking from "@/models/Booking";
import TimeBlock from "@/models/TimeBlock";
import Reservation from "@/models/Reservation";
import { getLocalDateString, getFirstBookableHourForDate, parseSlotStartHour, isValidBookableYMD } from "@/lib/booking-datetime";
import { formatPKR } from "@/lib/currency";
import { getAppUrl } from "@/lib/app-url";
import { resolveBookingItemPrices, computeItemsTotalPrice } from "@/lib/dynamic-pricing";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

// POST /api/stripe/create-checkout-session
export async function POST(request) {
  try {
    if (!stripe) {
      return NextResponse.json(
        { message: "Stripe is not configured. Set STRIPE_SECRET_KEY in .env.local" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const {
      playerId,
      ownerId,
      groundId,
      date,
      items, // [{ startTime, endTime, court, pricePerHour }]
      meta, // form data: playerName, playerEmail, etc.
      reservationGroupId,
    } = body;

    if (!playerId || !ownerId || !groundId || !date || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
    }
    if (!reservationGroupId) {
      return NextResponse.json(
        { message: "Missing reservationGroupId. Please re-select your slots and try again." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const ground = await Ground.findById(groundId).lean();
    if (!ground) {
      return NextResponse.json({ message: "Ground not found" }, { status: 404 });
    }

    // Ensure caller still holds valid reservations for all requested items (strong conflict prevention)
    const now = new Date();
    const todayStr = getLocalDateString(now);
    if (!isValidBookableYMD(date, todayStr)) {
      return NextResponse.json({ message: "Booking date must be within the next 30 days" }, { status: 400 });
    }
    const holds = await Reservation.find({
      reservationGroupId,
      playerId,
      groundId,
      date,
      expiresAt: { $gt: now },
    })
      .select("startTime endTime court expiresAt")
      .lean();

    if (!holds || holds.length === 0) {
      return NextResponse.json(
        { message: "Your slot reservation expired. Please select slots again." },
        { status: 409 }
      );
    }

    const holdKey = (h) => `${h.startTime}|${h.endTime}|${Number(h.court)}`;
    const holdSet = new Set(holds.map(holdKey));
    const missing = items.filter((it) => !holdSet.has(`${it.startTime}|${it.endTime}|${Number(it.court)}`));
    if (missing.length > 0) {
      return NextResponse.json(
        { message: "Some selected slots are no longer reserved for you. Please re-select slots and try again." },
        { status: 409 }
      );
    }

    // Reuse `now` for all validations below
    for (const item of items) {
      if (!item.startTime || !item.endTime || item.court == null) {
        return NextResponse.json({ message: "Invalid slot data" }, { status: 400 });
      }
      const sh = parseSlotStartHour(item.startTime);
      if (date === getLocalDateString(now) && sh < getFirstBookableHourForDate(date, now)) {
        return NextResponse.json({ message: "Cannot book time slots in the past" }, { status: 400 });
      }

      const blocked = await TimeBlock.findOne({
        groundId,
        date,
        startTime: item.startTime,
        endTime: item.endTime,
        court: item.court,
        isActive: true,
      }).lean();
      if (blocked) {
        return NextResponse.json({ message: "Selected slot is blocked by owner" }, { status: 409 });
      }

      const conflicting = await Booking.findOne({
        groundId,
        date,
        status: { $in: ["confirmed", "pending"] },
        $or: [
          {
            slots: {
              $elemMatch: {
                startTime: item.startTime,
                endTime: item.endTime,
                court: item.court,
              },
            },
          },
          { startTime: item.startTime, endTime: item.endTime, court: item.court },
        ],
      }).lean();
      if (conflicting) {
        return NextResponse.json({ message: "Selected slot is already booked" }, { status: 409 });
      }
    }

    console.log("🔍 Looking up owner:", { ownerId, groundOwnerId: ground.ownerId });
    
    const owner = await User.findOne({ uid: ownerId }).lean();
    console.log("🔍 Owner found:", { 
      found: !!owner, 
      hasStripeAccountId: !!owner?.stripeAccountId,
      stripeAccountId: owner?.stripeAccountId 
    });
    
    if (!owner) {
      return NextResponse.json(
        { message: `Owner not found in database. OwnerId: ${ownerId}` },
        { status: 400 }
      );
    }
    
    if (!owner.stripeAccountId) {
      return NextResponse.json(
        { 
          message: "Owner does not have a connected Stripe account configured",
          details: `Please ensure owner with uid "${ownerId}" has a stripeAccountId. For testing, you can manually set it in MongoDB to: acct_1StjLeIjNxvurPs3`
        },
        { status: 400 }
      );
    }

    const currency = "pkr";

    const pricedItems = await resolveBookingItemPrices({
      basePrice: ground.pricePerHour,
      dynamicPricingEnabled: !!owner?.dynamicPricingEnabled,
      date,
      items,
    });
    const totalPricePkr = computeItemsTotalPrice(pricedItems);

    // Stripe expects the smallest currency unit.
    // PKR has 2 decimal places, so we send paisa (PKR * 100).
    const amount = Math.round(Number(totalPricePkr || 0) * 100); // PKR paisa

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { message: `Invalid booking total: ${formatPKR(totalPricePkr)}` },
        { status: 400 }
      );
    }

    const platformFee = Math.round(amount * 0.10); // 10% fee for admin (in paisa)

    console.log("🔍 Creating Stripe Checkout Session:", {
      currency,
      amount,
      platformFee,
      ownerStripeAccountId: owner.stripeAccountId,
      groundName: ground.name,
    });

    const appUrl = getAppUrl(request);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: amount,
            product_data: {
              name: `Booking: ${ground.name}`,
              description: `Date: ${date} • Slots: ${items.length}`,
            },
          },
        },
      ],
      success_url: `${appUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/booking/${encodeURIComponent(groundId)}?reservationGroupId=${encodeURIComponent(
        reservationGroupId
      )}&date=${encodeURIComponent(date)}&step=form`,
      customer_email: meta?.playerEmail || undefined,
      payment_intent_data: {
        application_fee_amount: platformFee,
        transfer_data: {
          destination: owner.stripeAccountId,
        },
        metadata: {
          playerId,
          ownerId,
          groundId,
          date,
          reservationGroupId,
          items: JSON.stringify(pricedItems),
          meta: JSON.stringify(meta || {}),
        },
      },
      metadata: {
        playerId,
        ownerId,
        groundId,
        date,
        reservationGroupId,
        items: JSON.stringify(pricedItems),
        meta: JSON.stringify(meta || {}),
      },
    });

    return NextResponse.json({ url: session.url }, { status: 200 });
  } catch (error) {
    console.error("❌ Error creating Stripe Checkout Session:", error);
    console.error("❌ Full error details:", JSON.stringify(error, null, 2));
    
    // Return detailed error message to help debug
    const errorMessage = error.message || "Unknown error";
    const errorType = error.type || "StripeError";
    
    return NextResponse.json(
      { 
        message: "Failed to create checkout session", 
        error: errorMessage,
        errorType: errorType,
        details: error.raw ? error.raw.message : undefined
      },
      { status: 500 }
    );
  }
}

