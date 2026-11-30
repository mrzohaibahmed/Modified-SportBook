// lib/booking/checkout-orders.js
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import CheckoutOrder from "@/models/CheckoutOrder";
import Reservation from "@/models/Reservation";

/**
 * Called before opening a new Checkout Session for a reservation group:
 * expires any earlier, still-open session for the same group (e.g. the
 * player came back from Stripe via "back" and is paying again), so one
 * selection can never be paid for twice.
 */
export async function supersedeOpenCheckouts({ stripe, playerId, reservationGroupId }) {
  const open = await CheckoutOrder.find({ playerId, reservationGroupId, status: "open" })
    .select("stripeSessionId")
    .lean();

  for (const order of open) {
    await CheckoutOrder.updateOne({ _id: order._id, status: "open" }, { $set: { status: "superseded" } });
    if (order.stripeSessionId && stripe) {
      try {
        await stripe.checkout.sessions.expire(order.stripeSessionId);
      } catch (error) {
        // Already expired or completed -- a completed one is still
        // finalized (and refunded on conflict) by the webhook.
        console.warn(`Could not expire superseded checkout ${order.stripeSessionId}:`, error?.message);
      }
    }
  }
}

/**
 * Handles Stripe's checkout.session.expired: marks the order expired and
 * releases the slot holds that were kept for it, unless the player has a
 * newer open checkout for the same selection.
 */
export async function releaseExpiredCheckout(session) {
  await connectToDatabase();
  const orderId = session?.metadata?.checkoutOrderId;
  if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) return { released: 0 };

  const order = await CheckoutOrder.findOneAndUpdate(
    { _id: orderId, status: "open" },
    { $set: { status: "expired" } },
    { new: true }
  ).lean();
  if (!order) return { released: 0 };

  const newerOpen = await CheckoutOrder.exists({
    playerId: order.playerId,
    reservationGroupId: order.reservationGroupId,
    status: "open",
  });
  if (newerOpen) return { released: 0 };

  const result = await Reservation.deleteMany({
    reservationGroupId: order.reservationGroupId,
    playerId: order.playerId,
  });
  return { released: result.deletedCount || 0 };
}
