"use client"

import { CalendarDays, Clock, MessageSquare, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AddToCalendarButton } from "@/components/booking/add-to-calendar"
import { formatSlotRange } from "@/components/booking/time-slot-selector"
import { formatPKR } from "@/lib/currency"
import { formatBookingDate, formatBookingId, formatStatusLabel } from "@/lib/booking-ui-utils"
import { canChatForBookingStatus } from "@/lib/chat-utils"
import { zonedDateTimeToDate } from "@/lib/booking-datetime"
import { cn } from "@/lib/utils"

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
    Array.isArray(booking?.slots) && booking.slots.length > 0
      ? booking.slots
      : [{ startTime: booking?.startTime }]

  return slots.reduce((earliest, slot) => {
    const current = String(slot?.startTime || "00:00")
    return toMinutes(current) < toMinutes(earliest) ? current : earliest
  }, "23:59")
}

function canCancelBooking(booking) {
  const earliestStartTime = getEarliestStartTime(booking)
  const slotStart = toLocalDateTime(booking.date, earliestStartTime)
  if (!slotStart) return false
  const minimumNoticeMs = MIN_CANCELLATION_NOTICE_HOURS * 60 * 60 * 1000
  return slotStart.getTime() - Date.now() >= minimumNoticeMs
}

function getBookingSlots(booking) {
  if (Array.isArray(booking?.slots) && booking.slots.length > 0) {
    return booking.slots
  }
  if (booking?.startTime || booking?.endTime || booking?.court) {
    return [
      {
        startTime: booking.startTime,
        endTime: booking.endTime,
        court: booking.court,
      },
    ]
  }
  return []
}

const STATUS_STYLES = {
  confirmed: "bg-accent-green/15 text-foreground",
  completed: "bg-secondary text-muted-foreground",
  pending: "bg-orange/20 text-foreground",
  cancelled: "bg-red-500/10 text-red-700 dark:text-red-400",
}

function StatusPill({ status }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        STATUS_STYLES[status] || "bg-secondary text-muted-foreground"
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          status === "confirmed" ? "bg-accent-green" : status === "pending" ? "bg-orange" : status === "cancelled" ? "bg-red-500" : "bg-gray-400"
        )}
        aria-hidden
      />
      {formatStatusLabel(status)}
    </span>
  )
}

export function PlayerBookingCard({
  booking,
  variant = "upcoming",
  onCancelBooking,
  onLeaveReview,
  onMessageOwner,
}) {
  const isUpcoming = variant === "upcoming"
  const slots = getBookingSlots(booking)
  const canMessage = canChatForBookingStatus(booking.status) && typeof onMessageOwner === "function"
  const cancellable = isUpcoming && booking.status === "confirmed" && canCancelBooking(booking)
  const tooLateToCancel = isUpcoming && booking.status === "confirmed" && !cancellable

  return (
    <article
      className={cn(
        "rounded-3xl bg-card p-4 shadow-soft transition-shadow hover:shadow-lift sm:p-5",
        !isUpcoming && "shadow-none ring-1 ring-border/70 hover:shadow-soft"
      )}
    >
      <div className="flex gap-4">
        <img
          src={booking.groundImage || "/placeholder.svg"}
          alt=""
          className={cn("size-20 shrink-0 rounded-2xl object-cover sm:size-24", !isUpcoming && "opacity-80")}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="min-w-0 truncate text-lg font-semibold text-foreground">{booking.groundName}</h3>
            <StatusPill status={booking.status} />
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-4 shrink-0" aria-hidden />
            {formatBookingDate(booking.date)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{formatBookingId(booking.id)}</p>
        </div>
      </div>

      {slots.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Booked slots">
          {slots.map((slot, idx) => (
            <li
              key={idx}
              className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground"
            >
              <Clock className="size-3.5 text-muted-foreground" aria-hidden />
              {slot.startTime && slot.endTime ? formatSlotRange(slot.startTime, slot.endTime) : "—"}
              <span className="font-normal text-muted-foreground">· Court {slot.court}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {isUpcoming ? "Amount paid" : "Paid"}{" "}
          <span className="text-base font-bold text-foreground">{formatPKR(booking.totalPrice)}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {isUpcoming && booking.status === "confirmed" && (
            <AddToCalendarButton
              size="sm"
              booking={{ id: booking.id, groundName: booking.groundName, date: booking.date, slots }}
            />
          )}
          {canMessage && (
            <Button onClick={() => onMessageOwner(booking)} variant="secondary" size="sm">
              <MessageSquare className="size-4" aria-hidden />
              Message owner
            </Button>
          )}
          {cancellable && (
            <Button
              onClick={() => onCancelBooking(booking.id)}
              variant="ghost"
              size="sm"
              className="text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400"
            >
              Cancel booking
            </Button>
          )}
          {!isUpcoming && booking.status === "completed" && booking.canReview && (
            <Button
              onClick={() => onLeaveReview(booking.id, booking.groundId, booking.groundName)}
              size="sm"
            >
              <Star className="size-4" aria-hidden />
              Leave review
            </Button>
          )}
        </div>
      </div>
      {tooLateToCancel && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Cancellation is only allowed at least 2 hours before the selected slot time.
        </p>
      )}
    </article>
  )
}

export function PlayerBookingCardSkeleton() {
  return (
    <div className="rounded-3xl bg-card p-5 shadow-soft" aria-hidden>
      <div className="flex gap-4">
        <div className="size-20 shrink-0 animate-pulse rounded-2xl bg-secondary sm:size-24" />
        <div className="flex-1 space-y-2.5 pt-1">
          <div className="h-5 w-2/3 animate-pulse rounded-lg bg-secondary" />
          <div className="h-4 w-1/2 animate-pulse rounded-lg bg-secondary" />
          <div className="h-3 w-1/4 animate-pulse rounded-lg bg-secondary" />
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <div className="h-8 w-32 animate-pulse rounded-full bg-secondary" />
        <div className="h-8 w-28 animate-pulse rounded-full bg-secondary" />
      </div>
    </div>
  )
}
