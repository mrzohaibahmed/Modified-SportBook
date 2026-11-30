"use client"

import { useState } from "react"
import Link from "next/link"
import { Heart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { GroundListingCard, GroundListingCardSkeleton } from "@/components/ground/ground-listing-card"
import { DashboardSectionHeader } from "@/components/dashboard/dashboard-section-header"

export function FavoritesSection({ favoriteGrounds, isLoading = false, onBookGround, onRemoveFavorite }) {
  const [selectedGround, setSelectedGround] = useState(null)
  const [isGalleryOpen, setIsGalleryOpen] = useState(false)

  return (
    <div>
      <DashboardSectionHeader
        title="Favourite grounds"
        description="Quick access to the places you love to play."
      />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <GroundListingCardSkeleton key={i} />
          ))}
          <span className="sr-only">Loading favourites…</span>
        </div>
      ) : favoriteGrounds.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No favourites yet"
          description="Tap the heart on any ground to save it here for quick booking."
          action={
            <Button asChild>
              <Link href="/grounds">Discover grounds</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {favoriteGrounds.map((ground) => (
              <GroundListingCard
                key={ground.id}
                ground={ground}
                topRight={
                  <button
                    type="button"
                    onClick={() => onRemoveFavorite(ground.id)}
                    aria-pressed="true"
                    aria-label={`Remove ${ground.name} from favourites`}
                    className="absolute right-3 top-3 inline-flex size-10 items-center justify-center rounded-full bg-glass backdrop-blur-md transition-transform hover:scale-105"
                  >
                    <Heart className="size-5 fill-red-500 text-red-500" aria-hidden />
                  </button>
                }
              >
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setSelectedGround(ground)
                      setIsGalleryOpen(true)
                    }}
                  >
                    View
                  </Button>
                  <Button className="flex-1" onClick={() => onBookGround(ground.id)}>
                    Book now
                  </Button>
                </div>
              </GroundListingCard>
            ))}
          </div>

          <GroundGalleryModal
            ground={selectedGround}
            isOpen={isGalleryOpen}
            onClose={() => {
              setIsGalleryOpen(false)
              setSelectedGround(null)
            }}
            onBookNow={onBookGround}
          />
        </>
      )}
    </div>
  )
}
