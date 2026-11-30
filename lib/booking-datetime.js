// lib/booking-datetime.js
//
// All booking dates and slot times are Lahore wall-clock time. Everything
// here is computed in APP_TIME_ZONE explicitly instead of the machine's own
// timezone: servers (e.g. Vercel) run in UTC, five hours behind Lahore,
// which used to shift "today", past-slot checks, the 2-hour cancellation
// rule and same-day pricing. Works the same in Node and in the browser.

export const APP_TIME_ZONE = "Asia/Karachi"

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
})

function pad2(n) {
  return String(n).padStart(2, "0")
}

/** Wall-clock parts of `date` in APP_TIME_ZONE. */
export function getZonedParts(date = new Date()) {
  const parts = {}
  for (const p of partsFormatter.formatToParts(date)) {
    if (p.type !== "literal") parts[p.type] = Number(p.value)
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour % 24,
    minute: parts.minute,
    second: parts.second,
  }
}

/** Local (Lahore) calendar date YYYY-MM-DD */
export function getLocalDateString(date = new Date()) {
  const p = getZonedParts(date)
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`
}

/** Local (Lahore) hour of day, 0-23. */
export function getLocalHour(date = new Date()) {
  return getZonedParts(date).hour
}

/** Milliseconds APP_TIME_ZONE is ahead of UTC at `date`. */
function getTimeZoneOffsetMs(date) {
  const p = getZonedParts(date)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - Math.floor(date.getTime() / 1000) * 1000
}

/**
 * The instant at which it is `hhmm` on `ymd` in Lahore. Accepts "24:00"
 * (end of the day, i.e. 00:00 the next day). Returns null for bad input.
 */
export function zonedDateTimeToDate(ymd, hhmm = "00:00") {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || "").trim())
  const t = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "00:00").trim())
  if (!d || !t) return null
  const wallClockAsUtc = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]))
  let ts = wallClockAsUtc - getTimeZoneOffsetMs(new Date(wallClockAsUtc))
  // Second pass in case the offset differs at the target instant (DST-safe).
  const offsetAtTarget = getTimeZoneOffsetMs(new Date(ts))
  ts = wallClockAsUtc - offsetAtTarget
  return new Date(ts)
}

/** Calendar arithmetic on YYYY-MM-DD strings (timezone-independent). */
export function addDaysToYMD(ymd, days) {
  const [y, m, d] = String(ymd).split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`
}

/** Day of week (0 = Sunday) of a YYYY-MM-DD date. */
export function getDayOfWeekForYMD(ymd) {
  const [y, m, d] = String(ymd).split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** Human-readable form of a YYYY-MM-DD date, without timezone drift. */
export function formatYMDForDisplay(ymd, options = { year: "numeric", month: "short", day: "numeric" }) {
  const [y, m, d] = String(ymd || "").split("-").map(Number)
  if (!y || !m || !d) return String(ymd || "")
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)))
}

/**
 * For "today", first hour slot index (0–24) that is still bookable.
 * E.g. 8:55 PM → 21 (9 PM hour). Uses ceiling so the current hour is not bookable once it has started.
 */
export function getFirstBookableHourForDate(selectedDate, now = new Date()) {
  if (selectedDate !== getLocalDateString(now)) return 0
  const p = getZonedParts(now)
  return Math.ceil((p.hour * 60 + p.minute) / 60)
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
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

export const MAX_BOOKING_WINDOW_DAYS = 30

/** Latest bookable calendar date (today + MAX_BOOKING_WINDOW_DAYS) as YYYY-MM-DD. */
export function getMaxBookableDateString(fromDate = new Date()) {
  return addDaysToYMD(getLocalDateString(fromDate), MAX_BOOKING_WINDOW_DAYS)
}

/** Real date, not before todayStr, and not more than MAX_BOOKING_WINDOW_DAYS ahead. */
export function isValidBookableYMD(s, todayStr) {
  if (!isValidCalendarYMD(s)) return false
  const trimmed = String(s).trim()
  if (trimmed < todayStr) return false
  if (trimmed > addDaysToYMD(todayStr, MAX_BOOKING_WINDOW_DAYS)) return false
  return true
}
