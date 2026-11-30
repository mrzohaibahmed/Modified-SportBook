// lib/booking/conflicts.js
// Batched "is any of these slots already taken?" check shared by the hold,
// checkout and finalize steps (previously one query per slot, per step).
import Booking from "@/models/Booking";
import TimeBlock from "@/models/TimeBlock";

function bookingSlots(booking) {
  if (Array.isArray(booking.slots) && booking.slots.length > 0) return booking.slots;
  return booking.startTime ? [{ startTime: booking.startTime, court: booking.court }] : [];
}

/**
 * @param {{ groundId: string, date: string, slots: Array<{startTime: string, court: number}>,
 *           includeOwnerBlocks?: boolean }} args
 * @returns {Promise<null | { type: "blocked" | "booked", slot: object }>}
 */
export async function findSlotConflict({ groundId, date, slots, includeOwnerBlocks = true }) {
  const startTimes = [...new Set(slots.map((s) => s.startTime))];

  const [blocks, bookings] = await Promise.all([
    includeOwnerBlocks
      ? TimeBlock.find({ groundId, date, isActive: true, startTime: { $in: startTimes } })
          .select("startTime court")
          .lean()
      : [],
    Booking.find({
      groundId,
      date,
      status: { $in: ["confirmed", "pending"] },
      $or: [{ "slots.startTime": { $in: startTimes } }, { startTime: { $in: startTimes } }],
    })
      .select("slots startTime court")
      .lean(),
  ]);

  for (const slot of slots) {
    const court = Number(slot.court);
    if (blocks.some((b) => b.startTime === slot.startTime && Number(b.court) === court)) {
      return { type: "blocked", slot };
    }
    const taken = bookings.some((b) =>
      bookingSlots(b).some((bs) => bs.startTime === slot.startTime && Number(bs.court) === court)
    );
    if (taken) return { type: "booked", slot };
  }
  return null;
}
