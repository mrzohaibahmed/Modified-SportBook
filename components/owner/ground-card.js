"use client"

import { useState } from "react"
import { ChevronRight } from "lucide-react"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { GroundListingCard } from "@/components/ground/ground-listing-card"
import { formatPrice } from "@/lib/price-format"
import { cn } from "@/lib/utils"

function ActionRow({ label, detail, onClick, destructive = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-12 w-full items-center justify-between gap-3 border-t border-border px-4 py-3 text-left text-[15px] transition-colors hover:bg-secondary/60",
        destructive ? "text-[#d70015] dark:text-[#ff6961]" : "text-foreground"
      )}
    >
      <span>{label}</span>
      {!destructive && (
        <span className="flex items-center gap-1 text-muted-foreground">
          {detail}
          <ChevronRight className="size-4" aria-hidden />
        </span>
      )}
    </button>
  )
}

/** Owner's ground: photo card with attached iOS-style action rows. */
export function GroundCard({ ground, onEdit, onDelete, onViewBookings, onBlockTime, onViewReviews }) {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false)

  const priceContent = ground.isDynamic ? (
    <p className="shrink-0 whitespace-nowrap text-right font-semibold text-foreground">
      {formatPrice(ground.dynamicPrice)}
      <span className="text-[13px] font-medium text-muted-foreground"> /hr</span>
      <span className="block text-xs font-normal text-muted-foreground">Base {formatPrice(ground.basePrice)}</span>
    </p>
  ) : null

  return (
    <>
      <GroundListingCard
        ground={ground}
        priceContent={priceContent}
        photoClassName="aspect-[16/8]"
        topRight={
          <span
            className={cn(
              "rounded-full bg-glass px-2.5 py-[5px] text-xs font-semibold backdrop-blur-md",
              ground.isActive ? "text-foreground" : "text-foreground"
            )}
          >
            {ground.isActive ? "Verified" : "Pending verification"}
          </span>
        }
      >
        <div>
          <ActionRow label="Bookings" onClick={() => onViewBookings(ground.id)} />
          <ActionRow label="Block time" onClick={() => onBlockTime(ground.id)} />
          {onViewReviews && <ActionRow label="Reviews" onClick={() => onViewReviews(ground.id)} />}
          <ActionRow label="Edit details" onClick={() => onEdit(ground)} />
          <ActionRow
            label="Photos"
            detail={Array.isArray(ground.images) ? ground.images.length : 0}
            onClick={() => setIsGalleryOpen(true)}
          />
          <ActionRow label="Delete ground" destructive onClick={() => onDelete(ground.id)} />
        </div>
      </GroundListingCard>

      <GroundGalleryModal ground={ground} isOpen={isGalleryOpen} onClose={() => setIsGalleryOpen(false)} />
    </>
  )
}
