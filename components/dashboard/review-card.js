"use client"

import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

export function ReviewCard({ review, className }) {
  const rating = Number(review?.rating || 0)
  const reviewerName = review?.playerName || "Anonymous"

  return (
    <article className={cn("rounded-2xl bg-secondary p-5", className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card text-sm font-semibold text-foreground">
            {reviewerName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-foreground">{reviewerName}</p>
            <p className="text-xs text-muted-foreground">
              {review?.createdAt
                ? new Date(review.createdAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "Recent review"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
          {Array.from({ length: 5 }, (_, i) => (
            <Star
              key={i}
              className={cn("size-3.5", i < rating ? "fill-orange text-orange" : "text-gray-300")}
              aria-hidden
            />
          ))}
        </div>
      </div>

      {review?.comment ? (
        <p className="text-sm leading-relaxed text-foreground/90">{review.comment}</p>
      ) : (
        <p className="text-sm italic text-muted-foreground">No written comment provided.</p>
      )}
    </article>
  )
}
