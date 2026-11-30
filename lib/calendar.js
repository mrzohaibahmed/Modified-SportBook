// lib/calendar.js
//
// Client-side "Add to Calendar" helpers. Booking times are Lahore wall-clock
// time, so they're converted with zonedDateTimeToDate before being written as
// UTC timestamps. Nothing here talks to the server.

import { zonedDateTimeToDate } from "@/lib/booking-datetime"

function toIcsStamp(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
}

function escapeIcs(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
}

/** Normalised list of { start: Date, end: Date, court } for a booking. */
export function bookingSlotsToEvents({ date, slots = [] }) {
  return (slots || [])
    .map((s) => {
      const start = zonedDateTimeToDate(date, s.startTime)
      const end = zonedDateTimeToDate(date, s.endTime)
      if (!start || !end) return null
      return { start, end, court: s.court }
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start)
}

/** .ics text with one event per booked slot (Apple Calendar, Outlook, etc.). */
export function buildBookingIcs({ id, groundName, address, date, slots }) {
  const events = bookingSlotsToEvents({ date, slots })
  const now = toIcsStamp(new Date())
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SportBook//Booking//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"]
  events.forEach((ev, i) => {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcs(`${id || "booking"}-${i}`)}@sportbook`,
      `DTSTAMP:${now}`,
      `DTSTART:${toIcsStamp(ev.start)}`,
      `DTEND:${toIcsStamp(ev.end)}`,
      `SUMMARY:${escapeIcs(`${groundName || "SportBook booking"}${ev.court ? ` · Court ${ev.court}` : ""}`)}`,
      ...(address ? [`LOCATION:${escapeIcs(address)}`] : []),
      `DESCRIPTION:${escapeIcs("Booked with SportBook. Please arrive 30 minutes early.")}`,
      "END:VEVENT"
    )
  })
  lines.push("END:VCALENDAR")
  return lines.join("\r\n")
}

/** Triggers a download of the .ics file in the browser. */
export function downloadBookingIcs(booking) {
  const ics = buildBookingIcs(booking)
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `sportbook-${String(booking.date || "booking")}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Google Calendar "create event" link spanning the first start to last end. */
export function googleCalendarUrl({ groundName, address, date, slots }) {
  const events = bookingSlotsToEvents({ date, slots })
  if (!events.length) return null
  const start = events[0].start
  const end = events.reduce((max, ev) => (ev.end > max ? ev.end : max), events[0].end)
  const details = events
    .map((ev) => `Court ${ev.court}: ${ev.start.toISOString()} – ${ev.end.toISOString()}`)
    .join("\n")
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: groundName || "SportBook booking",
    dates: `${toIcsStamp(start)}/${toIcsStamp(end)}`,
    details: `Booked with SportBook.\n${details}`,
  })
  if (address) params.set("location", address)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
