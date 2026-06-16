"use client"

import { Calendar, Clock, Hash, MapPin, MessageSquare } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatPKR } from "@/lib/currency"
import {
  bookingStatusBadgeClass,
  formatBookingDate,
  formatBookingId,
  formatStatusLabel,
} from "@/lib/booking-ui-utils"
import { canChatForBookingStatus } from "@/lib/chat-utils"
import { cn } from "@/lib/utils"

const MIN_CANCELLATION_NOTICE_HOURS = 2

function toLocalDateTime(dateStr, timeStr) {
  const [year, month, day] = String(dateStr || "").split("-").map(Number)
  const [hour, minute] = String(timeStr || "00:00").split(":").map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day, Number(hour) || 0, Number(minute) || 0, 0, 0)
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

function getPrimaryTimeLabel(booking) {
  const slots = getBookingSlots(booking)
  if (slots.length > 1) {
    return `${slots.length} time slots`
  }
  const start = slots[0]?.startTime || booking.startTime
  const end = slots[0]?.endTime || booking.endTime
  if (start && end) return `${start} – ${end}`
  return start || end || "—"
}

export function PlayerBookingCard({
  booking,
  variant = "upcoming",
  onCancelBooking,
  onLeaveReview,
  onMessageOwner,
}) {
  const isUpcoming = variant === "upcoming"
  const primaryTime = getPrimaryTimeLabel(booking)
  const slots = getBookingSlots(booking)
  const canMessage = canChatForBookingStatus(booking.status) && typeof onMessageOwner === "function"

  return (
    <Card
      className={cn(
        "overflow-hidden border border-gray-200/80 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg",
        isUpcoming ? "border-l-4 border-l-orange bg-white" : "border-l-4 border-l-gray-300 bg-gray-50/40"
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <img
            src={booking.groundImage || "/placeholder.svg"}
            alt={booking.groundName}
            className={cn(
              "h-24 w-full rounded-xl object-cover sm:h-20 sm:w-20",
              !isUpcoming && "opacity-80"
            )}
          />

          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-navy">{booking.groundName}</h3>
                  <Badge className={bookingStatusBadgeClass(booking.status)}>
                    {formatStatusLabel(booking.status)}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-gray-600">
                  <Hash className="size-3.5 shrink-0 text-orange" aria-hidden />
                  <span className="font-medium text-navy">{formatBookingId(booking.id)}</span>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Amount Paid
                </p>
                <p
                  className={cn(
                    "text-xl font-bold",
                    isUpcoming ? "text-orange" : "text-gray-600"
                  )}
                >
                  {formatPKR(booking.totalPrice)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-orange/15 bg-orange/5 px-3 py-2.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">
                  <Calendar className="size-3.5 text-orange" aria-hidden />
                  Date
                </div>
                <p className="text-sm font-semibold text-navy">
                  {formatBookingDate(booking.date)}
                </p>
              </div>
              <div className="rounded-lg border border-navy/10 bg-navy/5 px-3 py-2.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">
                  <Clock className="size-3.5 text-navy" aria-hidden />
                  Time
                </div>
                <p className="text-sm font-semibold text-navy">{primaryTime}</p>
              </div>
            </div>

            {slots.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Slot Details
                </p>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {slots.map((slot, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700"
                    >
                      <span className="font-semibold text-navy">
                        {slots.length > 1 ? `Slot ${idx + 1}:` : "Time Slot:"}
                      </span>{" "}
                      {slot.startTime} – {slot.endTime}
                      <span className="ml-2 inline-flex items-center gap-1 text-gray-600">
                        <MapPin className="size-3" aria-hidden />
                        Court {slot.court}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
              {canMessage && (
                <Button
                  onClick={() => onMessageOwner(booking)}
                  variant="outline"
                  size="sm"
                  className="border-navy text-navy hover:bg-navy/10"
                >
                  <MessageSquare className="mr-1.5 size-3.5" aria-hidden />
                  Message Owner
                </Button>
              )}
              {isUpcoming && booking.status === "confirmed" && canCancelBooking(booking) && (
                <Button
                  onClick={() => onCancelBooking(booking.id)}
                  variant="outline"
                  size="sm"
                  className="border-red-600 text-red-600 hover:bg-red-600 hover:text-white"
                >
                  Cancel Booking
                </Button>
              )}
              {isUpcoming && booking.status === "confirmed" && !canCancelBooking(booking) && (
                <p className="text-xs leading-relaxed text-red-600">
                  Cancellation is only allowed at least 2 hours before the selected slot time.
                </p>
              )}
              {!isUpcoming && booking.status === "completed" && booking.canReview && (
                <Button
                  onClick={() =>
                    onLeaveReview(booking.id, booking.groundId, booking.groundName)
                  }
                  variant="outline"
                  size="sm"
                  className="border-accent-blue text-accent-blue hover:bg-accent-blue hover:text-white"
                >
                  Leave Review
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
