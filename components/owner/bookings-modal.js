"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { showError, showSuccess } from "@/lib/toast"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { formatPKR } from "@/lib/currency"

export function BookingsModal({ groundId, groundName, bookings, onClose }) {
  const [timeBlocks, setTimeBlocks] = useState([])
  const [reviews, setReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState("bookings")
  const [unblockDialog, setUnblockDialog] = useState({ open: false, block: null })

  const confirmUnblock = async () => {
    const block = unblockDialog.block
    if (!block?._id) return
    try {
      const response = await fetch(`/api/timeblocks?id=${block._id}`, {
        method: "DELETE",
      })
      if (response.ok) {
        showSuccess("Slot unblocked successfully! It is now available for booking.")
        setTimeBlocks((prev) => prev.filter((b) => b._id !== block._id))
      } else {
        const errorData = await response.json().catch(() => ({}))
        showError(errorData.message || "Failed to unblock slot. Please try again.")
      }
    } catch (error) {
      console.error("Error unblocking slot:", error)
      showError("An error occurred while unblocking the slot. Please try again.")
    } finally {
      setUnblockDialog({ open: false, block: null })
    }
  }

  const isUpcomingBlock = (block) => {
    if (!block?.date || !block?.endTime) return true
    const endAt = new Date(`${block.date}T${block.endTime}:00`)
    if (Number.isNaN(endAt.getTime())) return true
    return endAt.getTime() > Date.now()
  }

  // Fetch time blocks for this ground
  useEffect(() => {
    const fetchTimeBlocks = async () => {
      try {
        const response = await fetch(`/api/timeblocks?groundId=${groundId}`)
        if (response.ok) {
          const blocks = await response.json()
          setTimeBlocks((Array.isArray(blocks) ? blocks : []).filter(isUpcomingBlock))
        }
      } catch (error) {
        console.error('Failed to fetch time blocks:', error)
      }
    }
    
    if (groundId) {
      fetchTimeBlocks()
    }
  }, [groundId])

  // Fetch reviews when modal opens (so Feedback count is ready)
  useEffect(() => {
    const fetchReviews = async () => {
      if (!groundId) return
      setReviewsLoading(true)
      try {
        const res = await fetch(`/api/reviews?groundId=${groundId}`)
        if (res.ok) {
          const data = await res.json()
          setReviews(data)
        }
      } catch (e) {
        console.error("Failed to fetch reviews", e)
      } finally {
        setReviewsLoading(false)
      }
    }
    fetchReviews()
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
    <div className="fixed inset-0 bg-black/50 flex items-start sm:items-center justify-center z-50 p-4 overflow-y-auto">
      <ConfirmDialog
        open={unblockDialog.open}
        onOpenChange={(open) => setUnblockDialog((s) => ({ ...s, open }))}
        title="Unblock this slot?"
        description="This will make the slot available for booking again."
        confirmText="Unblock"
        confirmVariantClassName="bg-emerald-600 hover:bg-emerald-700 text-white"
        onConfirm={confirmUnblock}
      />
      <Card className="w-[95%] sm:w-full max-w-full sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="bg-navy text-white rounded-t-lg">
          <div className="flex items-center justify-between">
            <CardTitle>Bookings & Blocks - {groundName}</CardTitle>
            <Button onClick={onClose} variant="ghost" size="sm" className="text-white hover:bg-white/20">
              ✕
            </Button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 mt-4 flex-wrap">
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
            <Button
              variant={activeTab === "feedback" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab("feedback")}
              className={activeTab === "feedback" ? "bg-orange hover:bg-orange/90" : "bg-transparent border-white text-white hover:bg-white/20"}
            >
              Feedback ({reviewsLoading ? "…" : reviews.length})
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 overflow-y-auto">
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
                      <div className="flex flex-col sm:flex-row items-start justify-between gap-3">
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
                              <p className="text-orange font-semibold">{formatPKR(booking.totalPrice)}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
          ) : activeTab === "feedback" ? (
            reviewsLoading ? (
              <div className="text-center py-8 text-gray-500">
                <p>Loading feedback...</p>
              </div>
            ) : reviews.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>No reviews yet for this ground.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((r) => (
                  <Card key={r._id} className="border-l-4 border-l-yellow-400">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-navy">{r.playerName || "Anonymous"}</span>
                        <div className="flex items-center gap-1">
                          {Array.from({ length: r.rating }, (_, i) => (
                            <span key={i} className="text-yellow-500 text-lg">★</span>
                          ))}
                          <span className="text-sm text-gray-600 ml-1">{r.rating}/5</span>
                        </div>
                      </div>
                      {r.comment && <p className="text-sm text-gray-700 mb-2">{r.comment}</p>}
                      <p className="text-xs text-gray-500">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </p>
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
                          onClick={() => setUnblockDialog({ open: true, block })}
                          variant="outline"
                          className="w-auto sm:w-auto self-start sm:ml-4 border-emerald-700 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white"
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
