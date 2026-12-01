"use client"

import dynamic from "next/dynamic"
import { useState, useCallback, useMemo, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { EmptyState } from "@/components/ui/empty-state"
import { PageTitle } from "@/components/layout/page-title"
import { DiscoverPick } from "@/components/player/discover-pick"
import { GroundListingCard, GroundListingCardSkeleton } from "@/components/ground/ground-listing-card"
const NearbyGroundsMap = dynamic(
  () => import("@/components/map/NearbyGroundsMap").then((mod) => mod.NearbyGroundsMap),
  { ssr: false }
)
import { ChevronLeft, ChevronRight, Heart, Navigation, RotateCcw, Search, SearchX } from "lucide-react"
import { cn } from "@/lib/utils"
import { paginateItems, getVisiblePages } from "@/lib/admin-table-utils"

const GROUNDS_PER_PAGE = 12

const SPORTS = [
  { value: "all", label: "All" },
  { value: "Football", label: "Football" },
  { value: "Futsal", label: "Futsal" },
  { value: "Cricket", label: "Cricket" },
  { value: "Badminton", label: "Badminton" },
  { value: "Tennis", label: "Tennis" },
  { value: "Multi-Sport", label: "Multi-Sport" },
]

const chipBase =
  "inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors"
const chipIdle = "bg-card text-foreground shadow-[inset_0_0_0_0.5px_var(--border)] hover:bg-card/70"

function GroundsPagination({ totalItems, currentPage, totalPages, startIndex, endIndex, onPageChange }) {
  if (totalItems <= GROUNDS_PER_PAGE) return null
  const visiblePages = getVisiblePages(currentPage, totalPages)

  return (
    <nav aria-label="Pagination" className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{startIndex}–{endIndex}</span> of{" "}
        <span className="font-semibold text-foreground">{totalItems}</span> grounds
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <Button type="button" variant="ghost" size="icon" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)} aria-label="Previous page">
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
        <Button type="button" variant="ghost" size="icon" disabled={currentPage >= totalPages} onClick={() => onPageChange(currentPage + 1)} aria-label="Next page">
          <ChevronRight className="size-5" />
        </Button>
      </div>
    </nav>
  )
}

