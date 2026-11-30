"use client"

import { useMemo, useState, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { DashboardSectionHeader } from "@/components/dashboard/dashboard-section-header"
import { PlayerBookingCard, PlayerBookingCardSkeleton } from "@/components/dashboard/player-booking-card"
import { paginateItems, getVisiblePages } from "@/lib/admin-table-utils"
import { cn } from "@/lib/utils"
import { Calendar, ChevronLeft, ChevronRight, History } from "lucide-react"

const PAST_BOOKINGS_PER_PAGE = 5

function PastBookingsPagination({
  totalItems,
  currentPage,
  totalPages,
  startIndex,
  endIndex,
  onPageChange,
}) {
  if (totalItems <= PAST_BOOKINGS_PER_PAGE) return null

  const visiblePages = getVisiblePages(currentPage, totalPages)

  return (
    <nav aria-label="Past bookings pagination" className="flex flex-col items-center gap-3 pt-2 sm:flex-row sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{startIndex}–{endIndex}</span> of{" "}
        <span className="font-semibold text-foreground">{totalItems}</span> past bookings
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="h-9"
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
              variant={page === currentPage ? "default" : "ghost"}
              size="sm"
              onClick={() => onPageChange(page)}
              className="h-9 min-w-9 px-3"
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
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="h-9"
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </nav>
  )
}

export function MyBookings({ bookings, isLoading = false, onCancelBooking, onLeaveReview, onMessageOwner }) {
  const [pastPage, setPastPage] = useState(1)

  const upcomingBookings = useMemo(
    () =>
      bookings.filter((b) => b.status === "confirmed" || b.status === "pending"),
    [bookings]
  )

  const pastBookings = useMemo(
    () =>
      [...bookings]
        .filter((b) => b.status === "completed" || b.status === "cancelled")
        .sort((a, b) => {
          const byDate = String(b.date || "").localeCompare(String(a.date || ""))
          if (byDate !== 0) return byDate
          return String(b.id || "").localeCompare(String(a.id || ""))
        }),
    [bookings]
  )

  const pastPagination = useMemo(
    () => paginateItems(pastBookings, pastPage, PAST_BOOKINGS_PER_PAGE),
    [pastBookings, pastPage]
  )

  useEffect(() => {
    setPastPage(1)
  }, [pastBookings.length])

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <PlayerBookingCardSkeleton />
        <PlayerBookingCardSkeleton />
        <span className="sr-only">Loading your bookings…</span>
      </div>
    )
  }

  return (
    <div className="space-y-12">
      <section>
        <DashboardSectionHeader
          title="Upcoming Bookings"
          description="Your confirmed and pending reservations at a glance."
        />

        {upcomingBookings.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="Nothing booked yet"
            description="Find a court you love and your upcoming games will show up here."
            action={
              <Button asChild>
                <Link href="/grounds">Discover grounds</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {upcomingBookings.map((booking) => (
              <PlayerBookingCard
                key={booking.id}
                booking={booking}
                variant="upcoming"
                onCancelBooking={onCancelBooking}
                onLeaveReview={onLeaveReview}
                onMessageOwner={onMessageOwner}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <DashboardSectionHeader
          title="Past Bookings"
          description={
            pastBookings.length > PAST_BOOKINGS_PER_PAGE
              ? `Showing ${PAST_BOOKINGS_PER_PAGE} bookings per page, newest first.`
              : "Completed and cancelled bookings from your history."
          }
        />

        {pastBookings.length === 0 ? (
          <EmptyState
            icon={History}
            title="No past bookings"
            description="Games you've played will be listed here, ready for a quick review."
          />
        ) : (
          <div className="space-y-4">
            {pastPagination.paginatedItems.map((booking) => (
              <PlayerBookingCard
                key={booking.id}
                booking={booking}
                variant="past"
                onCancelBooking={onCancelBooking}
                onLeaveReview={onLeaveReview}
                onMessageOwner={onMessageOwner}
              />
            ))}

            <PastBookingsPagination
              totalItems={pastPagination.totalItems}
              currentPage={pastPagination.currentPage}
              totalPages={pastPagination.totalPages}
              startIndex={pastPagination.startIndex}
              endIndex={pastPagination.endIndex}
              onPageChange={setPastPage}
            />
          </div>
        )}
      </section>
    </div>
  )
}
