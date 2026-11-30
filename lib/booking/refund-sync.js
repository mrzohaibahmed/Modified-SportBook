// lib/booking/refund-sync.js
//
// Keeps bookings in step with refunds made OUTSIDE the app (e.g. support
// refunding from the Stripe dashboard), via the charge.refunded webhook.
// Refunds the app issues itself also arrive here; those bookings are
// already cancelled, so only the refund details are refreshed.
import { connectToDatabase } from "@/lib/mongodb";
import Booking from "@/models/Booking";

const ACTIVE_STATUSES = ["confirmed", "pending"];

/** @param {import('stripe').Stripe.Charge} charge */
export async function syncRefundFromStripe(charge) {
  const paymentIntentId =
    typeof charge?.payment_intent === "string" ? charge.payment_intent : charge?.payment_intent?.id;
  if (!paymentIntentId) return { updated: false };

  await connectToDatabase();
  const booking = await Booking.findOne({ paymentIntentId }).lean();
  if (!booking) return { updated: false };

  const fullyRefunded = charge.refunded === true || charge.amount_refunded >= charge.amount;
  const now = new Date();
  const set = {
    refundAmount: (charge.amount_refunded || 0) / 100,
    refundStatus: fullyRefunded ? "succeeded" : "partial",
    refundedAt: booking.refundedAt || now,
  };

  // A full refund means the player no longer has a paid booking: cancel it
  // so the slot becomes bookable again. A partial refund (e.g. a goodwill
  // discount) keeps the booking.
  if (fullyRefunded && ACTIVE_STATUSES.includes(booking.status)) {
    Object.assign(set, { status: "cancelled", cancelledAt: now, cancelledBy: "stripe-refund" });
  }

  await Booking.updateOne({ _id: booking._id }, { $set: set });
  return { updated: true, cancelled: set.status === "cancelled" };
}
