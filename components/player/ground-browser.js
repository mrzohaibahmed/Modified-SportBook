"use client"

import { useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { NearbyGroundsMap } from "@/components/map/NearbyGroundsMap"
import { RotateCcw, MapPin, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatPKR } from "@/lib/currency"

/** Shared styles: equal height, radius, transitions (SaaS-style toolbar) */
const filterFieldClass =
  "h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-navy shadow-sm transition-[border-color,box-shadow] duration-200 placeholder:text-gray-400 focus-visible:border-orange focus-visible:ring-2 focus-visible:ring-orange/25 focus-visible:outline-none"

const filterSelectTriggerClass = cn(
  filterFieldClass,
  "min-w-0 flex w-full justify-between gap-2 font-normal data-[placeholder]:text-gray-400 [&>span]:truncate"
)

const filterLabelClass = "text-xs font-medium text-gray-600"

export function GroundBrowser({ grounds, isLoading = false, onBookGround, onToggleFavorite }) {
  const [searchTerm, setSearchTerm] = useState("")
  const [sportFilter, setSportFilter] = useState("all")
  const [priceFilter, setPriceFilter] = useState("all")
  const [locationTerm, setLocationTerm] = useState("")
  const [selectedGround, setSelectedGround] = useState(null)
  const [isGalleryOpen, setIsGalleryOpen] = useState(false)
  const [isNearbyMapOpen, setIsNearbyMapOpen] = useState(false)

  const resetFilters = useCallback(() => {
    setSearchTerm("")
    setSportFilter("all")
    setPriceFilter("all")
    setLocationTerm("")
  }, [])

  const filteredGrounds = grounds
    .filter((ground) => {
      const nameLower = (ground.name ?? "").toLowerCase()
      const descLower = (ground.description ?? "").toLowerCase()
      const addrLower = (ground.address ?? "").toLowerCase()
      const searchLower = searchTerm.toLowerCase()
      const locLower = locationTerm.toLowerCase()

      const matchesSearch =
        nameLower.includes(searchLower) || descLower.includes(searchLower)
      const matchesSport = sportFilter === "all" || ground.sportType === sportFilter
      const matchesPrice =
        priceFilter === "all" ||
        (priceFilter === "low" && ground.price <= 2000) ||
        (priceFilter === "medium" && ground.price > 2000 && ground.price <= 3000) ||
        (priceFilter === "high" && ground.price > 3000)
      const matchesLocation = locationTerm.trim() === "" || addrLower.includes(locLower)

      return matchesSearch && matchesSport && matchesPrice && matchesLocation
    })
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <CardHeader className="flex flex-col gap-2 space-y-0 border-b border-gray-100 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-3">
          <div className="min-w-0">
            <CardTitle className="text-base font-semibold text-navy md:text-lg">
              Find Your Perfect Ground
            </CardTitle>
            <p className="mt-0.5 text-xs text-gray-500">Filters update as you type.</p>
          </div>
          <div
            className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end"
            role="group"
            aria-label="Filter actions"
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetFilters}
              className={cn(
                "h-9 gap-1.5 rounded-xl border-2 border-gray-200 bg-white px-3 text-xs font-medium text-gray-800 shadow-sm",
                "transition-all duration-300 ease-in-out",
                "hover:scale-105 hover:border-orange hover:bg-white hover:text-gray-900 hover:shadow-md hover:shadow-orange/20",
                "[&_svg]:text-gray-700 hover:[&_svg]:text-gray-900",
                "sm:h-9 sm:text-sm"
              )}
            >
              <RotateCcw className="size-3.5 shrink-0 transition-colors duration-300 sm:size-4" aria-hidden />
              Reset filters
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsNearbyMapOpen(true)}
              className={cn(
                "h-9 gap-1.5 rounded-xl bg-orange px-3 text-xs font-semibold text-white shadow-md shadow-orange/30",
                "transition-all duration-300 ease-in-out",
                "hover:scale-105 hover:bg-orange/90 hover:shadow-lg hover:shadow-orange/40",
                "sm:text-sm"
              )}
            >
              <MapPin className="size-3.5 shrink-0 sm:size-4" aria-hidden />
              View nearby
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-3 pt-2 sm:px-4 sm:pb-3 sm:pt-2.5">
          {/* Filter inputs — equal-width columns */}
          <div
            className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3 lg:grid-cols-4"
            role="search"
            aria-label="Filter grounds"
          >
            <div className="min-w-0 space-y-1">
              <Label htmlFor="ground-search" className={filterLabelClass}>
                Ground name
              </Label>
              <div className="relative w-full">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400"
                  aria-hidden
                />
                <Input
                  id="ground-search"
                  type="search"
                  autoComplete="off"
                  placeholder="Search by name or description…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={cn(filterFieldClass, "w-full pl-10")}
                  aria-describedby="ground-search-hint"
                />
              </div>
              <span id="ground-search-hint" className="sr-only">
                Matches ground name and description
              </span>
            </div>

            <div className="min-w-0 space-y-1">
              <Label htmlFor="sport-filter" className={filterLabelClass}>
                Sport
              </Label>
              <Select value={sportFilter} onValueChange={setSportFilter}>
                <SelectTrigger id="sport-filter" className={filterSelectTriggerClass}>
                  <SelectValue placeholder="All sports" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sports</SelectItem>
                  <SelectItem value="Cricket">Cricket</SelectItem>
                  <SelectItem value="Football">Football</SelectItem>
                  <SelectItem value="Badminton">Badminton</SelectItem>
                  <SelectItem value="Tennis">Tennis</SelectItem>
                  <SelectItem value="Futsal">Futsal</SelectItem>
                  <SelectItem value="Multi-Sport">Multi-Sport</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0 space-y-1">
              <Label htmlFor="price-filter" className={filterLabelClass}>
                Price / hour
              </Label>
              <Select value={priceFilter} onValueChange={setPriceFilter}>
                <SelectTrigger id="price-filter" className={filterSelectTriggerClass}>
                  <SelectValue placeholder="All prices" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All prices</SelectItem>
                  <SelectItem value="low">Under PKR 2,000 /hour</SelectItem>
                  <SelectItem value="medium">PKR 2,000 - PKR 3,000 /hour</SelectItem>
                  <SelectItem value="high">Over PKR 3,000 /hour</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0 space-y-1">
              <Label htmlFor="location-filter" className={filterLabelClass}>
                Location
              </Label>
              <div className="relative w-full">
                <MapPin
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400"
                  aria-hidden
                />
                <Input
                  id="location-filter"
                  type="text"
                  autoComplete="off"
                  placeholder="Area, street, or city…"
                  value={locationTerm}
                  onChange={(e) => setLocationTerm(e.target.value)}
                  className={cn(filterFieldClass, "w-full pl-10")}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {isLoading ? (
        <Card>
          <CardContent className="p-12 text-center">
            <div className="mb-5 flex items-center justify-center gap-2" aria-hidden>
              <span className="h-3 w-3 rounded-full bg-orange animate-bounce [animation-delay:-0.3s]" />
              <span className="h-3 w-3 rounded-full bg-orange animate-bounce [animation-delay:-0.15s]" />
              <span className="h-3 w-3 rounded-full bg-orange animate-bounce" />
            </div>
            <div className="relative mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border-2 border-orange/30 bg-orange/10">
              <span className="absolute inline-flex h-full w-full rounded-full bg-orange/20 animate-ping" />
              <span className="relative text-3xl leading-none animate-bounce" aria-hidden>
                ⚽
              </span>
            </div>
            <h3 className="text-xl font-semibold text-navy mb-2">Loading grounds...</h3>
            <p className="text-gray-500">Fetching the latest sports venues for you.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGrounds.map((ground) => (
            <Card key={ground.id} className="overflow-hidden hover:shadow-xl transition-shadow duration-300">
            <div className="relative">
              <img
                src={ground.images[0] || "/placeholder.svg"}
                alt={ground.name}
                className="w-full h-48 object-cover"
              />
              <Badge className="absolute top-3 left-3 bg-orange text-white">{ground.sportType}</Badge>
              <Button
                onClick={() => onToggleFavorite(ground.id)}
                variant="ghost"
                size="sm"
                className={`absolute top-3 right-3 ${
                  ground.isFavorite ? "text-red-500" : "text-white"
                } hover:bg-white/20`}
              >
                {ground.isFavorite ? "❤️" : "🤍"}
              </Button>
            </div>
            <CardHeader>
              <CardTitle className="text-navy">{ground.name}</CardTitle>
              <div className="flex items-center justify-between text-sm text-gray-600">
                <span>📍 {ground.address?.split(",")[0] || ground.address}</span>
                <span className="text-yellow-500">★ {(ground.rating || 0).toFixed(1)}</span>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 mb-4 line-clamp-2">{ground.description}</p>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-lg font-semibold text-orange">
                    {formatPKR(ground.price)}/hour
                  </span>
                </div>
                <span className="text-sm text-gray-600">{ground.courts} courts</span>
              </div>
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
                <Button onClick={() => onBookGround(ground.id)} className="flex-1 bg-navy hover:bg-navy/90 text-white">
                  Book Now
                </Button>
              </div>
            </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!isLoading && filteredGrounds.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <div className="text-gray-500 mb-4">
              <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1}
                  d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">No grounds found</h3>
            <p className="text-gray-500">Try adjusting your search filters</p>
          </CardContent>
        </Card>
      )}

      {selectedGround && (
        <GroundGalleryModal
          ground={selectedGround}
          isOpen={isGalleryOpen}
          onClose={() => setIsGalleryOpen(false)}
          onBookNow={onBookGround}
        />
      )}

      <NearbyGroundsMap
        isOpen={isNearbyMapOpen}
        grounds={filteredGrounds}
        onClose={() => setIsNearbyMapOpen(false)}
        onBookGround={onBookGround}
      />
    </div>
  )
}
