"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatPKR } from "@/lib/currency"

export function GroundGalleryModal({ ground, isOpen, onClose, onBookNow }) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  const images = useMemo(
    () => (ground?.images || []).filter((u) => u && String(u).trim()),
    [ground?.images]
  )

  useEffect(() => {
    if (!isOpen) return
    const len = images.length
    setCurrentImageIndex((i) => {
      if (len <= 0) return 0
      return Math.min(Math.max(0, i), len - 1)
    })
  }, [isOpen, images])

  if (!isOpen) return null

  const currentImage = images[currentImageIndex] || "/placeholder.svg"
  const hasMultipleImages = images.length > 1

  const handlePrevImage = () => {
    setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1))
  }

  const handleNextImage = () => {
    setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1))
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-[95%] sm:w-full max-w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardContent className="p-0">
          {/* Image Section */}
          <div className="relative bg-gray-900">
            <img src={currentImage || "/placeholder.svg"} alt={ground.name} className="w-full h-56 sm:h-96 object-cover" />

            {/* Close button (top) */}
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/70"
              aria-label="Close"
              title="Close"
            >
              ✕
            </button>

            {/* Image Navigation */}
            {hasMultipleImages && (
              <>
                <button
                  onClick={handlePrevImage}
                  className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-navy rounded-full p-2 transition-all"
                  aria-label="Previous image"
                >
                  ←
                </button>
                <button
                  onClick={handleNextImage}
                  className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-navy rounded-full p-2 transition-all"
                  aria-label="Next image"
                >
                  →
                </button>
              </>
            )}

            {/* Image Counter */}
            {hasMultipleImages && (
              <div className="absolute bottom-4 right-4 bg-black/60 text-white px-3 py-1 rounded-full text-sm">
                {images.length === 0 ? 0 : currentImageIndex + 1} / {images.length}
              </div>
            )}

            {/* Sport Badge */}
            <Badge className="absolute top-4 left-4 bg-orange text-white">{ground.sportType}</Badge>
          </div>

          {/* Ground Info Section */}
          <div className="p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="text-2xl font-bold text-navy mb-2">{ground.name}</h2>
              <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
                <span>📍 {ground.address}</span>
                {ground.rating && <span>⭐ {ground.rating}</span>}
              </div>
            </div>

            {/* Description */}
            <div>
              <h3 className="font-semibold text-navy mb-2">About This Ground</h3>
              <p className="text-gray-700 leading-relaxed">{ground.description}</p>
            </div>

            {/* Ground Details */}
            <div className="grid grid-cols-2 gap-4 py-4 border-y border-gray-200">
              <div className="text-center">
                <p className="text-gray-600 text-sm mb-1">Number of Courts</p>
                <p className="text-2xl font-bold text-orange">{ground.courts}</p>
              </div>
              <div className="text-center">
                <p className="text-gray-600 text-sm mb-1">Price per Hour</p>
                <p className="text-2xl font-bold text-orange">{formatPKR(ground.price)}</p>
              </div>
            </div>

            {/* Thumbnail Gallery */}
            {hasMultipleImages && (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-gray-600">Gallery</p>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {images.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      onClick={() => setCurrentImageIndex(index)}
                      className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                        index === currentImageIndex ? "border-orange" : "border-gray-300 hover:border-orange"
                      }`}
                    >
                      <img
                        src={image || "/placeholder.svg"}
                        alt={`Gallery ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <Button
                onClick={() => onBookNow(ground.id)}
                className="w-full sm:flex-1 bg-orange hover:bg-orange/90 text-white font-semibold"
              >
                Book Now
              </Button>
              <Button
                onClick={onClose}
                variant="outline"
                className="w-full sm:flex-1 border-navy text-navy hover:bg-navy/10 bg-transparent"
              >
                Close
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
