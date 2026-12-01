"use client"

import { useEffect, useState } from "react"
import { Check, Clock, CreditCard } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatSlotRange } from "@/components/booking/time-slot-selector"
import { showWarning } from "@/lib/toast"
import { formatPrice, formatHourShort } from "@/lib/price-format"
import { formatYMDForDisplay } from "@/lib/booking-datetime"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"

function Row({ children, className }) {
  return (
    <div className={cn("flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-[15px]", className)}>{children}</div>
  )
}

/**
 * Booking details + "Pay" step, shown in the payment sheet (bottom sheet on
 * phones, dialog on desktop). Submitting hands off to Stripe Checkout.
 */
export function BookingForm({
  groundName,
  selectedDate,
  selectedSlots,
  timeSlots,
  courts,
  totalPrice,
  onSubmitBooking,
  onCancel,
  courtNoun = "Court",
  className,
}) {
  const { user } = useAuth()
  const [formData, setFormData] = useState({
    playerName: "",
    playerEmail: "",
    specialRequests: "",
    agreedToTerms: false,
  })
  const [submitting, setSubmitting] = useState(false)

  const profileNameLocked = Boolean(user?.name)
  const profileEmailLocked = Boolean(user?.email)

  useEffect(() => {
    if (!user) return
    setFormData((prev) => ({
      ...prev,
      playerName: prev.playerName || user.name || "",
      playerEmail: prev.playerEmail || user.email || "",
    }))
  }, [user])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.agreedToTerms) {
      showWarning("Please agree to the terms and conditions")
      return
    }
    setSubmitting(true)
    try {
      await onSubmitBooking(formData)
    } finally {
      // On success the browser is already navigating to Stripe.
      setSubmitting(false)
    }
  }

  const items = selectedSlots
    .map((slotKey) => {
      const [slotId, courtId] = slotKey.split("-")
      const slot = timeSlots?.find((s) => s.id === slotId)
      const court = courts?.find((c) => String(c.id) === courtId)
      return { slotKey, slot, courtLabel: court?.name || `${courtNoun} ${courtId}` }
    })
    .sort((a, b) => String(a.slot?.startTime).localeCompare(String(b.slot?.startTime)))
  const courtLabels = [...new Set(items.map((i) => i.courtLabel))].join(", ")
  const hoursLabel = items
    .map((i) => (i.slot ? formatHourShort(Number.parseInt(i.slot.startTime, 10)) : ""))
    .filter(Boolean)
    .join(", ")
  const dateLabel = formatYMDForDisplay(selectedDate, { weekday: "long", day: "numeric", month: "long" })

  const fieldCls =
    "w-full border-0 bg-transparent p-0 text-base text-foreground outline-none placeholder:text-muted-foreground read-only:text-muted-foreground"

  return (
    <form onSubmit={handleSubmit} className={cn("space-y-3", className)}>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-orange/15 px-2.5 py-1 text-[13px] font-semibold text-foreground">
        <Clock className="size-3.5 text-orange" aria-hidden />
        Slots held while you check out
      </span>

      {/* Summary */}
      <div className="divide-y divide-border overflow-hidden rounded-[18px] bg-card shadow-soft">
        <Row>
          <span className="min-w-0 truncate font-medium text-foreground">{groundName}</span>
          <span className="shrink-0 text-muted-foreground">{courtLabels}</span>
        </Row>
        <Row>
          <span className="min-w-0 truncate text-foreground">{dateLabel || selectedDate}</span>
          <span className="shrink-0 text-muted-foreground">{hoursLabel}</span>
        </Row>
        {items.map(({ slotKey, slot, courtLabel }) => (
          <Row key={slotKey}>
            <span className="text-muted-foreground">
              {slot ? formatSlotRange(slot.startTime, slot.endTime) : "—"}
              {items.length > 1 && courtLabels.includes(",") ? ` · ${courtLabel}` : ""}
            </span>
            <span className="text-foreground">{slot?.pricePerHour != null ? formatPrice(slot.pricePerHour) : ""}</span>
          </Row>
        ))}
        <Row>
          <span className="font-bold text-foreground">Total</span>
          <span className="font-bold text-foreground">{formatPrice(totalPrice)}</span>
        </Row>
      </div>

      {/* Details: label-above fields in an inset list */}
      <div className="divide-y divide-border overflow-hidden rounded-[18px] bg-card shadow-soft">
        <div className="grid gap-1 px-4 py-2.5">
          <label htmlFor="playerName" className="text-xs font-medium text-muted-foreground">
            Full name
          </label>
          <input
            id="playerName"
            className={fieldCls}
            value={formData.playerName}
            onChange={(e) => setFormData({ ...formData, playerName: e.target.value })}
            readOnly={profileNameLocked}
            required
            minLength={2}
            maxLength={60}
            autoComplete="name"
          />
        </div>
        <div className="grid gap-1 px-4 py-2.5">
          <label htmlFor="playerEmail" className="text-xs font-medium text-muted-foreground">
            Email address
          </label>
          <input
            id="playerEmail"
            type="email"
            className={fieldCls}
            value={formData.playerEmail}
            onChange={(e) => setFormData({ ...formData, playerEmail: e.target.value })}
            readOnly={profileEmailLocked}
            required
            inputMode="email"
            maxLength={254}
            autoComplete="email"
          />
        </div>
        <div className="grid gap-1 px-4 py-2.5">
          <label htmlFor="specialRequests" className="text-xs font-medium text-muted-foreground">
            Special requests (optional)
          </label>
          <textarea
            id="specialRequests"
            className={cn(fieldCls, "min-h-6 resize-none [field-sizing:content]")}
            value={formData.specialRequests}
            onChange={(e) => setFormData({ ...formData, specialRequests: e.target.value })}
            rows={1}
            maxLength={500}
            placeholder="e.g. need bibs for 10 players"
          />
        </div>
      </div>

      <label htmlFor="terms" className="flex cursor-pointer items-center gap-2.5 px-0.5 py-1.5 text-sm text-muted-foreground">
        <input
          id="terms"
          type="checkbox"
          className="peer sr-only"
          checked={formData.agreedToTerms}
          onChange={(e) => setFormData({ ...formData, agreedToTerms: e.target.checked })}
        />
        <span
          className={cn(
            "grid size-[22px] shrink-0 place-items-center rounded-[7px] border-[1.5px] transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
            formData.agreedToTerms ? "border-orange bg-orange text-navy" : "border-slot-muted"
          )}
          aria-hidden
        >
          {formData.agreedToTerms && <Check className="size-3.5" strokeWidth={3} />}
        </span>
        <span>
          I agree to the{" "}
          <a href="/terms" className="font-medium text-foreground underline underline-offset-2">
            Terms
          </a>{" "}
          and{" "}
          <a href="/privacy" className="font-medium text-foreground underline underline-offset-2">
            Privacy Policy
          </a>
        </span>
      </label>

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        <CreditCard className="size-5" aria-hidden />
        {submitting ? "Opening secure checkout…" : `Pay ${formatPrice(totalPrice)}`}
      </Button>
      <p className="text-center text-xs text-muted-foreground">Secure checkout by Stripe. Free cancellation up to 2 hours before.</p>
      <Button type="button" variant="ghost" className="w-full" onClick={onCancel} disabled={submitting}>
        Cancel
      </Button>
    </form>
  )
}
