"use client"

import { useMemo, useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { AdminEmptyState } from "@/components/admin/admin-empty-state"
import { DashboardSectionHeader } from "@/components/dashboard/dashboard-section-header"
import { PlayerBookingCard } from "@/components/dashboard/player-booking-card"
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
    <div className="flex flex-col items-center gap-3 rounded-xl border border-gray-200/80 bg-white px-4 py-4 shadow-sm sm:flex-row sm:justify-between">
      <p className="text-sm text-gray-600">
        Showing <span className="font-semibold text-navy">{startIndex}–{endIndex}</span> of{" "}
        <span className="font-semibold text-navy">{totalItems}</span> past bookings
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

export function MyBookings({ bookings, onCancelBooking, onLeaveReview, onMessageOwner }) {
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

  return (
    <div className="space-y-10">
      <section>
        <DashboardSectionHeader
          title="Upcoming Bookings"
          description="Your confirmed and pending reservations at a glance."
        />

        {upcomingBookings.length === 0 ? (
          <div className="overflow-hidden rounded-xl border border-gray-200/80 bg-white shadow-sm">
            <AdminEmptyState
              icon={Calendar}
              title="No upcoming bookings"
              description="Book a ground to see your reservations here."
            />
          </div>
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
          <div className="overflow-hidden rounded-xl border border-gray-200/80 bg-white shadow-sm">
            <AdminEmptyState
              icon={History}
              title="No past bookings"
              description="Your booking history will appear here."
            />
          </div>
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
