"use client"

import Link from "next/link"
import { CalendarDays, Clock, Hash, MapPin, Navigation } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AddToCalendarButton } from "@/components/booking/add-to-calendar"
import { formatSlotRange } from "@/components/booking/time-slot-selector"
import { formatPKR } from "@/lib/currency"
import { formatYMDForDisplay } from "@/lib/booking-datetime"
import { formatBookingId } from "@/lib/booking-ui-utils"

/** Animated success check (respects prefers-reduced-motion via globals.css). */
export function SuccessCheck({ className }) {
  return (
    <svg className={`check-anim ${className || ""}`} viewBox="0 0 56 56" aria-hidden>
      <circle cx="28" cy="28" r="26" fill="none" stroke="var(--accent-green)" strokeWidth="3" />
      <path
        d="M17 29.5l7.5 7.5L39.5 21"
        fill="none"
        stroke="var(--accent-green)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function BookingConfirmation({
  bookingId,
  groundName,
  groundImage,
  groundLatitude,
  groundLongitude,
  selectedDate,
  selectedSlots,
  timeSlots,
  courts,
  totalPrice,
  playerName,
  playerEmail,
}) {
  const hasLocation =
    typeof groundLatitude === "number" && !Number.isNaN(groundLatitude) &&
    typeof groundLongitude === "number" && !Number.isNaN(groundLongitude)

  const navigationUrl = hasLocation
    ? `https://www.google.com/maps/dir/?api=1&destination=${groundLatitude},${groundLongitude}`
    : null

  const slots = (selectedSlots || [])
    .map((slotKey) => {
      const [slotId, courtId] = slotKey.split("-")
      const slot = timeSlots?.find((s) => s.id === slotId)
      const court = courts?.find((c) => c.id.toString() === courtId)
      return slot
        ? { key: slotKey, startTime: slot.startTime, endTime: slot.endTime, court: Number(courtId), courtName: court?.name || `Court ${courtId}` }
        : { key: slotKey, courtName: court?.name || `Court ${courtId}` }
    })

  const calendarBooking = {
    id: bookingId,
    groundName,
    address: hasLocation ? `${groundLatitude},${groundLongitude}` : "",
    date: selectedDate,
    slots: slots.filter((s) => s.startTime).map(({ startTime, endTime, court }) => ({ startTime, endTime, court })),
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="text-center">
        <SuccessCheck className="mx-auto size-20" />
        <h1 className="animate-fade-up mt-6 text-3xl font-bold tracking-tight text-foreground [animation-delay:500ms] sm:text-4xl">
          You&apos;re booked!
        </h1>
        <p className="animate-fade-up mt-2 text-muted-foreground [animation-delay:600ms]">
          Your booking is confirmed. A confirmation email is on its way.
        </p>
      </div>

      <div className="animate-fade-up mt-8 overflow-hidden rounded-3xl bg-card shadow-lift [animation-delay:700ms]">
        <div className="flex items-center gap-4 p-5">
          <img
            src={groundImage || "/placeholder.svg"}
            alt=""
            className="size-16 shrink-0 rounded-2xl object-cover"
          />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold text-foreground">{groundName}</h2>
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <Hash className="size-3.5" aria-hidden />
              {formatBookingId(bookingId)}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-accent-green/15 px-2.5 py-1 text-xs font-semibold text-foreground">
            Confirmed
          </span>
        </div>

        <dl className="divide-y divide-border border-t border-border">
          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarDays className="size-4" aria-hidden /> Date
            </dt>
            <dd className="text-right text-sm font-semibold text-foreground">
              {formatYMDForDisplay(selectedDate, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 px-5 py-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="size-4" aria-hidden /> Time
            </dt>
            <dd className="space-y-1 text-right text-sm font-semibold text-foreground">
              {slots.map((s) => (
                <p key={s.key}>
                  {s.startTime ? formatSlotRange(s.startTime, s.endTime) : "Time not found"}
                  <span className="font-normal text-muted-foreground"> · {s.courtName}</span>
                </p>
              ))}
            </dd>
          </div>
          {(playerName || playerEmail) && (
            <div className="flex items-start justify-between gap-4 px-5 py-4">
              <dt className="text-sm text-muted-foreground">Booked by</dt>
              <dd className="min-w-0 text-right text-sm">
                {playerName && <p className="font-semibold text-foreground">{playerName}</p>}
                {playerEmail && <p className="break-all text-muted-foreground">{playerEmail}</p>}
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <dt className="text-sm text-muted-foreground">Total paid</dt>
            <dd className="text-xl font-bold tracking-tight text-foreground">{formatPKR(totalPrice)}</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-2 border-t border-border p-5 sm:flex-row">
          <AddToCalendarButton booking={calendarBooking} className="sm:flex-1" />
          {navigationUrl && (
            <Button asChild variant="secondary" className="sm:flex-1">
              <a href={navigationUrl} target="_blank" rel="noopener noreferrer">
                <Navigation className="size-4" aria-hidden />
                Directions
              </a>
            </Button>
          )}
        </div>
      </div>

      <div className="animate-fade-up mt-6 rounded-3xl bg-secondary p-5 [animation-delay:800ms]">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <MapPin className="size-4 text-orange" aria-hidden />
          Before you play
        </h3>
        <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
          <li>Please reach the ground at least 30 minutes before your scheduled time.</li>
          <li>Bring valid ID and your confirmation email.</li>
          <li>Cancellations must be made at least 2 hours in advance.</li>
          <li>Contact the facility directly for any changes or questions.</li>
        </ul>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" className="sm:flex-1">
          <Link href="/player-dashboard?tab=bookings">View my bookings</Link>
        </Button>
        <Button asChild size="lg" variant="secondary" className="sm:flex-1">
          <Link href="/grounds">Book another ground</Link>
        </Button>
      </div>
    </div>
  )
}
