"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"

export function GroundCard({ ground, onEdit, onDelete, onViewBookings, onBlockTime }) {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false)

  return (
    <>
      <Card className="overflow-hidden hover:shadow-lg transition-shadow duration-300">
        <div className="relative">
          <img
            src={ground.images?.[0] || "/placeholder.svg"}
            alt={ground.name}
            className="w-full h-48 object-cover"
          />
          <Badge className="absolute top-3 left-3 bg-orange text-white">
            {ground.sportType}
          </Badge>
        </div>

        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-navy">{ground.name}</CardTitle>
            {!ground.isActive && (
              <Badge className="bg-yellow-100 text-yellow-800 border border-yellow-400">
                Waiting for approval
              </Badge>
            )}
          </div>
          <p className="text-sm text-gray-600 line-clamp-2">{ground.description}</p>
        </CardHeader>

        <CardContent>
          <div className="space-y-3">
            {/* Price and court info */}
            <div className="flex items-center justify-between">
              <span className="text-lg font-semibold text-orange">
                ${ground.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/hour
              </span>
              <span className="text-sm text-gray-600">
                {ground.courts} courts
              </span>
            </div>

            <div className="text-sm text-gray-600">
              <p className="line-clamp-2">📍 {ground.address}</p>
            </div>

            {/* View Ground (Gallery Modal) */}
            <Button
              onClick={() => setIsGalleryOpen(true)}
              variant="outline"
              size="sm"
              className="w-full text-orange border-orange hover:bg-orange hover:text-white"
            >
              View Ground
            </Button>

            {/* View Bookings / Block Time */}
            <div className="grid grid-cols-2 gap-2 pt-2">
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
            </div>

            {/* Edit / Delete */}
            <div className="grid grid-cols-2 gap-2">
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
          </div>
        </CardContent>
      </Card>

      {/* Modal for gallery */}
      <GroundGalleryModal
        ground={ground}
        isOpen={isGalleryOpen}
        onClose={() => setIsGalleryOpen(false)}
        onBookNow={() => {}}
      />
    </>
  )
}
