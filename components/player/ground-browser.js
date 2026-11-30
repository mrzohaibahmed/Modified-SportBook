"use client"

import dynamic from "next/dynamic"
import { useState, useCallback, useMemo, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { EmptyState } from "@/components/ui/empty-state"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { GroundListingCard, GroundListingCardSkeleton } from "@/components/ground/ground-listing-card"
const NearbyGroundsMap = dynamic(
  () => import("@/components/map/NearbyGroundsMap").then((mod) => mod.NearbyGroundsMap),
  { ssr: false }
)
import { ChevronLeft, ChevronRight, Heart, MapPin, Navigation, RotateCcw, Search, SearchX } from "lucide-react"
import { cn } from "@/lib/utils"
import { paginateItems, getVisiblePages } from "@/lib/admin-table-utils"

const GROUNDS_PER_PAGE = 12

const SPORTS = [
  { value: "all", label: "All" },
  { value: "Cricket", label: "Cricket" },
  { value: "Football", label: "Football" },
  { value: "Badminton", label: "Badminton" },
  { value: "Tennis", label: "Tennis" },
  { value: "Futsal", label: "Futsal" },
  { value: "Multi-Sport", label: "Multi-Sport" },
]

function GroundsPagination({ totalItems, currentPage, totalPages, startIndex, endIndex, onPageChange }) {
  if (totalItems <= GROUNDS_PER_PAGE) return null

  const visiblePages = getVisiblePages(currentPage, totalPages)

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between"
    >
      <p className="text-sm text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{startIndex}–{endIndex}</span> of{" "}
        <span className="font-semibold text-foreground">{totalItems}</span> grounds
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-5" />
        </Button>
        {visiblePages.map((page, index) =>
          page === "ellipsis" ? (
            <span key={`ellipsis-${index}`} className="px-1.5 text-sm text-muted-foreground">
              …
            </span>
          ) : (
            <Button
              key={page}
              type="button"
              variant={page === currentPage ? "default" : "ghost"}
              size="icon"
              onClick={() => onPageChange(page)}
              aria-label={`Page ${page}`}
              aria-current={page === currentPage ? "page" : undefined}
            >
              {page}
            </Button>
          )
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="size-5" />
        </Button>
      </div>
    </nav>
  )
}

export function GroundBrowser({ grounds, isLoading = false, onBookGround, onToggleFavorite }) {
  const [searchTerm, setSearchTerm] = useState("")
  const [sportFilter, setSportFilter] = useState("all")
  const [priceFilter, setPriceFilter] = useState("all")
  const [locationTerm, setLocationTerm] = useState("")
  const [selectedGround, setSelectedGround] = useState(null)
  const [isGalleryOpen, setIsGalleryOpen] = useState(false)
  const [isNearbyMapOpen, setIsNearbyMapOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const resultsRef = useRef(null)

  const resetFilters = useCallback(() => {
    setSearchTerm("")
    setSportFilter("all")
    setPriceFilter("all")
    setLocationTerm("")
    setCurrentPage(1)
  }, [])

  const hasActiveFilters =
    searchTerm.trim() !== "" || sportFilter !== "all" || priceFilter !== "all" || locationTerm.trim() !== ""

  const filteredGrounds = useMemo(
    () =>
      grounds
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
        .sort((a, b) => (b.rating || 0) - (a.rating || 0)),
    [grounds, searchTerm, sportFilter, priceFilter, locationTerm]
  )

  const pagination = useMemo(
    () => paginateItems(filteredGrounds, currentPage, GROUNDS_PER_PAGE),
    [filteredGrounds, currentPage]
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, sportFilter, priceFilter, locationTerm])

  const handlePageChange = (page) => {
    setCurrentPage(page)
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div className="space-y-8">
      {/* Search + filters */}
      <div role="search" aria-label="Filter grounds" className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto]">
          <div className="relative min-w-0">
            <Label htmlFor="ground-search" className="sr-only">
              Search grounds by name or description
            </Label>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="ground-search"
              type="search"
              autoComplete="off"
              placeholder="Search grounds"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-12 rounded-full border-transparent bg-secondary pl-12 text-base shadow-none"
            />
          </div>
          <div className="relative min-w-0">
            <Label htmlFor="location-filter" className="sr-only">
              Location
            </Label>
            <MapPin
              className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="location-filter"
              type="text"
              autoComplete="off"
              placeholder="Area, street or city"
              value={locationTerm}
              onChange={(e) => setLocationTerm(e.target.value)}
              className="h-12 rounded-full border-transparent bg-secondary pl-12 text-base shadow-none"
            />
          </div>
          <Button type="button" variant="navy" className="h-12" onClick={() => setIsNearbyMapOpen(true)}>
            <Navigation className="size-4" aria-hidden />
            Near me
          </Button>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="radiogroup"
            aria-label="Sport"
            className="no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0"
          >
            {SPORTS.map((sport) => {
              const active = sportFilter === sport.value
              return (
                <button
                  key={sport.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSportFilter(sport.value)}
                  className={cn(
                    "h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors",
                    active
                      ? "bg-orange text-navy shadow-sm"
                      : "bg-secondary text-foreground hover:bg-secondary/70"
                  )}
                >
                  {sport.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            <Label htmlFor="price-filter" className="sr-only">
              Price per hour
            </Label>
            <Select value={priceFilter} onValueChange={setPriceFilter}>
              <SelectTrigger id="price-filter" className="h-10 min-w-0 flex-1 rounded-full sm:w-56 sm:flex-none">
                <SelectValue placeholder="Any price" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any price</SelectItem>
                <SelectItem value="low">Under PKR 2,000 /hour</SelectItem>
                <SelectItem value="medium">PKR 2,000 - PKR 3,000 /hour</SelectItem>
                <SelectItem value="high">Over PKR 3,000 /hour</SelectItem>
              </SelectContent>
            </Select>
            {hasActiveFilters && (
              <Button type="button" variant="ghost" size="sm" className="h-10" onClick={resetFilters}>
                <RotateCcw className="size-4" aria-hidden />
                Reset
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      <div ref={resultsRef} className="scroll-mt-24" aria-busy={isLoading}>
        {!isLoading && filteredGrounds.length > 0 && (
          <p className="mb-5 text-sm text-muted-foreground" aria-live="polite">
            {filteredGrounds.length} {filteredGrounds.length === 1 ? "ground" : "grounds"} · sorted by rating
          </p>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <GroundListingCardSkeleton key={i} />
            ))}
            <span className="sr-only">Loading grounds…</span>
          </div>
        ) : filteredGrounds.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No grounds match"
            description="Try a different sport, price or area — or clear your filters to see everything."
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={resetFilters}>
                  <RotateCcw className="size-4" aria-hidden />
                  Clear filters
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {pagination.paginatedItems.map((ground) => (
                <GroundListingCard
                  key={ground.id}
                  ground={ground}
                  topRight={
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(ground.id)}
                      aria-pressed={!!ground.isFavorite}
                      aria-label={ground.isFavorite ? `Remove ${ground.name} from favourites` : `Save ${ground.name} to favourites`}
                      className="absolute right-3 top-3 inline-flex size-10 items-center justify-center rounded-full bg-glass text-foreground backdrop-blur-md transition-transform hover:scale-105"
                    >
                      <Heart
                        className={cn("size-5", ground.isFavorite && "fill-red-500 text-red-500")}
                        aria-hidden
                      />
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

            <div className="mt-10">
              <GroundsPagination
                totalItems={pagination.totalItems}
                currentPage={pagination.currentPage}
                totalPages={pagination.totalPages}
                startIndex={pagination.startIndex}
                endIndex={pagination.endIndex}
                onPageChange={handlePageChange}
              />
            </div>
          </>
        )}
      </div>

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
