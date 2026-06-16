"use client"

import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

export function ReviewCard({ review, className }) {
  const rating = Number(review?.rating || 0)
  const reviewerName = review?.playerName || "Anonymous"

  return (
    <article
      className={cn(
        "rounded-xl border border-gray-200/80 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5",
        className
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy/10 text-sm font-semibold text-navy">
            {reviewerName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-navy">{reviewerName}</p>
            <p className="text-xs text-gray-500">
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
        <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-amber-50 px-2.5 py-1 ring-1 ring-amber-200/80">
          {Array.from({ length: 5 }, (_, i) => (
            <Star
              key={i}
              className={cn(
                "size-3.5",
                i < rating ? "fill-amber-400 text-amber-400" : "text-gray-300"
              )}
              aria-hidden
            />
          ))}
          <span className="ml-1 text-xs font-semibold text-navy">{rating}/5</span>
        </div>
      </div>

      {review?.comment ? (
        <p className="text-sm leading-relaxed text-gray-700">{review.comment}</p>
      ) : (
        <p className="text-sm italic text-gray-500">No written comment provided.</p>
      )}
    </article>
  )
}
