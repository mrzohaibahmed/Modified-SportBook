"use client"

import { MapPin, Star } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { formatPKR } from "@/lib/currency"

/**
 * Large photo card shared by Discover, the home page, favourites and the
 * owner dashboard. `topRight` sits on the photo (e.g. a favourite button),
 * `children` renders the action buttons.
 */
export function GroundListingCard({
  ground,
  className,
  topRight = null,
  titleAddon = null,
  priceContent = null,
  // eslint-disable-next-line no-unused-vars
  showRatingOnImage = true,
  showDescription = true,
  imageClassName,
  children,
}) {
  const imageSrc = (Array.isArray(ground.images) ? ground.images[0] : null) || "/placeholder.svg"
  const addressLine = ground.address?.split(",")[0]?.trim() || ground.address || "Location not available"
  const rating = Number(ground.rating || 0)

  return (
    <article
      className={cn(
        "group flex min-w-0 flex-col rounded-3xl bg-card p-2.5 shadow-soft transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-lift",
        className
      )}
    >
      <div className={cn("relative aspect-[4/3] overflow-hidden rounded-2xl bg-secondary", imageClassName)}>
        <img
          src={imageSrc}
          alt={ground.name}
          loading="lazy"
          className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        {ground.sportType && (
          <span className="absolute left-3 top-3 rounded-full bg-glass px-3 py-1 text-xs font-semibold text-foreground backdrop-blur-md">
            {ground.sportType}
          </span>
        )}
        {topRight}
      </div>

      <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-1 text-lg font-semibold leading-snug text-foreground">{ground.name}</h3>
          {rating > 0 && (
            <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-foreground">
              <Star className="size-4 fill-orange text-orange" aria-hidden />
              {rating.toFixed(1)}
              <span className="sr-only"> out of 5</span>
            </span>
          )}
        </div>
        {titleAddon && <div className="mt-1.5">{titleAddon}</div>}
        <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{addressLine}</span>
        </p>
        {showDescription && ground.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{ground.description}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {priceContent ?? (
            <>
              <p className="text-base">
                <span className="font-semibold text-foreground">{formatPKR(ground.price)}</span>
                <span className="text-sm text-muted-foreground"> / hour</span>
              </p>
              {ground.courts ? (
                <span className="text-sm text-muted-foreground">
                  {ground.courts} {Number(ground.courts) === 1 ? "court" : "courts"}
                </span>
              ) : null}
            </>
          )}
        </div>

        {children && <div className="mt-4">{children}</div>}
      </div>
    </article>
  )
}

/** Placeholder with the same footprint as GroundListingCard. */
export function GroundListingCardSkeleton({ className }) {
  return (
    <div className={cn("rounded-3xl bg-card p-2.5 shadow-soft", className)}>
      <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
      <div className="space-y-2.5 px-2 pb-2 pt-4">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-11 flex-1 rounded-full" />
          <Skeleton className="h-11 flex-1 rounded-full" />
        </div>
      </div>
    </div>
  )
}
