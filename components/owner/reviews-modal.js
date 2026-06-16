"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AdminEmptyState } from "@/components/admin/admin-empty-state"
import { ReviewCard } from "@/components/dashboard/review-card"
import { MessageSquare, Star, X } from "lucide-react"

export function ReviewsModal({ groundId, groundName, onClose }) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!groundId) return
    const fetchReviews = async () => {
      try {
        const res = await fetch(`/api/reviews?groundId=${groundId}`)
        if (res.ok) {
          const data = await res.json()
          setReviews(data)
        }
      } catch (e) {
        console.error("Failed to load reviews", e)
      } finally {
        setLoading(false)
      }
    }
    fetchReviews()
  }, [groundId])

  const averageRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
      : null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/55 p-4 backdrop-blur-[2px] sm:items-center">
      <Card className="my-auto flex w-[95%] max-w-2xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white p-0 py-0 shadow-2xl sm:w-full">
        <CardHeader className="shrink-0 rounded-t-2xl border-b border-white/10 bg-navy px-4 py-4 text-white sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-lg font-bold sm:text-xl">Reviews</CardTitle>
              <p className="mt-1 truncate text-sm text-white/75">{groundName}</p>
              {!loading && reviews.length > 0 && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm">
                  <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
                  <span className="font-semibold">{averageRating}</span>
                  <span className="text-white/70">· {reviews.length} reviews</span>
                </div>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="shrink-0 text-white hover:bg-white/15 hover:text-white"
              aria-label="Close"
            >
              <X className="size-5" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-gray-500">
              Loading reviews...
            </div>
          ) : reviews.length === 0 ? (
            <AdminEmptyState
              icon={MessageSquare}
              title="No reviews yet"
              description="Player reviews for this ground will appear here."
            />
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <ReviewCard key={review._id} review={review} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