export function GroundBrowser({ grounds, isLoading = false, onBookGround, onToggleFavorite, userId }) {
  const [searchTerm, setSearchTerm] = useState("")
  const [sportFilter, setSportFilter] = useState("all")
  const [priceFilter, setPriceFilter] = useState("all")
  const [isNearbyMapOpen, setIsNearbyMapOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const resultsRef = useRef(null)

  const resetFilters = useCallback(() => {
    setSearchTerm("")
    setSportFilter("all")
    setPriceFilter("all")
    setCurrentPage(1)
  }, [])

  const hasActiveFilters = searchTerm.trim() !== "" || sportFilter !== "all" || priceFilter !== "all"

  const filteredGrounds = useMemo(
    () =>
      grounds
        .filter((ground) => {
          const q = searchTerm.trim().toLowerCase()
          // One search pill: name, description, or area/street.
          const matchesSearch =
            !q ||
            (ground.name ?? "").toLowerCase().includes(q) ||
            (ground.description ?? "").toLowerCase().includes(q) ||
            (ground.address ?? "").toLowerCase().includes(q)
          const matchesSport = sportFilter === "all" || ground.sportType === sportFilter
          const matchesPrice =
            priceFilter === "all" ||
            (priceFilter === "low" && ground.price <= 2000) ||
            (priceFilter === "medium" && ground.price > 2000 && ground.price <= 3000) ||
            (priceFilter === "high" && ground.price > 3000)
          return matchesSearch && matchesSport && matchesPrice
        })
        .sort((a, b) => (b.rating || 0) - (a.rating || 0)),
    [grounds, searchTerm, sportFilter, priceFilter]
  )

  // The featured pick suggests a slot to book today, so skip grounds that
  // can't be booked online yet.
  const topRated = useMemo(
    () =>
      grounds
        .filter((g) => g.acceptsOnlinePayments !== false)
        .sort((a, b) => (b.rating || 0) - (a.rating || 0))[0],
    [grounds]
  )

  const pagination = useMemo(
    () => paginateItems(filteredGrounds, currentPage, GROUNDS_PER_PAGE),
    [filteredGrounds, currentPage]
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, sportFilter, priceFilter])

  const handlePageChange = (page) => {
    setCurrentPage(page)
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const extraFilters = (where) => (
    <>
          <Label htmlFor={`price-filter-${where}`} className="sr-only">
            Price per hour
          </Label>
          <Select value={priceFilter} onValueChange={setPriceFilter}>
            <SelectTrigger
              id={`price-filter-${where}`}
              className={cn(
                chipBase,
                "w-auto border-0 py-0 data-[size=default]:h-[34px]",
                priceFilter !== "all" ? "bg-orange text-navy" : chipIdle
              )}
            >
              <SelectValue placeholder="Any price" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any price</SelectItem>
              <SelectItem value="low">Under PKR 2,000 /hr</SelectItem>
              <SelectItem value="medium">PKR 2,000 – 3,000 /hr</SelectItem>
              <SelectItem value="high">Over PKR 3,000 /hr</SelectItem>
            </SelectContent>
          </Select>
          <button type="button" onClick={() => setIsNearbyMapOpen(true)} className={cn(chipBase, chipIdle)}>
            <Navigation className="size-3.5" aria-hidden />
            Near me
          </button>
    </>
  )

  const pickCard = topRated ? (
    <DiscoverPick ground={topRated} userId={userId} onOpen={() => onBookGround(topRated.id)} />
  ) : null

  return (
    <div>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_460px] lg:items-end lg:gap-10">
        <PageTitle
          title="Grounds near you"
          subtitle="Book indoor courts in Lahore by the hour"
          desktopSubtitle="Book cricket, football, futsal, badminton and tennis by the hour."
        />
        <div className="hidden lg:block">{pickCard}</div>
      </div>

      {/* Search + filters */}
      <div role="search" aria-label="Filter grounds" className="mt-4 lg:mt-7 lg:flex lg:items-center lg:gap-3">
        <div className="relative lg:w-[340px] lg:shrink-0">
          <Label htmlFor="ground-search" className="sr-only">
            Search grounds, area or street
          </Label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id="ground-search"
            type="search"
            autoComplete="off"
            placeholder="Search grounds, area or street"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-10 rounded-xl border-0 bg-control pl-10 text-base shadow-none focus-visible:ring-2 lg:h-11"
          />
        </div>

        <div className="no-scrollbar relative -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 pt-0.5 lg:mx-0 lg:mt-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0">
          <div role="radiogroup" aria-label="Sport" className="flex gap-2 lg:flex-wrap">
            {SPORTS.map((sport) => {
              const active = sportFilter === sport.value
              return (
                <button
                  key={sport.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSportFilter(sport.value)}
                  className={cn(chipBase, active ? "bg-orange text-navy" : chipIdle)}
                >
                  {sport.label}
                </button>
              )
            })}
          </div>
          <span className="mx-1 w-px shrink-0 self-stretch bg-border lg:hidden" aria-hidden />
          <div className="flex shrink-0 gap-2 lg:hidden">{extraFilters("mobile")}</div>
          {hasActiveFilters && (
            <button type="button" onClick={resetFilters} className={cn(chipBase, "text-muted-foreground hover:text-foreground")}>
              <RotateCcw className="size-3.5" aria-hidden />
              Reset
            </button>
          )}
        </div>
      </div>

      {pickCard && <div className="mt-4 lg:hidden">{pickCard}</div>}

      {/* Results */}
      <div ref={resultsRef} className="mt-7 scroll-mt-24" aria-busy={isLoading}>
        <div className="mb-3.5 flex items-baseline justify-between gap-3">
          <h2 className="text-[21px] font-bold tracking-[-0.015em] text-foreground">Popular grounds</h2>
          <div className="flex items-center gap-3">
            {!isLoading && filteredGrounds.length > 0 && (
              <p className="text-[15px] text-muted-foreground" aria-live="polite">
                {filteredGrounds.length} · sorted by rating
              </p>
            )}
            <div className="hidden gap-2 lg:flex">{extraFilters("desktop")}</div>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 min-[90rem]:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <GroundListingCardSkeleton key={i} />
            ))}
            <span className="sr-only">Loading grounds…</span>
          </div>
        ) : filteredGrounds.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No grounds found"
            description="Try another sport, price or search."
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
            <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 min-[90rem]:grid-cols-4">
              {pagination.paginatedItems.map((ground) => (
                <GroundListingCard
                  key={ground.id}
                  ground={ground}
                  onOpen={() => onBookGround(ground.id)}
                  openLabel={`View ${ground.name}`}
                  topRight={
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(ground.id)}
                      aria-pressed={!!ground.isFavorite}
                      aria-label={ground.isFavorite ? `Remove ${ground.name} from favourites` : `Save ${ground.name} to favourites`}
                      className="inline-flex size-9 items-center justify-center rounded-full bg-glass text-foreground shadow-[0_1px_4px_rgba(0,0,0,0.08)] backdrop-blur-xl transition-transform active:scale-95"
                    >
                      <Heart className={cn("size-[18px]", ground.isFavorite && "fill-[#ff375f] text-[#ff375f]")} aria-hidden />
                    </button>
                  }
                />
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

      <NearbyGroundsMap
        isOpen={isNearbyMapOpen}
        grounds={filteredGrounds}
        onClose={() => setIsNearbyMapOpen(false)}
        onBookGround={onBookGround}
      />
    </div>
  )
}
