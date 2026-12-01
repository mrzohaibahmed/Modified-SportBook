"use client"

import { useMemo, useState, useEffect } from "react"
import Link from "next/link"
import { Calendar, ChevronLeft, ChevronRight, History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { PlayerBookingCard, PlayerBookingCardSkeleton } from "@/components/dashboard/player-booking-card"
import { paginateItems } from "@/lib/admin-table-utils"

const PAST_BOOKINGS_PER_PAGE = 5

/**
 * Upcoming or past bookings as compact rows (the segmented control lives in
 * the page). Same data and handlers as before.
 */
export function MyBookings({ bookings, isLoading = false, segment = "upcoming", onCancelBooking, onLeaveReview, onMessageOwner }) {
  const [pastPage, setPastPage] = useState(1)

  const upcomingBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.status === "confirmed" || b.status === "pending")
        .sort((a, b) => String(a.date || "").localeCompare(String(b.date || ""))),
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

  const pastPagination = useMemo(() => paginateItems(pastBookings, pastPage, PAST_BOOKINGS_PER_PAGE), [pastBookings, pastPage])

  useEffect(() => {
    setPastPage(1)
  }, [pastBookings.length])

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <PlayerBookingCardSkeleton />
        <PlayerBookingCardSkeleton />
        <span className="sr-only">Loading your bookings…</span>
      </div>
    )
  }

  if (segment === "upcoming") {
    return upcomingBookings.length === 0 ? (
      <EmptyState
        icon={Calendar}
        title="Nothing booked yet"
        description="Find a court you love and your upcoming games will show up here."
        action={
          <Button asChild>
            <Link href="/grounds">Browse grounds</Link>
          </Button>
        }
      />
    ) : (
      <div className="space-y-3">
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
    )
  }

  return pastBookings.length === 0 ? (
    <EmptyState icon={History} title="No past bookings" description="Games you've played will be listed here, ready for a quick review." />
  ) : (
    <div className="space-y-3">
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
      {pastPagination.totalPages > 1 && (
        <nav aria-label="Past bookings pages" className="flex items-center justify-between gap-3 pt-1">
          <p className="text-sm text-muted-foreground">
            {pastPagination.startIndex}–{pastPagination.endIndex} of {pastPagination.totalItems}
          </p>
          <div className="flex gap-1.5">
            <Button
              variant="secondary"
              size="icon"
              className="size-9"
              disabled={pastPagination.currentPage <= 1}
              onClick={() => setPastPage((p) => p - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className="size-9"
              disabled={pastPagination.currentPage >= pastPagination.totalPages}
              onClick={() => setPastPage((p) => p + 1)}
              aria-label="Next page"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </nav>
      )}
    </div>
  )
}
