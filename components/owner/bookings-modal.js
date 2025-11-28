"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export function BookingsModal({ groundId, groundName, bookings, onClose }) {
  const [timeBlocks, setTimeBlocks] = useState([])
  const [activeTab, setActiveTab] = useState("bookings")

  // Fetch time blocks for this ground
  useEffect(() => {
    const fetchTimeBlocks = async () => {
      try {
        const response = await fetch(`/api/timeblocks?groundId=${groundId}`)
        if (response.ok) {
          const blocks = await response.json()
          setTimeBlocks(blocks)
        }
      } catch (error) {
        console.error('Failed to fetch time blocks:', error)
      }
    }
    
    if (groundId) {
      fetchTimeBlocks()
    }
  }, [groundId])
  const getStatusColor = (status) => {
    switch (status) {
      case "confirmed":
        return "bg-accent-green text-white"
      case "pending":
        return "bg-orange text-white"
      case "cancelled":
        return "bg-red-600 text-white"
      default:
        return "bg-gray-500 text-white"
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-4xl max-h-[80vh] overflow-hidden">
        <CardHeader className="bg-navy text-white rounded-t-lg">
          <div className="flex items-center justify-between">
            <CardTitle>Bookings & Blocks - {groundName}</CardTitle>
            <Button onClick={onClose} variant="ghost" size="sm" className="text-white hover:bg-white/20">
              ✕
            </Button>
          </div>
          <div className="flex gap-2 mt-4">
            <Button
              variant={activeTab === "bookings" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab("bookings")}
              className={activeTab === "bookings" ? "bg-orange hover:bg-orange/90" : "bg-transparent border-white text-white hover:bg-white/20"}
            >
              Bookings ({bookings.length})
            </Button>
            <Button
              variant={activeTab === "blocks" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab("blocks")}
              className={activeTab === "blocks" ? "bg-orange hover:bg-orange/90" : "bg-transparent border-white text-white hover:bg-white/20"}
            >
              Blocked Slots ({timeBlocks.length})
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 overflow-y-auto">
          {activeTab === "bookings" ? (
            bookings.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>No bookings found for this ground.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {bookings.map((booking) => (
                  <Card key={booking.id} className="border-l-4 border-l-orange">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center gap-3">
                            <h4 className="font-semibold text-navy">{booking.playerName}</h4>
                            <Badge className={getStatusColor(booking.status)}>
                              {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600">{booking.playerEmail}</p>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="font-medium">Date:</span>
                              <p>{new Date(booking.date).toLocaleDateString()}</p>
                            </div>
                            <div>
                              <span className="font-medium">Time:</span>
                              <p>
                                {booking.startTime} - {booking.endTime}
                              </p>
                            </div>
                            <div>
                              <span className="font-medium">Court:</span>
                              <p>Court {booking.court}</p>
                            </div>
                            <div>
                              <span className="font-medium">Total:</span>
                              <p className="text-orange font-semibold">PKR {booking.totalPrice}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
          ) : (
            timeBlocks.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>No blocked time slots for this ground.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {timeBlocks.map((block) => (
                  <Card key={block._id} className="border-l-4 border-l-red-500">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center gap-3">
                            <h4 className="font-semibold text-navy">Blocked Slot</h4>
                            <Badge className="bg-red-600 text-white">
                              Blocked
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600">{block.reason}</p>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="font-medium">Date:</span>
                              <p>{block.date ? new Date(block.date + 'T00:00:00').toLocaleDateString() : 'N/A'}</p>
                            </div>
                            <div>
                              <span className="font-medium">Time:</span>
                              <p>
                                {block.startTime} - {block.endTime}
                              </p>
                            </div>
                            <div>
                              <span className="font-medium">Court:</span>
                              <p>Court {block.court}</p>
                            </div>
                            <div>
                              <span className="font-medium">Created:</span>
                              <p>{new Date(block.createdAt).toLocaleDateString()}</p>
                            </div>
                          </div>
                        </div>
                        <Button
                          onClick={async () => {
                            const displayDate = block.date ? new Date(block.date + 'T00:00:00').toLocaleDateString() : block.date;
                            if (confirm(`Are you sure you want to unblock this slot?\n\nCourt ${block.court} on ${displayDate} from ${block.startTime} to ${block.endTime}?`)) {
                              try {
                                const response = await fetch(`/api/timeblocks?id=${block._id}`, {
                                  method: "DELETE",
                                });
                                if (response.ok) {
                                  alert("Slot unblocked successfully! It is now available for booking.");
                                  // Remove from local state
                                  setTimeBlocks(timeBlocks.filter(b => b._id !== block._id));
                                } else {
                                  const errorData = await response.json().catch(() => ({}));
                                  alert(errorData.message || "Failed to unblock slot. Please try again.");
                                }
                              } catch (error) {
                                console.error("Error unblocking slot:", error);
                                alert("An error occurred while unblocking the slot. Please try again.");
                              }
                            }
                          }}
                          variant="outline"
                          className="ml-4 bg-accent-green text-white hover:bg-accent-green/90 border-accent-green"
                        >
                          Unblock
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
          )}
        </CardContent>
      </Card>
    </div>
  )
}
