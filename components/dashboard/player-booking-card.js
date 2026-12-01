"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"
import { formatPrice, formatHourShort } from "@/lib/price-format"
import { formatStatusLabel } from "@/lib/booking-ui-utils"
import { canChatForBookingStatus } from "@/lib/chat-utils"
import { addDaysToYMD, formatYMDForDisplay, getLocalDateString, zonedDateTimeToDate } from "@/lib/booking-datetime"

const MIN_CANCELLATION_NOTICE_HOURS = 2

// Booking times are Lahore wall-clock time; must match the server's
// cancellation rule regardless of the viewer's own timezone.
function toLocalDateTime(dateStr, timeStr) {
  return zonedDateTimeToDate(dateStr, timeStr || "00:00")
}

function toMinutes(timeStr) {
  const [hour, minute] = String(timeStr || "00:00").split(":").map(Number)
  return (Number(hour) || 0) * 60 + (Number(minute) || 0)
}

function getEarliestStartTime(booking) {
  const slots =
    Array.isArray(booking?.slots) && booking.slots.length > 0 ? booking.slots : [{ startTime: booking?.startTime }]
  return slots.reduce((earliest, slot) => {
    const current = String(slot?.startTime || "00:00")
    return toMinutes(current) < toMinutes(earliest) ? current : earliest
  }, "23:59")
}

export function canCancelBooking(booking) {
  const earliestStartTime = getEarliestStartTime(booking)
  const slotStart = toLocalDateTime(booking.date, earliestStartTime)
  if (!slotStart) return false
  const minimumNoticeMs = MIN_CANCELLATION_NOTICE_HOURS * 60 * 60 * 1000
  return slotStart.getTime() - Date.now() >= minimumNoticeMs
}

export function getBookingSlots(booking) {
  if (Array.isArray(booking?.slots) && booking.slots.length > 0) return booking.slots
  if (booking?.startTime || booking?.endTime || booking?.court) {
    return [{ startTime: booking.startTime, endTime: booking.endTime, court: booking.court }]
  }
  return []
}

/** "Today", "Tomorrow" or "Sat 5 Dec" (Lahore dates). */
export function friendlyDate(ymd) {
  if (!ymd) return "—"
  const today = getLocalDateString()
  if (ymd === today) return "Today"
  if (ymd === addDaysToYMD(today, 1)) return "Tomorrow"
  return `${formatYMDForDisplay(ymd, { weekday: "short" })} ${formatYMDForDisplay(ymd, { day: "numeric" })} ${formatYMDForDisplay(ymd, { month: "short" })}`
}

/** "7pm – 9pm" for contiguous hours, otherwise "7pm, 9pm". */
export function timeSpan(slots) {
  const hours = [...new Set(slots.filter((s) => s?.startTime).map((s) => Number.parseInt(s.startTime, 10)))].sort((a, b) => a - b)
  if (!hours.length) return "—"
  const contiguous = hours.every((h, i) => i === 0 || h === hours[i - 1] + 1)
  return contiguous ? `${formatHourShort(hours[0])} – ${formatHourShort(hours[hours.length - 1] + 1)}` : hours.map(formatHourShort).join(", ")
}

const PILL = {
  confirmed: "bg-slot-open-bg text-slot-open-fg",
  pending: "bg-orange/15 text-foreground",
  completed: "bg-secondary text-muted-foreground",
  cancelled: "bg-secondary text-muted-foreground",
}

const actionCls =
  "inline-flex h-[38px] flex-1 items-center justify-center rounded-xl bg-secondary px-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/70 disabled:opacity-50"

export function PlayerBookingCard({ booking, variant = "upcoming", onCancelBooking, onLeaveReview, onMessageOwner }) {
  const isUpcoming = variant === "upcoming"
  const slots = getBookingSlots(booking)
  const courts = [...new Set(slots.map((s) => s.court).filter((c) => c != null))]
  const canMessage = canChatForBookingStatus(booking.status) && typeof onMessageOwner === "function"
  const isConfirmedUpcoming = isUpcoming && booking.status === "confirmed"
  const cancellable = isConfirmedUpcoming && canCancelBooking(booking)
  const hasLocation = typeof booking.groundLatitude === "number" && typeof booking.groundLongitude === "number"
  const directionsUrl = hasLocation
    ? `https://www.google.com/maps/dir/?api=1&destination=${booking.groundLatitude},${booking.groundLongitude}`
    : null

  return (
    <article className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-3 rounded-[20px] bg-card p-2.5 shadow-soft lg:grid-cols-[110px_minmax(0,1fr)_300px]">
      <img
        src={booking.groundImage || "/placeholder.svg"}
        alt=""
        className={cn("aspect-square w-full rounded-[14px] object-cover", !isUpcoming && "opacity-85")}
      />
      <div className="min-w-0 pr-1">
        <h3 className="truncate text-base font-semibold text-foreground">{booking.groundName}</h3>
        <p className="truncate text-[13px] text-muted-foreground">
          {friendlyDate(booking.date)} · {timeSpan(slots)}
        </p>
        <p className="truncate text-[13px] text-muted-foreground">
          {courts.length ? `Court ${courts.join(", ")}` : ""}
          {courts.length ? " · " : ""}
          {formatPrice(booking.totalPrice)}
        </p>
        <span
          className={cn(
            "mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold",
            PILL[booking.status] || "bg-secondary text-muted-foreground"
          )}
        >
          {booking.status === "pending" ? "Pending payment" : formatStatusLabel(booking.status)}
        </span>
      </div>

      <div className="col-span-2 flex gap-2 lg:col-span-1">
        {isUpcoming ? (
          <>
            {directionsUrl && (
              <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className={actionCls}>
                Directions
              </a>
            )}
            {canMessage && (
              <button type="button" className={actionCls} onClick={() => onMessageOwner(booking)}>
                Message
              </button>
            )}
            {isConfirmedUpcoming && (
              <button
                type="button"
                className={cn(actionCls, "text-[#d70015] dark:text-[#ff6961]")}
                onClick={() => onCancelBooking(booking.id)}
                disabled={!cancellable}
                title={cancellable ? undefined : "Cancellation is only allowed at least 2 hours before the slot time."}
              >
                Cancel
              </button>
            )}
          </>
        ) : (
          <>
            {booking.status === "completed" && booking.canReview && (
              <button
                type="button"
                className={actionCls}
                onClick={() => onLeaveReview(booking.id, booking.groundId, booking.groundName)}
              >
                Leave a review
              </button>
            )}
            {booking.groundId && (
              <Link href={`/booking/${booking.groundId}`} className={actionCls}>
                Book again
              </Link>
            )}
          </>
        )}
      </div>
      {isConfirmedUpcoming && !cancellable && (
        <p className="col-span-2 px-1 text-xs text-muted-foreground lg:col-span-3">
          Cancellation is only allowed at least 2 hours before the slot time.
        </p>
      )}
    </article>
  )
}

export function PlayerBookingCardSkeleton() {
  return (
    <div className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-3 rounded-[20px] bg-card p-2.5 shadow-soft" aria-hidden>
      <div className="aspect-square w-full animate-pulse rounded-[14px] bg-secondary" />
      <div className="space-y-2">
        <div className="h-4 w-2/3 animate-pulse rounded bg-secondary" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-secondary" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-secondary" />
      </div>
      <div className="col-span-2 flex gap-2">
        <div className="h-[38px] flex-1 animate-pulse rounded-xl bg-secondary" />
        <div className="h-[38px] flex-1 animate-pulse rounded-xl bg-secondary" />
      </div>
    </div>
  )
}
