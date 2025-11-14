"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function BlockTimeInterface({ groundId, groundName, courts, ownerId, onBlockSlots, onClose }) {
  const [selectedDate, setSelectedDate] = useState("")
  const [selectedSlots, setSelectedSlots] = useState([])
  const [blockReason, setBlockReason] = useState("")

  // Generate time slots from 12 AM to 11 PM
  const generateTimeSlots = () => {
    const slots = []
    for (let hour = 0; hour < 24; hour++) {
      const startHour = String(hour).padStart(2, "0")
      const endHour = String(hour + 1).padStart(2, "0")
      slots.push({
        id: `slot-${hour}`,
        startTime: `${startHour}:00`,
        endTime: `${endHour}:00`,
        isAvailable: true,
        isBlocked: false,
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
      const [hour] = time.split(":")
      const hourNum = parseInt(hour)
      const ampm = hourNum >= 12 ? "pm" : "am"
      const displayHour = hourNum % 12 || 12
      return `${displayHour}:00 ${ampm}`
    }
    return `${formatTime(startTime)} - ${formatTime(endTime)}`
  }

  const timeSlots = generateTimeSlots()

  const handleSlotSelect = (slotId, courtId) => {
    const slotKey = `${slotId}|${courtId}`
    setSelectedSlots((prev) =>
      prev.includes(slotKey)
        ? prev.filter((s) => s !== slotKey)
        : [...prev, slotKey]
    )
  }

  const getTimeRangeFromSlotId = (slotId) => {
    const hour = parseInt(slotId.replace("slot-", ""))
    const startHour = String(hour).padStart(2, "0")
    const endHour = String(hour + 1).padStart(2, "0")
    return formatTimeRange(`${startHour}:00`, `${endHour}:00`)
  }

  const handleBlockSlots = async () => {
    if (!selectedDate) {
      alert("Please select a date")
      return
    }
    if (selectedSlots.length === 0) {
      alert("Please select at least one slot to block")
      return
    }
    if (!blockReason.trim()) {
      alert("Please provide a reason for blocking")
      return
    }

    try {
      // Process each selected slot and create time blocks
      let successCount = 0
      let errorCount = 0

      for (const slotKey of selectedSlots) {
        const [slotId, courtIdStr] = slotKey.split("|")
        const courtId = Number(courtIdStr)
        
        // Extract time from slotId (format: slot-{hour})
        const hour = Number.parseInt(slotId.replace("slot-", ""))
        const startTime = `${hour.toString().padStart(2, "0")}:00`
        const endTime = `${(hour + 1).toString().padStart(2, "0")}:00`

        try {
          // Get ownerId from user session or pass it as prop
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
            const errorData = await response.json()
            console.error(`Failed to block slot ${slotKey}:`, errorData.message)
            errorCount++
          }
        } catch (err) {
          console.error(`Error blocking slot ${slotKey}:`, err)
          errorCount++
        }
      }

      if (errorCount === 0) {
        alert(`Successfully blocked ${successCount} slot(s)!`)
        onBlockSlots({
          groundId,
          date: selectedDate,
          slots: selectedSlots.map((slotKey) => {
            const [slotId, courtId] = slotKey.split("|")
            return { slotId, courtId: Number(courtId) }
          }),
          reason: blockReason,
        })
        // Reset form
        setSelectedSlots([])
        setBlockReason("")
      } else if (successCount > 0) {
        alert(`Partially successful: ${successCount} slot(s) blocked, ${errorCount} failed.`)
      } else {
        alert(`Failed to block slots. Please try again.`)
      }
    } catch (err) {
      console.error("Error blocking slots:", err)
      alert("Failed to block slots. Please try again.")
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <Card className="w-full max-w-6xl my-8">
        <CardHeader className="bg-navy text-white rounded-t-lg">
          <CardTitle>Block Time Slots - {groundName}</CardTitle>
          <p className="text-sm text-gray-200 mt-2">
            Select date, courts, and time slots to block. These will immediately become unavailable for booking.
          </p>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {/* Date Selection */}
          <div>
            <Label htmlFor="block-date" className="text-navy font-semibold">
              Select Date
            </Label>
            <Input
              id="block-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="mt-2 max-w-xs"
              min={new Date().toISOString().split("T")[0]}
            />
          </div>

          {/* Time Slots Table */}
          {selectedDate && (
            <div className="space-y-4">
              <div>
                <h3 className="text-navy font-semibold mb-4">Select Slots to Block</h3>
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
                        const hour = parseInt(slot.startTime.split(":")[0])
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

                              return (
                                <td key={court.id} className="border border-gray-300 p-2 text-center">
                                  <Button
                                    onClick={() => handleSlotSelect(slot.id, court.id)}
                                    className={`w-full h-12 text-xs font-medium transition-all ${
                                      isSelected
                                        ? "bg-orange text-white hover:bg-orange/90"
                                        : "bg-accent-green text-white hover:bg-accent-green/90"
                                    }`}
                                  >
                                    {isSelected ? "✓ Block" : "Block"}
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

              {/* Reason for Blocking */}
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

              {/* Selection Summary */}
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

          {/* Action Buttons */}
          <div className="flex gap-4 pt-4 border-t">
            <Button
              onClick={handleBlockSlots}
              className="flex-1 bg-orange hover:bg-orange/90 text-white"
              disabled={!selectedDate || selectedSlots.length === 0 || !blockReason.trim()}
            >
              Block Selected Slots
            </Button>
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 bg-transparent">
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
