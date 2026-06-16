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
            <span className="text-lg font-bold text-orange">
              Dynamic: {formatPKR(ground.dynamicPrice)}
              <span className="text-sm font-medium text-gray-500">/hr</span>
            </span>
            <span className="text-xs text-gray-500">
              Base: {formatPKR(ground.basePrice)}/hr
            </span>
          </>
        ) : (
          <span className="text-lg font-bold text-orange">
            {formatPKR(ground.price)}
            <span className="text-sm font-medium text-gray-500">/hour</span>
          </span>
        )}
      </div>
      <span className="text-sm font-medium text-navy">{ground.courts} courts</span>
    </>
  )

  return (
    <>
      <GroundListingCard
        ground={ground}
        priceContent={priceContent}
        titleAddon={
          !ground.isActive ? (
            <Badge className="shrink-0 border border-yellow-400 bg-yellow-100 text-yellow-800">
              Waiting for approval
            </Badge>
          ) : null
        }
      >
        <Button
          onClick={() => setIsGalleryOpen(true)}
          variant="outline"
          size="sm"
          className="mb-3 w-full border-orange text-orange hover:bg-orange hover:text-white"
        >
          View Ground
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Button
            onClick={() => onViewBookings(ground.id)}
            variant="outline"
            size="sm"
            className="text-accent-blue border-accent-blue hover:bg-accent-blue hover:text-white"
          >
            View Bookings
          </Button>
          <Button
            onClick={() => onBlockTime(ground.id)}
            variant="outline"
            size="sm"
            className="text-accent-purple border-accent-purple hover:bg-accent-purple hover:text-white"
          >
            Block Time
          </Button>
          {onViewReviews && (
            <Button
              onClick={() => onViewReviews(ground.id)}
              variant="outline"
              size="sm"
              className="col-span-2 text-orange border-orange hover:bg-orange hover:text-white"
            >
              View Reviews
            </Button>
          )}
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button
            onClick={() => onEdit(ground)}
            variant="outline"
            size="sm"
            className="text-navy border-navy hover:bg-navy hover:text-white"
          >
            Edit
          </Button>
          <Button
            onClick={() => onDelete(ground.id)}
            variant="outline"
            size="sm"
            className="text-red-600 border-red-600 hover:bg-red-600 hover:text-white"
          >
            Delete
          </Button>
        </div>
      </GroundListingCard>

      <GroundGalleryModal
        ground={ground}
        isOpen={isGalleryOpen}
        onClose={() => setIsGalleryOpen(false)}
        onBookNow={() => {}}
      />
    </>
  )
}
