"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { showError, showSuccess, showWarning } from "@/lib/toast"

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
          fetch(`/api/bookings?groundId=${groundId}`),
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
          const response = await fetch("/api/timeblocks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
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
    <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-4 overflow-y-auto">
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
      <Card className="w-[95%] sm:w-full max-w-full sm:max-w-6xl max-h-[90vh] mt-8 mb-8 flex flex-col overflow-y-auto">
        <CardHeader className="bg-navy text-white rounded-t-lg sticky top-0 z-10">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <CardTitle>Block Time Slots - {groundName}</CardTitle>
              <p className="text-sm text-gray-200 mt-2">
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
              ✕
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 space-y-6 overflow-y-auto">
          <div>
            <Label htmlFor="block-date" className="text-navy font-semibold">
              Select Date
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
              className="mt-2 w-full sm:max-w-xs"
              min={getLocalTodayString()}
            />
          </div>

          {selectedDate && (
            <div className="space-y-4">
              <div>
                <h3 className="text-navy font-semibold mb-4">24-hour grid</h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-navy text-white">
                        <th className="border border-gray-300 p-3 text-left font-semibold">Time</th>
                        {courts.map((court) => (
                          <th key={court.id} className="border border-gray-300 p-3 text-center font-semibold">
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
                          <tr key={slot.id} className="hover:bg-muted-gray/30 transition-colors">
                            <td className="border border-gray-300 p-3 font-medium text-navy whitespace-nowrap">
                              <div className="flex items-center gap-2">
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
                                "w-full h-12 text-xs font-medium transition-all bg-accent-green text-white hover:bg-accent-green/90"

                              if (isBooked) {
                                label = "Booked"
                                className =
                                  "w-full h-12 text-xs font-medium bg-gray-300 text-gray-700 cursor-not-allowed"
                              } else if (isBlocked) {
                                label = "Blocked"
                                className =
                                  "w-full h-12 text-xs font-medium bg-red-100 text-red-700 cursor-not-allowed"
                              } else if (isSelected) {
                                label = "✓ Block"
                                className = "w-full h-12 text-xs font-medium bg-orange text-white hover:bg-orange/90"
                              }

                              return (
                                <td key={court.id} className="border border-gray-300 p-2 text-center">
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

              <div>
                <Label htmlFor="block-reason" className="text-navy font-semibold">
                  Reason for Blocking
                </Label>
                <Textarea
                  id="block-reason"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="e.g., Maintenance, Private event, Equipment repair, Staff training..."
                  className="mt-2"
                  rows={3}
                />
              </div>

              {selectedSlots.length > 0 && (
                <Card className="border-orange bg-orange/5">
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-navy mb-3">
                      {selectedSlots.length} Slot{selectedSlots.length > 1 ? "s" : ""} Selected
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedSlots.map((slotKey) => {
                        const [slotId, courtIdStr] = slotKey.split("|")
                        const courtId = Number(courtIdStr)
                        const timeRange = getTimeRangeFromSlotId(slotId)
                        return (
                          <Badge key={slotKey} variant="outline" className="bg-orange/10 text-navy border-orange">
                            Court {courtId} {timeRange}
                          </Badge>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-4 pt-4 border-t">
            <Button
              onClick={() => setConfirmOpen(true)}
              className="w-full sm:flex-1 bg-orange hover:bg-orange/90 text-white"
              disabled={!selectedDate || selectedSlots.length === 0 || !blockReason.trim()}
            >
              Block Selected Slots
            </Button>
            <Button type="button" variant="outline" onClick={onClose} className="w-full sm:flex-1 bg-transparent">
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
