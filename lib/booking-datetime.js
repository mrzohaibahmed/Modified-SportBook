/** Browser and Node: local calendar date YYYY-MM-DD */
export function getLocalDateString(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/**
 * For "today", first hour slot index (0–24) that is still bookable.
 * E.g. 8:55 PM → 21 (9 PM hour). Uses ceiling so the current hour is not bookable once it has started.
 */
export function getFirstBookableHourForDate(selectedDate, now = new Date()) {
  if (selectedDate !== getLocalDateString(now)) return 0
  const minutes = now.getHours() * 60 + now.getMinutes()
  return Math.ceil(minutes / 60)
}

export function parseSlotStartHour(startTime) {
  const h = Number.parseInt(String(startTime).split(":")[0], 10)
  return Number.isFinite(h) ? h : 0
}
