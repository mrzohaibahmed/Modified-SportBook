"use client"

import dynamic from "next/dynamic"
import { useState, useCallback, useMemo, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { GroundListingCard } from "@/components/ground/ground-listing-card"
const NearbyGroundsMap = dynamic(
  () => import("@/components/map/NearbyGroundsMap").then((mod) => mod.NearbyGroundsMap),
  { ssr: false }
)
import { RotateCcw, MapPin, Search, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { paginateItems, getVisiblePages } from "@/lib/admin-table-utils"

const GROUNDS_PER_PAGE = 12

/** Shared styles: equal height, radius, transitions (SaaS-style toolbar) */
const filterFieldClass =
  "h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-navy shadow-sm transition-[border-color,box-shadow] duration-200 placeholder:text-gray-400 focus-visible:border-orange focus-visible:ring-2 focus-visible:ring-orange/25 focus-visible:outline-none"

const filterSelectTriggerClass = cn(
  filterFieldClass,
  "min-w-0 flex w-full justify-between gap-2 font-normal data-[placeholder]:text-gray-400 [&>span]:truncate"
)

const filterLabelClass = "text-xs font-medium text-gray-600"

function GroundsPagination({ totalItems, currentPage, totalPages, startIndex, endIndex, onPageChange }) {
  if (totalItems <= GROUNDS_PER_PAGE) return null

  const visiblePages = getVisiblePages(currentPage, totalPages)

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-gray-200/80 bg-white px-4 py-5 shadow-sm sm:flex-row sm:justify-between">
      <p className="text-sm text-gray-600">
        Showing <span className="font-semibold text-navy">{startIndex}–{endIndex}</span> of{" "}
        <span className="font-semibold text-navy">{totalItems}</span> grounds
        <span className="hidden sm:inline text-gray-400"> · sorted by rating</span>
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="h-9 border-gray-200 text-navy hover:border-orange/40 hover:bg-orange/5 disabled:opacity-50"
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
          <span className="hidden sm:inline">Previous</span>
        </Button>
        {visiblePages.map((page, index) =>
          page === "ellipsis" ? (
            <span key={`ellipsis-${index}`} className="px-1.5 text-sm text-gray-400">
              …
            </span>
          ) : (
            <Button
              key={page}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page)}
              className={cn(
                "h-9 min-w-9 px-3",
                page === currentPage
                  ? "border-orange bg-orange text-white hover:bg-orange hover:text-white"
                  : "border-gray-200 text-navy hover:border-orange/40 hover:bg-orange/5"
              )}
              aria-label={`Page ${page}`}
              aria-current={page === currentPage ? "page" : undefined}
            >
              {page}
            </Button>
          )
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="h-9 border-gray-200 text-navy hover:border-orange/40 hover:bg-orange/5 disabled:opacity-50"
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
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
      <div ref={resultsRef} className="scroll-mt-28">
      {isLoading ? (
        <Card className="gap-0 overflow-hidden border border-gray-200/80 bg-white py-0 shadow-sm">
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
        <>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pagination.paginatedItems.map((ground) => (
            <GroundListingCard
              key={ground.id}
              ground={ground}
              topRight={
                <Button
                  onClick={() => onToggleFavorite(ground.id)}
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "absolute right-3 top-3 size-9 rounded-full p-0 backdrop-blur-sm",
                    ground.isFavorite
                      ? "bg-white/90 text-red-500 hover:bg-white hover:text-red-500"
                      : "bg-black/25 text-white hover:bg-black/40 hover:text-white"
                  )}
                >
                  {ground.isFavorite ? "❤️" : "🤍"}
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

        {!isLoading && filteredGrounds.length > 0 && (
          <div className="mt-6">
            <GroundsPagination
              totalItems={pagination.totalItems}
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={handlePageChange}
            />
          </div>
        )}
        </>
      )}
      </div>

      {!isLoading && filteredGrounds.length === 0 && (
        <Card className="gap-0 overflow-hidden border border-gray-200/80 bg-white py-0 shadow-sm">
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
