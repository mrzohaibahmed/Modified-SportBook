"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatPrice as formatPKR } from "@/lib/price-format"
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Maximize2,
  Minimize2,
  Star,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"

export function GroundGalleryModal({ ground, isOpen, onClose, onBookNow }) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)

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

  useEffect(() => {
    if (!isOpen) {
      setIsFullscreen(false)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen])

  // Escape closes the dialog (fullscreen view handles its own Escape below).
  useEffect(() => {
    if (!isOpen || isFullscreen) return
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isOpen, isFullscreen, onClose])

  const handlePrevImage = useCallback(() => {
    setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1))
  }, [images.length])

  const handleNextImage = useCallback(() => {
    setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1))
  }, [images.length])

  useEffect(() => {
    if (!isFullscreen) return

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsFullscreen(false)
      } else if (e.key === "ArrowLeft" && images.length > 1) {
        handlePrevImage()
      } else if (e.key === "ArrowRight" && images.length > 1) {
        handleNextImage()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isFullscreen, images.length, handlePrevImage, handleNextImage])

  if (!isOpen || !ground) return null

  const currentImage = images[currentImageIndex] || "/placeholder.svg"
  const hasMultipleImages = images.length > 1
  const showBookNow = typeof onBookNow === "function"

  const openFullscreen = (index) => {
    if (typeof index === "number") {
      setCurrentImageIndex(index)
    }
    setIsFullscreen(true)
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm sm:items-center"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ground-gallery-title"
      >
        <Card
          className="my-auto flex w-[95%] max-w-2xl max-h-[92vh] flex-col gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 py-0 shadow-lift sm:w-full"
          onClick={(e) => e.stopPropagation()}
        >
          <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden p-0">
            <div className="relative shrink-0 overflow-hidden bg-navy">
              <img
                src={currentImage || "/placeholder.svg"}
                alt={ground.name}
                className="block max-h-[min(40vh,16rem)] w-full object-cover sm:max-h-72"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy/70 via-navy/10 to-transparent" />

              <button
                type="button"
                onClick={onClose}
                className="absolute right-4 top-4 z-10 inline-flex size-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
                aria-label="Close"
              >
                <X className="size-5" />
              </button>

              {hasMultipleImages && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevImage}
                    className="absolute left-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-navy shadow-lg transition-all hover:bg-white"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextImage}
                    className="absolute right-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-navy shadow-lg transition-all hover:bg-white"
                    aria-label="Next image"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                </>
              )}

              {hasMultipleImages && (
                <div className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-sm font-medium text-white backdrop-blur-sm">
                  {currentImageIndex + 1} / {images.length}
                </div>
              )}

              <button
                type="button"
                onClick={() => openFullscreen(currentImageIndex)}
                className="absolute bottom-3 right-3 z-10 inline-flex size-8 items-center justify-center rounded bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                aria-label="View image fullscreen"
                title="Fullscreen"
              >
                <Maximize2 className="size-4" />
              </button>

              <Badge className="absolute left-4 top-4 border-0 bg-orange text-white shadow-md">
                {ground.sportType}
              </Badge>

              {ground.rating > 0 && (
                <div className="absolute bottom-4 left-4 flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur-sm">
                  <Star className="size-4 fill-yellow-400 text-yellow-400" aria-hidden />
                  {Number(ground.rating).toFixed(1)}
                </div>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className="space-y-4 p-4 sm:p-6">
                <div>
                  <h2 id="ground-gallery-title" className="mb-2 text-2xl font-bold text-navy">
                    {ground.name}
                  </h2>
                  <div className="flex items-start gap-2 text-sm text-gray-600">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden />
                    <span>{ground.address}</span>
                  </div>
                </div>

                {ground.description && (
                  <div className="rounded-xl border border-gray-100 bg-muted-gray/50 p-4">
                    <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-navy/80">
                      About This Ground
                    </h3>
                    <p className="leading-relaxed text-gray-700">{ground.description}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-orange/20 bg-orange/5 px-4 py-3 text-center">
                    <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                      Courts
                    </p>
                    <p className="text-2xl font-bold text-foreground">{ground.courts}</p>
                  </div>
                  <div className="rounded-xl border border-navy/10 bg-navy/5 px-4 py-3 text-center">
                    <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                      Price / Hour
                    </p>
                    <p className="text-xl font-bold text-navy">{formatPKR(ground.price)}</p>
                  </div>
                </div>

                {hasMultipleImages && (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-gray-600">Gallery</p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {images.map((image, index) => (
                        <div key={`${image}-${index}`} className="relative shrink-0">
                          <button
                            type="button"
                            onClick={() => setCurrentImageIndex(index)}
                            className={cn(
                              "h-16 w-16 overflow-hidden rounded-lg border-2 transition-all",
                              index === currentImageIndex
                                ? "border-orange ring-2 ring-orange/30"
                                : "border-gray-200 hover:border-orange/60"
                            )}
                          >
                            <img
                              src={image || "/placeholder.svg"}
                              alt={`Gallery ${index + 1}`}
                              className="block h-full w-full object-cover"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => openFullscreen(index)}
                            className="absolute bottom-1 right-1 inline-flex size-5 items-center justify-center rounded bg-black/65 text-white hover:bg-black/85"
                            aria-label={`View gallery image ${index + 1} fullscreen`}
                            title="Fullscreen"
                          >
                            <Maximize2 className="size-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row">
                  {showBookNow && (
                    <Button
                      onClick={() => onBookNow(ground.id)}
                      className="w-full bg-orange font-semibold text-white shadow-md hover:bg-orange/90 sm:flex-1"
                    >
                      Book Now
                    </Button>
                  )}
                  <Button
                    onClick={onClose}
                    variant="outline"
                    className={cn(
                      "w-full border-navy bg-transparent text-navy hover:bg-navy/10",
                      showBookNow ? "sm:flex-1" : "sm:mx-auto sm:max-w-xs"
                    )}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {isFullscreen && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-black"
          role="dialog"
          aria-modal="true"
          aria-label={`${ground.name} image gallery fullscreen`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{ground.name}</p>
              {hasMultipleImages && (
                <p className="text-xs text-white/70">
                  Image {currentImageIndex + 1} of {images.length}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              aria-label="Exit fullscreen"
              title="Exit fullscreen"
            >
              <Minimize2 className="size-5" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-4 sm:px-8">
            {hasMultipleImages && (
              <button
                type="button"
                onClick={handlePrevImage}
                className="absolute left-2 z-10 rounded-full bg-white/15 p-2.5 text-white backdrop-blur-sm transition-colors hover:bg-white/25 sm:left-4"
                aria-label="Previous image"
              >
                <ChevronLeft className="size-6" />
              </button>
            )}

            <img
              src={currentImage || "/placeholder.svg"}
              alt={`${ground.name} - image ${currentImageIndex + 1}`}
              className="max-h-[calc(100vh-10rem)] max-w-full object-contain"
              draggable={false}
            />

            {hasMultipleImages && (
              <button
                type="button"
                onClick={handleNextImage}
                className="absolute right-2 z-10 rounded-full bg-white/15 p-2.5 text-white backdrop-blur-sm transition-colors hover:bg-white/25 sm:right-4"
                aria-label="Next image"
              >
                <ChevronRight className="size-6" />
              </button>
            )}
          </div>

          {hasMultipleImages && (
            <div className="shrink-0 border-t border-white/10 px-4 py-3">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((image, index) => (
                  <button
                    key={`fs-${image}-${index}`}
                    type="button"
                    onClick={() => setCurrentImageIndex(index)}
                    className={cn(
                      "h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 transition-all sm:h-16 sm:w-16",
                      index === currentImageIndex
                        ? "border-orange ring-2 ring-orange/40"
                        : "border-white/20 opacity-70 hover:border-white/50 hover:opacity-100"
                    )}
                  >
                    <img
                      src={image || "/placeholder.svg"}
                      alt={`Thumbnail ${index + 1}`}
                      className="block h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
