"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { MapPin, Star } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatPKR } from "@/lib/currency"

/**
 * Shared ground listing card shell used across grounds browse, favorites, and owner dashboard.
 */
export function GroundListingCard({
  ground,
  className,
  topRight = null,
  titleAddon = null,
  priceContent = null,
  showRatingOnImage = true,
  children,
}) {
  const imageSrc =
    (Array.isArray(ground.images) ? ground.images[0] : null) ||
    ground.images?.[0] ||
    "/placeholder.svg"

  const addressLine =
    ground.address?.split(",")[0]?.trim() || ground.address || "Location not available"

  const rating = Number(ground.rating || 0)

  return (
    <Card
      className={cn(
        "group gap-0 overflow-hidden border border-gray-200/80 bg-white p-0 py-0 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-orange/25 hover:shadow-xl",
        className
      )}
    >
      <div className="relative overflow-hidden">
        <img
          src={imageSrc}
          alt={ground.name}
          className="block h-48 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy/50 via-transparent to-transparent" />
        <Badge className="absolute left-3 top-3 border-0 bg-orange text-white shadow-md">
          {ground.sportType}
        </Badge>
        {topRight}
        {showRatingOnImage && rating > 0 && (
          <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            <Star className="size-3.5 fill-yellow-400 text-yellow-400" aria-hidden />
            {rating.toFixed(1)}
          </div>
        )}
      </div>

      <CardHeader className="gap-1 px-4 pb-2 pt-4">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="line-clamp-1 text-lg text-navy">{ground.name}</CardTitle>
          {titleAddon}
        </div>
        <div className="flex items-start gap-1.5 text-sm text-gray-600">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-orange" aria-hidden />
          <span className="line-clamp-1">{addressLine}</span>
        </div>
      </CardHeader>

      <CardContent className="px-4 pb-5 pt-0">
        {ground.description && (
          <p className="mb-4 line-clamp-2 text-sm leading-relaxed text-gray-600">
            {ground.description}
          </p>
        )}

        <div className="mb-4 flex items-center justify-between rounded-lg bg-muted-gray/60 px-3 py-2.5">
          {priceContent ?? (
            <>
              <span className="text-lg font-bold text-orange">
                {formatPKR(ground.price)}
                <span className="text-sm font-medium text-gray-500">/hour</span>
              </span>
              <span className="text-sm font-medium text-navy">{ground.courts} courts</span>
            </>
          )}
        </div>

        {children}
      </CardContent>
    </Card>
  )
}
