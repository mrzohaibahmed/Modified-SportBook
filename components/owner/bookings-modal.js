"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { showError, showSuccess } from "@/lib/toast"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { AdminEmptyState } from "@/components/admin/admin-empty-state"
import { OwnerBlockedSlotCard, OwnerBookingCard } from "@/components/dashboard/owner-booking-card"
import { ReviewCard } from "@/components/dashboard/review-card"
import { CalendarCheck, CalendarX, MessageSquare, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { authFetch } from "@/lib/api-client"

const TABS = [
  { id: "bookings", label: "Bookings" },
  { id: "blocks", label: "Blocked Slots" },
  { id: "feedback", label: "Feedback" },
]

export function BookingsModal({ groundId, groundName, bookings, onClose, onMessagePlayer }) {
  const [timeBlocks, setTimeBlocks] = useState([])
  const [reviews, setReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState("bookings")
  const [unblockDialog, setUnblockDialog] = useState({ open: false, block: null })

  const confirmUnblock = async () => {
    const block = unblockDialog.block
    if (!block?._id) return
    try {
      const response = await authFetch(`/api/timeblocks?id=${block._id}`, {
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

  useEffect(() => {
    const fetchTimeBlocks = async () => {
      try {
        const response = await fetch(`/api/timeblocks?groundId=${groundId}`)
        if (response.ok) {
          const blocks = await response.json()
          setTimeBlocks((Array.isArray(blocks) ? blocks : []).filter(isUpcomingBlock))
        }
      } catch (error) {
        console.error("Failed to fetch time blocks:", error)
      }
    }

    if (groundId) {
      fetchTimeBlocks()
    }
  }, [groundId])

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

  const tabCounts = {
    bookings: bookings.length,
    blocks: timeBlocks.length,
    feedback: reviewsLoading ? "…" : reviews.length,
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/55 p-4 backdrop-blur-[2px] sm:items-center">
      <ConfirmDialog
        open={unblockDialog.open}
        onOpenChange={(open) => setUnblockDialog((s) => ({ ...s, open }))}
        title="Unblock this slot?"
        description="This will make the slot available for booking again."
        confirmText="Unblock"
        confirmVariantClassName="bg-emerald-600 hover:bg-emerald-700 text-white"
        onConfirm={confirmUnblock}
      />

      <Card className="my-auto flex w-[95%] max-w-4xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white p-0 py-0 shadow-2xl sm:w-full">
        <CardHeader className="shrink-0 space-y-4 rounded-t-2xl border-b border-white/10 bg-navy px-4 py-4 text-white sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-lg font-bold sm:text-xl">
                Bookings & Blocks
              </CardTitle>
              <p className="mt-1 truncate text-sm text-white/75">{groundName}</p>
            </div>
            <Button
              onClick={onClose}
              variant="ghost"
              size="sm"
              className="shrink-0 text-white hover:bg-white/15 hover:text-white"
              aria-label="Close"
            >
              <X className="size-5" />
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {TABS.map((tab) => (
              <Button
                key={tab.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "h-9 rounded-full border px-4 text-sm font-medium transition-colors",
                  activeTab === tab.id
                    ? "border-orange bg-orange text-white hover:bg-orange/90 hover:text-white"
                    : "border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                )}
              >
                {tab.label} ({tabCounts[tab.id]})
              </Button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {activeTab === "bookings" ? (
            bookings.length === 0 ? (
              <AdminEmptyState
                icon={CalendarCheck}
                title="No bookings found"
                description="Bookings for this ground will appear here once players reserve slots."
              />
            ) : (
              <div className="space-y-4">
                {bookings.map((booking) => (
                  <OwnerBookingCard
                    key={booking.id}
                    booking={booking}
                    onMessagePlayer={onMessagePlayer}
                  />
                ))}
              </div>
            )
          ) : activeTab === "feedback" ? (
            reviewsLoading ? (
              <div className="flex items-center justify-center py-12 text-sm text-gray-500">
                Loading feedback...
              </div>
            ) : reviews.length === 0 ? (
              <AdminEmptyState
                icon={MessageSquare}
                title="No reviews yet"
                description="Player feedback will appear here after completed bookings."
              />
            ) : (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <ReviewCard key={review._id} review={review} />
                ))}
              </div>
            )
          ) : timeBlocks.length === 0 ? (
            <AdminEmptyState
              icon={CalendarX}
              title="No blocked slots"
              description="Blocked time slots for this ground will be listed here."
            />
          ) : (
            <div className="space-y-4">
              {timeBlocks.map((block) => (
                <OwnerBlockedSlotCard
                  key={block._id}
                  block={block}
                  onUnblock={(item) => setUnblockDialog({ open: true, block: item })}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
