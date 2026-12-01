"use client"

import Link from "next/link"
import { MessageCircle, Navigation } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AddToCalendarButton } from "@/components/booking/add-to-calendar"
import { formatPrice, formatHourShort } from "@/lib/price-format"
import { formatYMDForDisplay } from "@/lib/booking-datetime"
import { cn } from "@/lib/utils"

/** Orange filled tick that pops in and draws its check (reduced-motion safe). */
export function SuccessCheck({ className }) {
  return (
    <div className={cn("check-anim mx-auto grid size-24 place-items-center rounded-full bg-orange", className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-[50px]">
        <path
          d="M5 12.5l4.5 4.5L19 7"
          fill="none"
          stroke="var(--navy-blue)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

function Row({ label, children, bold = false }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-[15px]">
      <span className={cn(bold ? "font-bold text-foreground" : "text-foreground")}>{label}</span>
      <span className={cn("text-right", bold ? "font-bold text-foreground" : "text-muted-foreground")}>{children}</span>
    </div>
  )
}

function timeSummary(slots) {
  const hours = [...new Set(slots.filter((s) => s.startTime).map((s) => Number.parseInt(s.startTime, 10)))].sort((a, b) => a - b)
  if (!hours.length) return "—"
  const contiguous = hours.every((h, i) => i === 0 || h === hours[i - 1] + 1)
  if (contiguous) return `${formatHourShort(hours[0])} – ${formatHourShort(hours[hours.length - 1] + 1)}`
  return hours.map(formatHourShort).join(", ")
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

  const slots = (selectedSlots || []).map((slotKey) => {
    const [slotId, courtId] = slotKey.split("-")
    const slot = timeSlots?.find((s) => s.id === slotId)
    const court = courts?.find((c) => c.id.toString() === courtId)
    return {
      key: slotKey,
      startTime: slot?.startTime,
      endTime: slot?.endTime,
      court: Number(courtId),
      courtName: court?.name || `Court ${courtId}`,
    }
  })
  const courtLabel = [...new Set(slots.map((s) => s.court))].sort((a, b) => a - b).join(", ")

  const calendarBooking = {
    id: bookingId,
    groundName,
    address: hasLocation ? `${groundLatitude},${groundLongitude}` : "",
    date: selectedDate,
    slots: slots.filter((s) => s.startTime).map(({ startTime, endTime, court }) => ({ startTime, endTime, court })),
  }

  return (
    <div className="mx-auto max-w-[640px] md:rounded-[20px] md:bg-card md:px-6 md:pb-6 md:shadow-soft">
      <div className="px-6 pt-10 text-center">
        <SuccessCheck className="mb-5 mt-5" />
        <h1 className="animate-fade-up text-[28px] font-bold tracking-[-0.02em] text-foreground [animation-delay:450ms]">
          You&apos;re booked
        </h1>
        <p className="animate-fade-up mt-1.5 text-muted-foreground [animation-delay:550ms]">
          Payment received. A confirmation email is on its way.
        </p>
      </div>

      <div className="animate-fade-up mt-6 divide-y divide-border overflow-hidden rounded-[18px] bg-card shadow-soft [animation-delay:650ms] md:bg-background md:shadow-none">
        <Row label="Ground">
          <span className="inline-flex items-center gap-2">
            {groundImage && <img src={groundImage} alt="" className="size-6 rounded-md object-cover" />}
            {groundName}
          </span>
        </Row>
        <Row label="Date">
          {formatYMDForDisplay(selectedDate, { weekday: "long", day: "numeric", month: "long" })}
        </Row>
        <Row label="Time">{timeSummary(slots)}</Row>
        <Row label={courtLabel.includes(",") ? "Courts" : "Court"}>{courtLabel || "—"}</Row>
        {(playerName || playerEmail) && <Row label="Booked by">{playerName || playerEmail}</Row>}
        <Row label="Total paid" bold>
          {formatPrice(totalPrice)}
        </Row>
      </div>

      <div className="mt-4 grid gap-2.5 md:grid-cols-3">
        <AddToCalendarButton booking={calendarBooking} variant="default" size="lg" className="w-full md:col-span-3" />
        {bookingId && (
          <Button asChild size="lg" variant="secondary" className="w-full">
            <Link href={`/messages?booking=${encodeURIComponent(bookingId)}`}>
              <MessageCircle className="size-[18px]" aria-hidden />
              Message owner
            </Link>
          </Button>
        )}
        {navigationUrl && (
          <Button asChild size="lg" variant="secondary" className="w-full">
            <a href={navigationUrl} target="_blank" rel="noopener noreferrer">
              <Navigation className="size-[18px]" aria-hidden />
              Directions
            </a>
          </Button>
        )}
        <Button asChild size="lg" variant="secondary" className="w-full">
          <Link href="/player-dashboard?tab=bookings">View my bookings</Link>
        </Button>
      </div>

      <h2 className="mt-6 text-[13px] font-semibold text-muted-foreground">Good to know</h2>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Arrive 30 minutes before your slot.</li>
        <li>Cancel at least 2 hours in advance.</li>
        <li>Bring a valid ID and your confirmation email.</li>
        <li>Contact the facility directly for any changes or questions.</li>
      </ul>
    </div>
  )
}
