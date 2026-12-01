"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { formatPrice } from "@/lib/price-format"

/**
 * Edge-to-edge photo card (20px radius, soft shadow): photo on top, then
 * name + price on one line and a meta line. Pass onOpen to make the whole
 * card tappable; topRight sits on the photo (favourite button, status tag);
 * children render under the body (e.g. owner action rows).
 */
export function GroundListingCard({
  ground,
  className,
  topRight = null,
  titleAddon = null,
  priceContent = null,
  onOpen,
  openLabel,
  photoClassName,
  metaExtra = null,
  showSport = true,
  children,
  // Accepted for backwards compatibility with older call sites.
  // eslint-disable-next-line no-unused-vars
  showRatingOnImage,
  // eslint-disable-next-line no-unused-vars
  showDescription,
}) {
  const imageSrc = (Array.isArray(ground.images) ? ground.images[0] : null) || "/placeholder.svg"
  const area = ground.address?.split(",")[0]?.trim() || ground.address || ""
  const rating = Number(ground.rating || 0)
  const courts = Number(ground.courts || 0)

  return (
    <article
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden rounded-[20px] bg-card shadow-soft transition-[box-shadow,transform] duration-300",
        onOpen && "hover:-translate-y-0.5 hover:shadow-lift",
        className
      )}
    >
      {onOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="absolute inset-0 z-[1] rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          aria-label={openLabel || `Open ${ground.name}`}
        />
      )}
      <div className={cn("relative aspect-[16/10] overflow-hidden bg-secondary", photoClassName)}>
        <img
          src={imageSrc}
          alt=""
          loading="lazy"
          className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-55% to-black/25" />
        {showSport && ground.sportType && (
          <span className="absolute left-3 top-3 rounded-full bg-glass px-2.5 py-[5px] text-xs font-semibold text-foreground backdrop-blur-md">
            {ground.sportType}
          </span>
        )}
        {topRight && <div className="absolute right-3 top-3 z-[2]">{topRight}</div>}
        {ground.acceptsOnlinePayments === false && (
          <span className="absolute bottom-3 left-3 rounded-full bg-glass px-2.5 py-[5px] text-xs font-semibold text-foreground backdrop-blur-md">
            Online booking soon
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-3.5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="min-w-0 truncate text-lg font-bold tracking-[-0.01em] text-foreground">{ground.name}</h3>
          {priceContent ?? (
            <p className="shrink-0 whitespace-nowrap font-semibold text-foreground">
              {formatPrice(ground.price)}
              <span className="text-[13px] font-medium text-muted-foreground"> /hr</span>
            </p>
          )}
        </div>
        {titleAddon && <div className="mt-1">{titleAddon}</div>}
        <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
          {rating > 0 && (
            <>
              <span className="text-orange" aria-hidden>
                ★
              </span>
              <span>
                {rating.toFixed(1)}
                <span className="sr-only"> out of 5 stars</span>
              </span>
              <span aria-hidden>·</span>
            </>
          )}
          {courts > 0 && (
            <>
              <span>
                {courts} {courts === 1 ? "court" : "courts"}
              </span>
              {area && <span aria-hidden>·</span>}
            </>
          )}
          {area && <span className="min-w-0 truncate">{area}</span>}
          {metaExtra}
        </p>
      </div>

      {children && <div className="relative z-[2]">{children}</div>}
    </article>
  )
}

/** Placeholder with the same footprint as GroundListingCard. */
export function GroundListingCardSkeleton({ className }) {
  return (
    <div className={cn("overflow-hidden rounded-[20px] bg-card shadow-soft", className)} aria-hidden>
      <Skeleton className="aspect-[16/10] w-full rounded-none" />
      <div className="space-y-2 px-4 pb-4 pt-3.5">
        <div className="flex justify-between gap-4">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  )
}
