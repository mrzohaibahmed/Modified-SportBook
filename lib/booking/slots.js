// lib/booking/slots.js
//
// The server-side source of truth for what a bookable slot is. Every slot
// is exactly one hour on the hour ("HH:00" -> next hour, with the last slot
// of the day ending at "24:00", matching the booking UI's grid), on a court
// the ground actually has.
//
// Never trust slot times or court numbers from the client: prices are
// computed per hour from these times, so accepting e.g. 10:00-10:01, or a
// negative-duration slot like 23:00-00:01, let a caller pay a fraction of
// the real price.

export const MAX_SLOTS_PER_BOOKING = 12;

const START_TIME_RE = /^([01]\d|2[0-3]):00$/;

function pad2(n) {
  return String(n).padStart(2, "0");
}

/** "HH:00" -> the slot's canonical end time ("23:00" -> "24:00"). */
export function slotEndTimeFor(startTime) {
  const hour = Number.parseInt(String(startTime).slice(0, 2), 10);
  return `${pad2(hour + 1)}:00`;
}

export function slotKey(slot) {
  return `${slot.startTime}|${slot.endTime}|${Number(slot.court)}`;
}

/**
 * Validates and normalises client-requested (or stored) slots against the
 * ground's grid.
 *
 * @param {Array<{startTime: string, endTime?: string, court: number|string}>} rawSlots
 * @param {{ numberOfCourts?: number }} ground
 * @returns {{ ok: true, slots: Array<{startTime: string, endTime: string, court: number}> }
 *         | { ok: false, message: string }}
 */
export function normalizeRequestedSlots(rawSlots, ground) {
  if (!Array.isArray(rawSlots) || rawSlots.length === 0) {
    return { ok: false, message: "Please select at least one time slot." };
  }
  if (rawSlots.length > MAX_SLOTS_PER_BOOKING) {
    return {
      ok: false,
      message: `You can book at most ${MAX_SLOTS_PER_BOOKING} slots at a time.`,
    };
  }

  const courtCount = Math.max(1, Math.floor(Number(ground?.numberOfCourts) || 1));
  const seen = new Set();
  const slots = [];

  for (const raw of rawSlots) {
    const startTime = typeof raw?.startTime === "string" ? raw.startTime.trim() : "";
    if (!START_TIME_RE.test(startTime)) {
      return { ok: false, message: "Invalid slot time. Slots start on the hour." };
    }

    const endTime = slotEndTimeFor(startTime);
    if (raw?.endTime != null && String(raw.endTime).trim() !== endTime) {
      return { ok: false, message: "Invalid slot time. Each slot is exactly one hour." };
    }

    const court = Number(raw?.court);
    if (!Number.isInteger(court) || court < 1 || court > courtCount) {
      return { ok: false, message: "Invalid court for this ground." };
    }

    const key = `${startTime}|${court}`;
    if (seen.has(key)) {
      return { ok: false, message: "The same slot was selected twice." };
    }
    seen.add(key);
    slots.push({ startTime, endTime, court });
  }

  slots.sort((a, b) => a.startTime.localeCompare(b.startTime) || a.court - b.court);
  return { ok: true, slots };
}

/** True when two slot lists describe exactly the same set of slots. */
export function sameSlotSet(a, b) {
  if (a.length !== b.length) return false;
  const keys = new Set(a.map(slotKey));
  return b.every((s) => keys.has(slotKey(s)));
}
