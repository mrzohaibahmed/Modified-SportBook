"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { GroundListingCard } from "@/components/ground/ground-listing-card"
import { formatPKR } from "@/lib/currency"

export function GroundCard({ ground, onEdit, onDelete, onViewBookings, onBlockTime, onViewReviews }) {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false)

  const priceContent = (
    <>
      <div className="flex flex-col">
        {ground.isDynamic ? (
          <>
            <span className="text-base font-semibold text-foreground">
              Dynamic: {formatPKR(ground.dynamicPrice)}
              <span className="text-sm font-normal text-muted-foreground"> / hour</span>
            </span>
            <span className="text-xs text-muted-foreground">
              Base: {formatPKR(ground.basePrice)}/hr
            </span>
          </>
        ) : (
          <span className="text-base font-semibold text-foreground">
            {formatPKR(ground.price)}
            <span className="text-sm font-normal text-muted-foreground"> / hour</span>
          </span>
        )}
      </div>
      <span className="text-sm text-muted-foreground">{ground.courts} courts</span>
    </>
  )

  return (
    <>
      <GroundListingCard
        ground={ground}
        priceContent={priceContent}
        titleAddon={
          !ground.isActive ? (
            <Badge className="shrink-0 border-0 bg-orange/20 text-foreground">
              Waiting for approval
            </Badge>
          ) : null
        }
      >
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => onViewBookings(ground.id)} size="sm">
            Bookings
          </Button>
          <Button onClick={() => onBlockTime(ground.id)} variant="secondary" size="sm">
            Block time
          </Button>
          <Button onClick={() => setIsGalleryOpen(true)} variant="secondary" size="sm">
            View
          </Button>
          <Button onClick={() => onEdit(ground)} variant="secondary" size="sm">
            Edit
          </Button>
          {onViewReviews && (
            <Button onClick={() => onViewReviews(ground.id)} variant="secondary" size="sm" className="col-span-2">
              View reviews
            </Button>
          )}
          <Button
            onClick={() => onDelete(ground.id)}
            variant="ghost"
            size="sm"
            className="col-span-2 text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400"
          >
            Delete ground
          </Button>
        </div>
      </GroundListingCard>

      <GroundGalleryModal
        ground={ground}
        isOpen={isGalleryOpen}
        onClose={() => setIsGalleryOpen(false)}
      />
    </>
  )
}
