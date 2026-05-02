"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { showError, showSuccess } from "@/lib/toast"

export function BlockTimeModal({ groundId, groundName, ownerId, onBlock, onClose }) {
  const [blockData, setBlockData] = useState({
    date: "",
    startTime: "",
    endTime: "",
    court: "1",
    reason: "",
  })

  const [ground, setGround] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  // ✅ Fetch ground details to get total court count
  useEffect(() => {
    const fetchGround = async () => {
      try {
        const response = await fetch(`/api/grounds?id=${groundId}`)
        if (response.ok) {
          const groundData = await response.json()
          setGround(groundData)
        }
      } catch (error) {
        console.error("Failed to fetch ground details:", error)
      } finally {
        setIsLoading(false)
      }
    }

    if (groundId) fetchGround()
  }, [groundId])

  // ✅ Handle form submit
  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const response = await fetch("/api/timeblocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groundId,
          ownerId,
          date: blockData.date,
          startTime: blockData.startTime,
          endTime: blockData.endTime,
          court: Number(blockData.court),
          reason: blockData.reason,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        showError(errorData?.message ? `Failed to block time: ${errorData.message}` : "Failed to block time.")
        return
      }

      const result = await response.json()
      console.log("✅ Time blocked successfully:", result)
      showSuccess("Time blocked successfully")

      onBlock({
        groundId,
        date: blockData.date,
        startTime: blockData.startTime,
        endTime: blockData.endTime,
        court: Number(blockData.court),
        reason: blockData.reason,
      })

      onClose()
    } catch (err) {
      console.error("❌ Failed to block time:", err)
      showError("Failed to block time. Please try again.")
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="bg-navy text-white rounded-t-lg">
          <CardTitle>Block Time - {groundName}</CardTitle>
        </CardHeader>

        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Date */}
            <div>
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={blockData.date}
                onChange={(e) => setBlockData({ ...blockData, date: e.target.value })}
                required
                className="mt-1"
                min={new Date().toISOString().split("T")[0]}
              />
            </div>

            {/* Start and End Time */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startTime">Start Time</Label>
                <Input
                  id="startTime"
                  type="time"
                  value={blockData.startTime}
                  onChange={(e) => setBlockData({ ...blockData, startTime: e.target.value })}
                  required
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="endTime">End Time</Label>
                <Input
                  id="endTime"
                  type="time"
                  value={blockData.endTime}
                  onChange={(e) => setBlockData({ ...blockData, endTime: e.target.value })}
                  required
                  className="mt-1"
                />
              </div>
            </div>

            {/* Court Selection */}
            <div>
              <Label htmlFor="court">Court</Label>
              <Select
                value={blockData.court}
                onValueChange={(value) => setBlockData({ ...blockData, court: value })}
                disabled={isLoading}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder={isLoading ? "Loading courts..." : "Select court"} />
                </SelectTrigger>
                <SelectContent>
                  {ground && Array.from({ length: ground.numberOfCourts || 4 }, (_, i) => (
                    <SelectItem key={i + 1} value={(i + 1).toString()}>
                      Court {i + 1}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Reason */}
            <div>
              <Label htmlFor="reason">Reason for Blocking</Label>
              <Textarea
                id="reason"
                value={blockData.reason}
                onChange={(e) => setBlockData({ ...blockData, reason: e.target.value })}
                required
                minLength={5}
                maxLength={300}
                className="mt-1"
                rows={3}
                placeholder="e.g., Maintenance, Private event, Equipment repair..."
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-4 pt-4">
              <Button type="submit" className="flex-1 bg-orange hover:bg-orange/90 text-white">
                Block Time
              </Button>
              <Button type="button" variant="outline" onClick={onClose} className="flex-1 bg-transparent">
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
