"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { AdminEmptyState } from "@/components/admin/admin-empty-state"
import { showError, showSuccess, showWarning } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { CalendarDays, Clock, X } from "lucide-react"
import { authFetch } from "@/lib/api-client"

const filterFieldClass =
  "h-10 rounded-md border border-gray-200 bg-white px-3 text-sm text-navy shadow-sm transition-[border-color,box-shadow] duration-200 focus-visible:border-orange focus-visible:ring-2 focus-visible:ring-orange/25 focus-visible:outline-none"

export function BlockTimeInterface({ groundId, groundName, courts, ownerId, onBlockSlots, onClose }) {
  const [selectedDate, setSelectedDate] = useState("")
  const [selectedSlots, setSelectedSlots] = useState([])
  const [blockReason, setBlockReason] = useState("")
  const [slotMeta, setSlotMeta] = useState({})
  const [refreshNonce, setRefreshNonce] = useState(0)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const courtsKey = useMemo(() => courts.map((c) => c.id).join(","), [courts])
  const getLocalTodayString = () => {
    const d = new Date()
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60 * 1000)
    return local.toISOString().split("T")[0]
  }

  const generateTimeSlots = () => {
    const slots = []
    for (let hour = 0; hour < 24; hour++) {
      const startHour = String(hour).padStart(2, "0")
      const endHour = String(hour + 1).padStart(2, "0")
      slots.push({
        id: `slot-${hour}`,
        startTime: `${startHour}:00`,
        endTime: `${endHour}:00`,
      })
    }
    return slots
  }

  const getWeatherIcon = (hour) => {
    if (hour >= 0 && hour < 6) return "🌙"
    if (hour >= 6 && hour < 9) return "🌄"
    if (hour >= 9 && hour < 12) return "☀️"
    if (hour >= 12 && hour < 17) return "☀️"
    if (hour >= 17 && hour < 19) return "🌅"
    if (hour >= 19 && hour < 21) return "🌆"
    return "🌙"
  }

  const formatTimeRange = (startTime, endTime) => {
    const formatTime = (time) => {
      const [h] = time.split(":")
      const hourNum = parseInt(h, 10)
      const ampm = hourNum >= 12 ? "pm" : "am"
      const displayHour = hourNum % 12 || 12
      return `${displayHour}:00 ${ampm}`
    }
    return `${formatTime(startTime)} - ${formatTime(endTime)}`
  }

  const timeSlots = generateTimeSlots()

  useEffect(() => {
    if (!selectedDate || !groundId || !courts.length) {
      setSlotMeta({})
      return
    }

    const load = async () => {
      try {
        const [bookRes, blockRes] = await Promise.all([
          fetch(
            `/api/bookings/occupied?groundId=${encodeURIComponent(groundId)}&date=${encodeURIComponent(selectedDate)}`
          ),
          fetch(`/api/timeblocks?groundId=${groundId}&date=${selectedDate}`),
        ])
        const bookings = bookRes.ok ? await bookRes.json() : []
        const blocks = blockRes.ok ? await blockRes.json() : []

        const dayBookings = bookings.filter((b) => b.date === selectedDate && b.status !== "cancelled")

        const meta = {}
        for (let hour = 0; hour < 24; hour++) {
          const startTime = `${String(hour).padStart(2, "0")}:00`
          const endTime = `${String(hour + 1).padStart(2, "0")}:00`
          for (const court of courts) {
            const key = `${hour}|${court.id}`
            const block = blocks.find(
              (bl) => bl.startTime === startTime && bl.endTime === endTime && bl.court === court.id
            )
            let booked = false
            for (const b of dayBookings) {
              const slotList =
                b.slots && b.slots.length > 0
                  ? b.slots
                  : [{ startTime: b.startTime, endTime: b.endTime, court: b.court }]
              for (const s of slotList) {
                if (s.startTime === startTime && s.endTime === endTime && s.court === court.id) {
                  booked = true
                  break
                }
              }
              if (booked) break
            }
            meta[key] = { blocked: !!block, booked, blockReason: block?.reason }
          }
        }
        setSlotMeta(meta)
      } catch (e) {
        console.error("Failed to load slot availability for blocking", e)
        setSlotMeta({})
      }
    }

    load()
  }, [selectedDate, groundId, courtsKey, refreshNonce])

  const handleSlotSelect = (slotId, courtId) => {
    const hour = Number.parseInt(slotId.replace("slot-", ""), 10)
    const m = slotMeta[`${hour}|${courtId}`]
    if (m?.booked || m?.blocked) return

    const slotKey = `${slotId}|${courtId}`
    setSelectedSlots((prev) =>
      prev.includes(slotKey) ? prev.filter((s) => s !== slotKey) : [...prev, slotKey]
    )
  }

  const getTimeRangeFromSlotId = (slotId) => {
    const hour = parseInt(slotId.replace("slot-", ""), 10)
    const startHour = String(hour).padStart(2, "0")
    const endHour = String(hour + 1).padStart(2, "0")
    return formatTimeRange(`${startHour}:00`, `${endHour}:00`)
  }

  const handleBlockSlots = async () => {
    if (!selectedDate) {
      showWarning("Please select a date")
      return
    }
    if (selectedDate < getLocalTodayString()) {
      showWarning("Please select today or a future date.")
      setSelectedDate("")
      setSelectedSlots([])
      return
    }
    if (selectedSlots.length === 0) {
      showWarning("Please select at least one slot to block")
      return
    }
    if (!blockReason.trim()) {
      showWarning("Please provide a reason for blocking")
      return
    }

    try {
      let successCount = 0
      let errorCount = 0

      for (const slotKey of selectedSlots) {
        const [slotId, courtIdStr] = slotKey.split("|")
        const courtId = Number(courtIdStr)
        const hour = Number.parseInt(slotId.replace("slot-", ""), 10)
        const startTime = `${hour.toString().padStart(2, "0")}:00`
        const endTime = `${(hour + 1).toString().padStart(2, "0")}:00`

        const m = slotMeta[`${hour}|${courtId}`]
        if (m?.booked || m?.blocked) {
          errorCount++
          continue
        }

        try {
          const response = await authFetch("/api/timeblocks", {
            method: "POST",
            body: JSON.stringify({
              groundId,
              ownerId,
              date: selectedDate,
              startTime,
              endTime,
              court: courtId,
              reason: blockReason,
            }),
          })

          if (response.ok) {
            successCount++
          } else {
            const errorData = await response.json().catch(() => ({}))
            console.error(`Failed to block slot ${slotKey}:`, errorData.message)
            errorCount++
          }
        } catch (err) {
          console.error(`Error blocking slot ${slotKey}:`, err)
          errorCount++
        }
      }

      if (errorCount === 0) {
        showSuccess(`Successfully blocked ${successCount} slot(s)!`)
        onBlockSlots({
          groundId,
          date: selectedDate,
          slots: selectedSlots.map((slotKey) => {
            const [slotId, courtId] = slotKey.split("|")
            return { slotId, courtId: Number(courtId) }
          }),
          reason: blockReason,
        })
        setSelectedSlots([])
        setBlockReason("")
        setRefreshNonce((n) => n + 1)
        onClose?.()
      } else if (successCount > 0) {
        showWarning(`Partially successful: ${successCount} slot(s) blocked, ${errorCount} failed.`)
        setRefreshNonce((n) => n + 1)
      } else {
        showError("Failed to block slots. Please try again.")
      }
    } catch (err) {
      console.error("Error blocking slots:", err)
      showError("Failed to block slots. Please try again.")
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/55 p-4 backdrop-blur-[2px]">
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Block selected slots?"
        description="Booked and already-blocked slots will be skipped. This action affects availability for players."
        confirmText="Block slots"
        confirmVariantClassName="bg-orange hover:bg-orange/90 text-white"
        onConfirm={async () => {
          setConfirmOpen(false)
          await handleBlockSlots()
        }}
      />

      <Card className="my-4 flex w-[95%] max-w-4xl max-h-[92vh] flex-col gap-0 overflow-hidden rounded-2xl border border-gray-200/80 bg-white p-0 py-0 shadow-2xl sm:my-6 sm:w-full">
        <CardHeader className="sticky top-0 z-10 shrink-0 rounded-t-2xl border-b border-white/10 bg-navy px-4 py-4 text-white sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <CardTitle className="text-lg font-bold sm:text-xl">Block Time Slots - {groundName}</CardTitle>
              <p className="mt-2 text-sm text-gray-200">
                Booked and blocked cells are shown and cannot be blocked again. Green cells can be blocked.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="shrink-0 text-white hover:bg-white/20 hover:text-white"
              aria-label="Close block time form"
            >
              <X className="size-5" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <section className="rounded-xl border border-gray-200/80 bg-muted-gray/30 p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <CalendarDays className="size-4 text-orange" aria-hidden />
              <h3 className="text-sm font-semibold uppercase tracking-wide text-navy/80">
                Select Date
              </h3>
            </div>
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="block-date" className="text-xs font-medium text-gray-600">
                Blocking date
              </Label>
              <Input
                id="block-date"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  const next = String(e.target.value || "")
                  setSelectedDate(next)
                  setSelectedSlots([])
                }}
                onBlur={(e) => {
                  const v = String(e.target.value || "")
                  const today = getLocalTodayString()
                  if (v && v < today) {
                    showWarning("Please select today or a future date.")
                    setSelectedDate("")
                    setSelectedSlots([])
                  }
                }}
                className={cn(filterFieldClass, "h-10 w-full sm:max-w-xs")}
                min={getLocalTodayString()}
              />
              <p className="text-xs text-gray-500">Choose today or a future date to manage availability.</p>
            </div>
          </section>

          {!selectedDate ? (
            <div className="overflow-hidden rounded-xl border border-gray-200/80 bg-white shadow-sm">
              <AdminEmptyState
                icon={Clock}
                title="Select a date to continue"
                description="Pick a date above to view the 24-hour court grid and block available slots."
                className="py-10"
              />
            </div>
          ) : (
            <>
              <section className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-navy/80">
                      24-Hour Availability Grid
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Tap available cells to mark slots for blocking.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-green/10 px-2.5 py-1 text-accent-green ring-1 ring-accent-green/20">
                      Available
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-orange/10 px-2.5 py-1 text-orange ring-1 ring-orange/20">
                      Selected
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-gray-600 ring-1 ring-gray-200">
                      Booked
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-red-700 ring-1 ring-red-200">
                      Blocked
                    </span>
                  </div>
                </div>

                <div className="booking-table relative w-full overflow-x-auto after:pointer-events-none after:absolute after:right-0 after:top-0 after:h-full after:w-5 after:bg-gradient-to-r after:from-transparent after:to-black/5 md:after:hidden">
                  <div className="max-h-[min(52vh,28rem)] overflow-y-auto">
                    <table className="min-w-[600px] w-full table-fixed border-separate border-spacing-0 md:min-w-full">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-navy text-white">
                          <th className="sticky left-0 z-[2] w-[35%] min-w-[120px] border border-gray-300 bg-navy px-2 py-1.5 text-left text-xs font-semibold md:static md:w-auto md:min-w-0 md:py-2 md:text-sm">
                            Time
                          </th>
                          {courts.map((court) => (
                            <th
                              key={court.id}
                              className="border border-gray-300 px-2 py-1.5 text-center text-xs font-semibold md:py-2 md:text-sm"
                            >
                              {court.name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {timeSlots.map((slot) => {
                          const hour = parseInt(slot.startTime.split(":")[0], 10)
                          const weatherIcon = getWeatherIcon(hour)
                          const formattedTime = formatTimeRange(slot.startTime, slot.endTime)

                          return (
                            <tr key={slot.id} className="transition-colors hover:bg-muted-gray/30">
                              <td className="sticky left-0 z-[1] w-[35%] min-w-[120px] border border-gray-300 bg-white px-2 py-1.5 text-xs font-medium text-navy whitespace-nowrap md:static md:w-auto md:min-w-0 md:py-2 md:text-sm">
                                <div className="flex items-center gap-1.5 md:gap-2">
                                  <span className="text-lg">{weatherIcon}</span>
                                  <span>{formattedTime}</span>
                                </div>
                              </td>
                              {courts.map((court) => {
                                const slotKey = `${slot.id}|${court.id}`
                                const isSelected = selectedSlots.includes(slotKey)
                                const m = slotMeta[`${hour}|${court.id}`]
                                const isBooked = !!m?.booked
                                const isBlocked = !!m?.blocked
                                const canBlock = !isBooked && !isBlocked

                                let label = "Block"
                                let className =
                                  "h-10 w-full max-w-full px-1 py-1.5 text-xs font-medium transition-all md:h-12 md:px-2 bg-accent-green text-white hover:bg-accent-green/90"

                                if (isBooked) {
                                  label = "Booked"
                                  className =
                                    "h-10 w-full max-w-full px-1 py-1.5 text-xs font-medium md:h-12 md:px-2 bg-gray-300 text-gray-700 cursor-not-allowed"
                                } else if (isBlocked) {
                                  label = "Blocked"
                                  className =
                                    "h-10 w-full max-w-full px-1 py-1.5 text-xs font-medium md:h-12 md:px-2 bg-red-100 text-red-700 cursor-not-allowed"
                                } else if (isSelected) {
                                  label = "✓ Block"
                                  className =
                                    "h-10 w-full max-w-full px-1 py-1.5 text-xs font-medium md:h-12 md:px-2 bg-orange text-white hover:bg-orange/90"
                                }

                                return (
                                  <td
                                    key={court.id}
                                    className="border border-gray-300 px-2 py-1.5 text-center md:py-2"
                                  >
                                    <Button
                                      type="button"
                                      onClick={() => handleSlotSelect(slot.id, court.id)}
                                      disabled={!canBlock}
                                      className={className}
                                      title={
                                        isBooked
                                          ? "Already booked by a player"
                                          : isBlocked
                                            ? m?.blockReason
                                              ? `Blocked: ${m.blockReason}`
                                              : "Already blocked"
                                          : isSelected
                                            ? "Click to deselect"
                                            : "Click to mark for blocking"
                                      }
                                    >
                                      {label}
                                    </Button>
                                  </td>
                                )
                              })}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-sm sm:p-5">
                <Label htmlFor="block-reason" className="text-sm font-semibold text-navy">
                  Reason for Blocking
                </Label>
                <p className="mt-1 mb-3 text-xs text-gray-500">
                  Provide a short reason so you remember why these slots were blocked.
                </p>
                <Textarea
                  id="block-reason"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="e.g., Maintenance, Private event, Equipment repair, Staff training..."
                  className="min-h-[96px] resize-y rounded-lg border-gray-200 focus-visible:border-orange focus-visible:ring-orange/25"
                  rows={3}
                />
              </section>

              {selectedSlots.length > 0 && (
                <Card className="gap-0 border-orange/30 bg-orange/5 p-0 py-0 shadow-sm">
                  <CardContent className="p-4 sm:p-5">
                    <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-navy/80">
                      {selectedSlots.length} Slot{selectedSlots.length > 1 ? "s" : ""} Selected
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedSlots.map((slotKey) => {
                        const [slotId, courtIdStr] = slotKey.split("|")
                        const courtId = Number(courtIdStr)
                        const timeRange = getTimeRangeFromSlotId(slotId)
                        return (
                          <Badge
                            key={slotKey}
                            variant="outline"
                            className="rounded-full border-orange/40 bg-white px-3 py-1 text-navy"
                          >
                            Court {courtId} · {timeRange}
                          </Badge>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          <div className="flex flex-col gap-4 border-t border-gray-100 pt-4 sm:flex-row">
            <Button
              onClick={() => setConfirmOpen(true)}
              className="h-11 w-full bg-orange text-white hover:bg-orange/90 sm:flex-1"
              disabled={!selectedDate || selectedSlots.length === 0 || !blockReason.trim()}
            >
              Block Selected Slots
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-11 w-full border-gray-200 bg-transparent text-navy hover:bg-muted-gray/60 sm:flex-1"
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
