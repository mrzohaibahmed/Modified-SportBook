"use client"

import { useEffect, useMemo, useState } from "react"
import { MessageSquareText, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ReviewCard } from "@/components/dashboard/review-card"

const INITIAL_VISIBLE = 4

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="reviews-heading" className="text-2xl font-bold tracking-tight text-foreground">
          Reviews
        </h2>
        {!loading && reviews.length > 0 && (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Star className="size-4 fill-orange text-orange" aria-hidden />
            {average.toFixed(1)}
            <span className="font-normal text-muted-foreground">
              · {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
            </span>
          </p>
        )}
      </div>

      <div className="mt-5" aria-busy={loading}>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="space-y-3 rounded-2xl bg-secondary p-5">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-10 rounded-full bg-card" />
                  <Skeleton className="h-4 w-28 bg-card" />
                </div>
                <Skeleton className="h-4 w-full bg-card" />
                <Skeleton className="h-4 w-2/3 bg-card" />
              </div>
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="flex items-center gap-4 rounded-2xl bg-secondary p-5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-card">
              <MessageSquareText className="size-5 text-orange" aria-hidden />
            </div>
            <div>
              <p className="font-semibold text-foreground">No reviews yet</p>
              <p className="text-sm text-muted-foreground">Play here and be the first to share how it went.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {visible.map((review) => (
                <ReviewCard key={review._id || review.id} review={review} />
              ))}
            </div>
            {reviews.length > INITIAL_VISIBLE && (
              <Button variant="secondary" className="mt-5" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Show fewer" : `Show all ${reviews.length} reviews`}
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
