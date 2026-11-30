"use client"

import { useEffect, useState } from "react"
import { CalendarDays, Clock, Lock, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { formatSlotRange } from "@/components/booking/time-slot-selector"
import { showWarning } from "@/lib/toast"
import { formatPKR } from "@/lib/currency"
import { formatYMDForDisplay } from "@/lib/booking-datetime"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"

/**
 * Booking details + "Pay" step. Rendered inside the payment sheet (bottom
 * sheet on phones, modal on desktop). Submitting hands off to Stripe Checkout.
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

  const dateLabel = formatYMDForDisplay(selectedDate, { weekday: "long", month: "long", day: "numeric" })

  return (
    <form onSubmit={handleSubmit} className={cn("space-y-6", className)}>
      {/* Summary */}
      <div className="rounded-2xl bg-secondary p-4">
        <p className="flex items-center gap-2 text-base font-semibold text-foreground">
          <MapPin className="size-4 text-orange" aria-hidden />
          {groundName}
        </p>
        <p className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden />
          {dateLabel || selectedDate}
        </p>
        <ul className="mt-3 space-y-1.5">
          {selectedSlots.map((slotKey) => {
            const [slotId, courtId] = slotKey.split("-")
            const slot = timeSlots?.find((s) => s.id === slotId)
            const court = courts?.find((c) => String(c.id) === courtId)
            return (
              <li key={slotKey} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-foreground">
                  <Clock className="size-3.5 text-muted-foreground" aria-hidden />
                  {slot ? formatSlotRange(slot.startTime, slot.endTime) : "—"}
                </span>
                <span className="text-muted-foreground">{court?.name || `Court ${courtId}`}</span>
              </li>
            )
          })}
        </ul>
        <div className="mt-4 flex items-baseline justify-between border-t border-border pt-3">
          <span className="text-sm font-medium text-muted-foreground">Total</span>
          <span className="text-2xl font-bold tracking-tight text-foreground">{formatPKR(totalPrice)}</span>
        </div>
      </div>

      {/* Details */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="playerName">Full name</Label>
          <Input
            id="playerName"
            value={formData.playerName}
            onChange={(e) => setFormData({ ...formData, playerName: e.target.value })}
            readOnly={profileNameLocked}
            required
            minLength={2}
            maxLength={60}
            autoComplete="name"
            className={cn(profileNameLocked && "cursor-not-allowed bg-secondary text-muted-foreground")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="playerEmail">Email address</Label>
          <Input
            id="playerEmail"
            type="email"
            value={formData.playerEmail}
            onChange={(e) => setFormData({ ...formData, playerEmail: e.target.value })}
            readOnly={profileEmailLocked}
            required
            inputMode="email"
            maxLength={254}
            autoComplete="email"
            className={cn(profileEmailLocked && "cursor-not-allowed bg-secondary text-muted-foreground")}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="specialRequests">
          Special requests <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="specialRequests"
          value={formData.specialRequests}
          onChange={(e) => setFormData({ ...formData, specialRequests: e.target.value })}
          rows={3}
          maxLength={500}
          placeholder="Any special equipment needs, accessibility requirements, etc."
        />
      </div>

      <div className="flex items-start gap-3">
        <Checkbox
          id="terms"
          className="mt-0.5 size-5"
          checked={formData.agreedToTerms}
          onCheckedChange={(checked) => setFormData({ ...formData, agreedToTerms: !!checked })}
        />
        <Label htmlFor="terms" className="block text-sm font-normal leading-relaxed text-muted-foreground">
          I agree to the{" "}
          <a href="/terms" className="font-medium text-foreground underline underline-offset-2">
            terms and conditions
          </a>{" "}
          and{" "}
          <a href="/privacy" className="font-medium text-foreground underline underline-offset-2">
            privacy policy
          </a>
        </Label>
      </div>

      <div className="space-y-2">
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          <Lock className="size-4" aria-hidden />
          {submitting ? "Opening secure checkout…" : `Pay ${formatPKR(totalPrice)}`}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <p className="text-center text-xs text-muted-foreground">Payments are processed securely by Stripe.</p>
      </div>
    </form>
  )
}
