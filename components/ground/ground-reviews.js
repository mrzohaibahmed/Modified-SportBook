"use client"

import { useEffect, useMemo, useState } from "react"
import { MessageSquareText } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { ReviewCard } from "@/components/dashboard/review-card"

const INITIAL_VISIBLE = 2

/** Reviews for one ground, read from the existing public GET /api/reviews. */
export function GroundReviews({ groundId }) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    if (!groundId) return
    let cancelled = false
    setLoading(true)
    fetch(`/api/reviews?groundId=${encodeURIComponent(groundId)}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) setReviews(Array.isArray(data) ? data : [])
      })
      .catch(() => {
        if (!cancelled) setReviews([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [groundId])

  const average = useMemo(() => {
    if (!reviews.length) return 0
    return reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length
  }, [reviews])

  const visible = showAll ? reviews : reviews.slice(0, INITIAL_VISIBLE)

  return (
    <section aria-labelledby="reviews-heading">
      <div className="mb-2.5 mt-5 flex items-baseline justify-between gap-3">
        <h2 id="reviews-heading" className="text-[21px] font-bold tracking-[-0.015em] text-foreground">
          Reviews
          {!loading && reviews.length > 0 && (
            <span className="ml-2 text-[15px] font-medium text-muted-foreground">
              <span className="text-orange" aria-hidden>
                ★
              </span>{" "}
              {average.toFixed(1)}
            </span>
          )}
        </h2>
        {reviews.length > INITIAL_VISIBLE && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-[15px] font-medium text-foreground underline decoration-orange decoration-2 underline-offset-4"
          >
            {showAll ? "Show fewer" : `See all ${reviews.length}`}
          </button>
        )}
      </div>

      <div aria-busy={loading}>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="space-y-2.5 rounded-[20px] bg-card p-4 shadow-soft">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-8 rounded-full" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="flex items-center gap-3.5 rounded-[20px] bg-card p-4 shadow-soft">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-orange/15">
              <MessageSquareText className="size-5 text-orange" aria-hidden />
            </div>
            <div>
              <p className="font-semibold text-foreground">No reviews yet</p>
              <p className="text-sm text-muted-foreground">Play here and be the first to share how it went.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {visible.map((review) => (
              <ReviewCard key={review._id || review.id} review={review} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
