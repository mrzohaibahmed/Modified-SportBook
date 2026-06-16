"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { GroundListingCard } from "@/components/ground/ground-listing-card"
import { cn } from "@/lib/utils"

export function FavoritesSection({ favoriteGrounds, onBookGround, onRemoveFavorite }) {
  const [selectedGround, setSelectedGround] = useState(null)
  const [isGalleryOpen, setIsGalleryOpen] = useState(false)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-navy mb-2">My Favorite Grounds</h2>
        <p className="text-gray-600">Quick access to your preferred sports facilities</p>
      </div>

      {favoriteGrounds.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <div className="text-gray-500 mb-4">
              <svg
                className="w-16 h-16 mx-auto mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1}
                  d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">No favorites yet</h3>
            <p className="text-gray-500">
              Start adding grounds to your favorites for quick access
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {favoriteGrounds.map((ground) => (
              <GroundListingCard
                key={ground.id}
                ground={ground}
                topRight={
                  <Button
                    onClick={() => onRemoveFavorite(ground.id)}
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "absolute right-3 top-3 size-9 rounded-full p-0 backdrop-blur-sm",
                      "bg-white/90 text-red-500 hover:bg-white hover:text-red-500"
                    )}
                  >
                    ❤️
                  </Button>
                }
              >
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      setSelectedGround(ground)
                      setIsGalleryOpen(true)
                    }}
                    variant="outline"
                    className="flex-1 border-navy text-navy hover:bg-navy/10"
                  >
                    View Ground
                  </Button>
                  <Button
                    onClick={() => onBookGround(ground.id)}
                    className="flex-1 bg-navy hover:bg-navy/90 text-white"
                  >
                    Book Now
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
