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

/**
 * Manual booking date entry: only digits, max 8 (YYYYMMDD), shown as YYYY, YYYY-MM, or YYYY-MM-DD.
 * Prevents native date pickers from accepting extra year digits and "picking" the last four.
 */
export function formatBookingDateDigitsFromRaw(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "").slice(0, 8)
  const y = digits.slice(0, 4)
  const mo = digits.slice(4, 6)
  const da = digits.slice(6, 8)
  if (digits.length <= 4) return y
  if (digits.length <= 6) return `${y}-${mo}`
  return `${y}-${mo}-${da}`
}

export function isValidCalendarYMD(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim())
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return false
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false
  const dt = new Date(y, mo - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d
}

export const MAX_BOOKING_WINDOW_DAYS = 30

/** Latest bookable calendar date (today + MAX_BOOKING_WINDOW_DAYS) as YYYY-MM-DD. */
export function getMaxBookableDateString(fromDate = new Date()) {
  const d = new Date(fromDate)
  d.setDate(d.getDate() + MAX_BOOKING_WINDOW_DAYS)
  return getLocalDateString(d)
}

/** Real date, not before todayStr, and not more than MAX_BOOKING_WINDOW_DAYS ahead. */
export function isValidBookableYMD(s, todayStr) {
  if (!isValidCalendarYMD(s)) return false
  const trimmed = String(s).trim()
  if (trimmed < todayStr) return false
  const [y, mo, d] = todayStr.split("-").map(Number)
  const maxStr = getMaxBookableDateString(new Date(y, mo - 1, d))
  if (trimmed > maxStr) return false
  return true
}
