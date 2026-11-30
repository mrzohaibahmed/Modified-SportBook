// lib/booking/refunds.js
import { getStripe } from "@/lib/stripe";

export class RefundError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "RefundError";
    this.cause = cause;
  }
}

/**
 * Fully refunds a PaymentIntent.
 *
 * Payments here are Connect destination charges (90% transferred to the
 * owner, 10% kept as the application fee), so a full refund also reverses
 * the owner's transfer and returns the platform fee -- otherwise the
 * platform would fund the whole refund itself.
 *
 * `idempotencyKey` must be stable for one logical refund (e.g. per booking
 * or per payment), so retries and races (webhook vs. browser confirm,
 * double-clicked cancel) can never refund twice.
 *
 * @returns {Promise<{ id: string|null, status: string, amount: number|null, alreadyRefunded: boolean }>}
 */
export async function refundPaymentIntent({ paymentIntentId, idempotencyKey, metadata = {} }) {
  const stripe = getStripe();
  if (!stripe) throw new RefundError("Stripe is not configured");
  if (!paymentIntentId) throw new RefundError("Missing payment reference");

  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    const isDestinationCharge = !!paymentIntent?.transfer_data?.destination;

    const refund = await stripe.refunds.create(
      {
        payment_intent: paymentIntentId,
        ...(isDestinationCharge ? { reverse_transfer: true, refund_application_fee: true } : {}),
        metadata,
      },
      { idempotencyKey }
    );
    return { id: refund.id, status: refund.status, amount: refund.amount, alreadyRefunded: false };
  } catch (error) {
    // A refund that already went through (e.g. issued manually from the
    // Stripe dashboard, or an earlier attempt outside the idempotency
    // window) is the outcome we wanted.
    if (error?.code === "charge_already_refunded") {
      return { id: null, status: "succeeded", amount: null, alreadyRefunded: true };
    }
    throw new RefundError(error?.message || "Refund failed", error);
  }
}
