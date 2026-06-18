"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { showWarning } from "@/lib/toast"
import { formatPKR } from "@/lib/currency"
import { useAuth } from "@/contexts/auth-context"

export function BookingForm({
  groundName,
  selectedDate,
  selectedSlots,
  timeSlots,
  courts,
  totalPrice,
  onSubmitBooking,
  onCancel,
}) {
  const { user } = useAuth()
  const [formData, setFormData] = useState({
    playerName: "",
    playerEmail: "",
    specialRequests: "",
    agreedToTerms: false,
  })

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

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!formData.agreedToTerms) {
      showWarning("Please agree to the terms and conditions")
      return
    }
    onSubmitBooking(formData)
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader className="bg-navy text-white rounded-t-lg">
        <CardTitle className="text-2xl">Complete Your Booking &amp; Payment</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {/* Booking Summary */}
        <Card className="mb-6 bg-muted-gray">
          <CardContent className="p-4">
            <h3 className="font-semibold text-navy mb-2">Booking Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium">Ground:</span>
                <p>{groundName}</p>
              </div>
              <div>
                <span className="font-medium">Date:</span>
                <p>{new Date(selectedDate).toLocaleDateString()}</p>
              </div>

              {/* Updated multi-slot + multi-court summary */}
              {selectedSlots && selectedSlots.length > 0 && (
                <div className="md:col-span-2">
                  <span className="font-medium">Selected Slots:</span>
                  <div className="mt-2 space-y-1">
                    {selectedSlots.map((slotKey) => {
                      const [slotId, courtId] = slotKey.split("-")
                      const slot = timeSlots?.find((s) => s.id === slotId)
                      return (
                        <p key={slotKey} className="text-gray-700">
                          Court {courtId}: {slot?.startTime} - {slot?.endTime}
                        </p>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-gray-300">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Total Amount:</span>
                <span className="text-2xl font-bold text-orange">
                  {formatPKR(totalPrice)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Booking Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="playerName">Full Name *</Label>
              <Input
                id="playerName"
                value={formData.playerName}
                onChange={(e) =>
                  setFormData({ ...formData, playerName: e.target.value })
                }
                readOnly={profileNameLocked}
                required
                minLength={2}
                maxLength={60}
                autoComplete="name"
                className={`mt-1${profileNameLocked ? " bg-muted-gray cursor-not-allowed" : ""}`}
              />
            </div>
            <div>
              <Label htmlFor="playerEmail">Email Address *</Label>
              <Input
                id="playerEmail"
                type="email"
                value={formData.playerEmail}
                onChange={(e) =>
                  setFormData({ ...formData, playerEmail: e.target.value })
                }
                readOnly={profileEmailLocked}
                required
                inputMode="email"
                maxLength={254}
                autoComplete="email"
                className={`mt-1${profileEmailLocked ? " bg-muted-gray cursor-not-allowed" : ""}`}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="specialRequests">Special Requests (Optional)</Label>
            <Textarea
              id="specialRequests"
              value={formData.specialRequests}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  specialRequests: e.target.value,
                })
              }
              className="mt-1"
              rows={3}
              maxLength={500}
              placeholder="Any special equipment needs, accessibility requirements, etc."
            />
          </div>

          <div className="booking-terms grid grid-cols-[auto_1fr] items-start gap-2">
            <Checkbox
              id="terms"
              checked={formData.agreedToTerms}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, agreedToTerms: !!checked })
              }
            />
            <Label
              htmlFor="terms"
              className="min-w-0 text-sm leading-relaxed text-left whitespace-normal break-normal"
            >
              <span className="whitespace-nowrap">I agree to the</span>{" "}
              <a href="/terms" className="inline whitespace-nowrap text-orange hover:underline">
                terms and conditions
              </a>{" "}
              <span className="whitespace-nowrap">and</span>
              <a href="/privacy" className="hidden md:inline whitespace-nowrap text-orange hover:underline">
                privacy policy
              </a>
            </Label>
            <div className="col-span-2 md:hidden text-sm leading-relaxed text-left">
              <a href="/privacy" className="inline whitespace-nowrap text-orange hover:underline">
                privacy policy
              </a>
            </div>
          </div>

          <div className="booking-actions grid grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] md:grid-cols-2 gap-3 pt-6">
            <Button
              type="submit"
              className="w-full bg-orange hover:bg-orange/90 text-white whitespace-normal leading-tight px-2"
              size="lg"
            >
              Proceed to Payment - {formatPKR(totalPrice)}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              className="w-full bg-transparent h-10 md:h-11"
              size="lg"
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
