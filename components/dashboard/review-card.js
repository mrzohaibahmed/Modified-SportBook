"use client"

import { cn } from "@/lib/utils"

export function ReviewCard({ review, className }) {
  const rating = Math.max(0, Math.min(5, Math.round(Number(review?.rating || 0))))
  const reviewerName = review?.playerName || "Anonymous"

  return (
    <article className={cn("rounded-[20px] bg-card px-4 py-3.5 shadow-soft", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] font-bold text-white">
            {reviewerName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{reviewerName}</p>
            {review?.createdAt && (
              <p className="text-xs text-muted-foreground">
                {new Date(review.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
              </p>
            )}
          </div>
        </div>
        <span className="shrink-0 text-sm tracking-tight text-orange" role="img" aria-label={`${rating} out of 5 stars`}>
          {"★".repeat(rating)}
          <span className="text-slot-muted">{"★".repeat(5 - rating)}</span>
        </span>
      </div>
      {review?.comment ? (
        <p className="mt-1.5 text-[15px] leading-snug text-foreground/90">{review.comment}</p>
      ) : (
        <p className="mt-1.5 text-sm italic text-muted-foreground">No written comment provided.</p>
      )}
    </article>
  )
}
