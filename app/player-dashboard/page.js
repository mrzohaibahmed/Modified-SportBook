"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { Skeleton } from "@/components/ui/skeleton"
import { PageTitle } from "@/components/layout/page-title"
import { friendlyDate, getBookingSlots, timeSpan } from "@/components/dashboard/player-booking-card"
import { formatPrice } from "@/lib/price-format"
import { FavoritesSection } from "@/components/player/favorites-section"
import { MyBookings } from "@/components/player/my-bookings"
import { ReviewModal } from "@/components/player/review-modal"
import { MessengerLauncher, MessengerWindow } from "@/components/chat/messenger-window"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { showError, showSuccess } from "@/lib/toast"
import { fetchBrowsePrices, fetchPaymentStatuses, withPaymentStatuses } from "@/lib/pricing-client"
import { Button } from "@/components/ui/button"
import { authFetch } from "@/lib/api-client"

export default function PlayerDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [grounds, setGrounds] = useState([])
  const [bookings, setBookings] = useState([])
  const [segment, setSegment] = useState("upcoming")
  const [groundsLoading, setGroundsLoading] = useState(true)
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [reviewModal, setReviewModal] = useState(null)
  const [cancelDialog, setCancelDialog] = useState({ open: false, bookingId: null })
  const [messengerOpen, setMessengerOpen] = useState(false)
  const [messengerBookingId, setMessengerBookingId] = useState(null)
  const [chatUnread, setChatUnread] = useState(0)

  // ?tab=favorites (older links) scrolls to the favourites row.
  const wantsFavourites = searchParams.get("tab") === "favorites"
  useEffect(() => {
    if (!wantsFavourites || groundsLoading) return
    document.getElementById("favourites")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [wantsFavourites, groundsLoading])

  // Load real grounds and mark favorites from MongoDB
  useEffect(() => {
    const fetchGroundsAndFavorites = async () => {
      if (!user?.uid) return;
      
      try {
        // Fetch all grounds
        const groundsRes = await fetch('/api/grounds')
        if (!groundsRes.ok) return
        const groundsData = await groundsRes.json()
        
        // Fetch user's favorites
        const favoritesRes = await authFetch(`/api/favorites?uid=${user.uid}`)
        const favoriteGrounds = favoritesRes.ok ? await favoritesRes.json() : []
        const favoriteIds = favoriteGrounds.map(f => f.id)

        // Transform grounds and mark favorites (initially with base price)
        const baseTransformed = groundsData.map(g => ({
          id: g._id,
          name: g.name,
          description: g.description,
          address: g.address,
          latitude: g.latitude,
          longitude: g.longitude,
          price: g.pricePerHour,
          sportType: g.sportType,
          courts: g.numberOfCourts,
          images: g.images || ["/placeholder.svg"],
          rating: g.rating || 0,
          isFavorite: favoriteIds.includes(g._id),
        }))

        // Show favourites straight away at base price; dynamic prices are
        // merged in when they arrive (they can depend on a slow weather lookup).
        setGrounds(baseTransformed)
        setGroundsLoading(false)

        // Badge grounds that can't be booked online yet (owner payouts not
        // set up). Runs alongside pricing; failure just means no badges.
        fetchPaymentStatuses(baseTransformed.map((g) => g.id)).then((statuses) =>
          setGrounds((prev) => withPaymentStatuses(prev, statuses))
        )

        // One request prices every ground (was one request per ground).
        const prices = await fetchBrowsePrices(baseTransformed.map((g) => g.id))
        setGrounds((prev) =>
          prev.map((g) => {
            const pricing = prices[g.id]
            if (!g.dynamic && pricing?.isDynamic && typeof pricing.pricePerHour === "number") {
              return { ...g, price: pricing.pricePerHour, dynamic: true, basePrice: g.price }
            }
            return g
          })
        )
      } catch (e) {
        console.error('Failed to load grounds and favorites', e)
      } finally {
        setGroundsLoading(false)
      }
    }
    fetchGroundsAndFavorites()
  }, [user?.uid])

  useEffect(() => {
    const fetchBookings = async () => {
      if (!user?.uid) return;
      try {
        const [bookingsRes, reviewsRes] = await Promise.all([
          authFetch(`/api/bookings?playerId=${user.uid}`),
          authFetch(`/api/reviews?playerId=${user.uid}`),
        ]);
        const data = bookingsRes.ok ? await bookingsRes.json() : [];
        const reviews = reviewsRes.ok ? await reviewsRes.json() : [];
        const reviewedBookingIds = new Set(reviews.map((r) => String(r.bookingId)));

        const toLocalDateTime = (dateStr, timeStr) => {
          const [year, month, day] = String(dateStr || "").split("-").map(Number)
          const [hour, minute] = String(timeStr || "00:00").split(":").map(Number)
          if (!year || !month || !day) return null
          return new Date(year, month - 1, day, Number(hour) || 0, Number(minute) || 0, 0, 0)
        }

        const toMinutes = (timeStr) => {
          const [h, m] = String(timeStr || "00:00").split(":").map(Number)
          return (Number(h) || 0) * 60 + (Number(m) || 0)
        }

        const getLatestEndTime = (slots) => {
          if (!Array.isArray(slots) || slots.length === 0) return "00:00"
          return slots.reduce((latest, s) => {
            const current = String(s?.endTime || "00:00")
            return toMinutes(current) > toMinutes(latest) ? current : latest
          }, "00:00")
        }

        const isBookingEnded = (b) => {
          const slots = b.slots && b.slots.length > 0 ? b.slots : [{ startTime: b.startTime, endTime: b.endTime, court: b.court }]
          const latestEndTime = getLatestEndTime(slots)
          const endDateTime = toLocalDateTime(b.date, latestEndTime)
          if (!endDateTime) return false
          return endDateTime <= new Date()
        }

        const bookingsMap = new Map();
        data.forEach((b) => {
          const slots = b.slots && b.slots.length > 0 ? b.slots : [{ startTime: b.startTime, endTime: b.endTime, court: b.court }];
          const ended = isBookingEnded({ ...b, slots })
          const effectiveStatus =
            (b.status === "confirmed" || b.status === "pending") && ended
              ? "completed"
              : b.status
          const canReview =
            effectiveStatus === "completed" &&
            !reviewedBookingIds.has(String(b._id));

          bookingsMap.set(b._id, {
            id: b._id,
            ownerId: b.ownerId,
            groundId: b.groundId,
            groundName: b.groundName,
            groundImage: b.groundImage,
            groundLatitude: b.groundLatitude,
            groundLongitude: b.groundLongitude,
            date: b.date,
            slots,
            status: effectiveStatus,
            totalPrice: b.totalPrice,
            canReview,
            slotCount: slots.length,
          });
        });

        setBookings(Array.from(bookingsMap.values()));
      } catch (e) {
        console.error("Failed to load bookings", e);
      } finally {
        setBookingsLoading(false);
      }
    };
    fetchBookings();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return
    const loadUnread = async () => {
      try {
        const res = await authFetch(`/api/conversations?playerId=${encodeURIComponent(user.uid)}`)
        if (res.ok) {
          const data = await res.json()
          const count = (Array.isArray(data) ? data : []).reduce(
            (sum, c) => sum + (c.playerUnreadCount || 0),
            0
          )
          setChatUnread(count)
        }
      } catch (e) {
        console.error("Failed to load chat unread count", e)
      }
    }
    loadUnread()
    const interval = setInterval(loadUnread, 15000)
    return () => clearInterval(interval)
  }, [user?.uid, messengerOpen])

  // Redirect if not player
  useEffect(() => {
    if (user && user.role !== "player") {
      router.push("/owner-dashboard")
    }
  }, [user, router])

  if (!user || user.role !== "player") {
    return null
  }

  const favoriteGrounds = grounds.filter((ground) => ground.isFavorite)

  const handleBookGround = (groundId) => {
    router.push(`/booking/${groundId}`)
  }

  const handleToggleFavorite = async (groundId) => {
    const ground = grounds.find(g => g.id === groundId)
    if (!ground || !user?.uid) return

    try {
      if (ground.isFavorite) {
        // Remove from favorites
        const response = await authFetch(`/api/favorites?uid=${user.uid}&groundId=${groundId}`, {
          method: 'DELETE'
        })
        if (response.ok) {
          setGrounds(grounds.map(g => 
            g.id === groundId ? { ...g, isFavorite: false } : g
          ))
        }
      } else {
        // Add to favorites
        const response = await authFetch('/api/favorites', {
          method: 'POST',
          body: JSON.stringify({ uid: user.uid, groundId })
        })
        if (response.ok) {
          setGrounds(grounds.map(g => 
            g.id === groundId ? { ...g, isFavorite: true } : g
          ))
        }
      }
    } catch (error) {
      console.error('Failed to toggle favorite:', error)
    }
  }

  const handleCancelBooking = async (bookingId) => {
    setCancelDialog({ open: true, bookingId })
  }

  const confirmCancelBooking = async () => {
    const bookingId = cancelDialog.bookingId
    if (!bookingId) return
    try {
      const res = await authFetch("/api/bookings", {
        method: "PUT",
        body: JSON.stringify({ id: bookingId, status: "cancelled" }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        showError(data.message || "Failed to cancel booking")
        return
      }
      const data = await res.json().catch(() => ({}))
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: "cancelled" } : b))
      )
      showSuccess(data.message || "Booking cancelled")
    } catch (e) {
      console.error("Cancel booking failed", e)
      showError("Failed to cancel booking. Please try again.")
    } finally {
      setCancelDialog({ open: false, bookingId: null })
    }
  }

  const handleLeaveReview = (bookingId, groundId, groundName) => {
    setReviewModal({ bookingId, groundId, groundName })
  }

  const handleSubmitReview = async (review) => {
    try {
      const res = await authFetch("/api/reviews", {
        method: "POST",
        body: JSON.stringify({
          groundId: review.groundId,
          bookingId: review.bookingId,
          playerId: user.uid,
          rating: review.rating,
          comment: review.comment || "",
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showError(data.message || "Failed to submit review")
        return
      }
      setBookings(
        bookings.map((b) =>
          b.id === review.bookingId ? { ...b, canReview: false } : b
        )
      )
      setReviewModal(null)
    } catch (e) {
      console.error("Submit review failed", e)
      showError("Failed to submit review. Please try again.")
    }
  }

  const handleMessageOwner = (booking) => {
    setMessengerBookingId(booking.id)
    setMessengerOpen(true)
  }

  const totalSpent = bookings.reduce((sum, booking) => {
    const isValidSpentStatus =
      booking.status === "confirmed" || booking.status === "completed"
    return isValidSpentStatus ? sum + (booking.totalPrice || 0) : sum
  }, 0)

  const upcomingList = bookings
    .filter((b) => b.status === "confirmed" || b.status === "pending")
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
  const nextGame = upcomingList.find((b) => b.status === "confirmed")
  const nextSlots = nextGame ? getBookingSlots(nextGame) : []
  const nextDirections =
    nextGame && typeof nextGame.groundLatitude === "number" && typeof nextGame.groundLongitude === "number"
      ? `https://www.google.com/maps/dir/?api=1&destination=${nextGame.groundLatitude},${nextGame.groundLongitude}`
      : null

  const stats = [
    { label: "Total bookings", value: String(bookings.length), note: `${upcomingList.length} upcoming` },
    { label: "Total spent", value: formatPrice(totalSpent), note: "All time" },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ConfirmDialog
        open={cancelDialog.open}
        onOpenChange={(open) => setCancelDialog((s) => ({ ...s, open }))}
        title="Cancel booking?"
        description="You'll get a full refund to your original payment method, and the slot will be freed up for others."
        confirmText="Cancel booking"
        onConfirm={confirmCancelBooking}
        confirmVariantClassName="bg-red-600 hover:bg-red-700 text-white"
      />
      <Header user={user} onLogout={logout} />
      <main id="main" className="flex-1 pb-10 pt-10 md:pb-16 md:pt-9">
        <div className="app-container">
          <PageTitle
            title="Bookings"
            subtitle="Your games and favourites"
            desktopTitle="My bookings"
            desktopSubtitle="Your games and favourite grounds"
          />

          <div className="mt-4 lg:mt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_410px] lg:items-start lg:gap-10">
            <div className="min-w-0">
              <ul className="grid grid-cols-2 gap-2.5">
                {stats.map((s) => (
                  <li key={s.label} className="min-w-0 rounded-[20px] bg-card px-4 py-3.5 shadow-soft">
                    <p className="text-[13px] text-muted-foreground">{s.label}</p>
                    {bookingsLoading ? (
                      <Skeleton className="my-1 h-7 w-20" />
                    ) : (
                      <p className="truncate text-[clamp(18px,5.5vw,22px)] font-bold tracking-[-0.02em] text-foreground">
                        {s.value}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-slot-open-fg">{s.note}</p>
                  </li>
                ))}
              </ul>

              <div role="tablist" aria-label="Bookings" className="mt-3 flex rounded-[10px] bg-control p-0.5 lg:w-[280px]">
                {[
                  { id: "upcoming", label: "Upcoming" },
                  { id: "past", label: "Past" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={segment === t.id}
                    onClick={() => setSegment(t.id)}
                    className={
                      segment === t.id
                        ? "min-h-[34px] flex-1 rounded-lg bg-card text-sm font-semibold text-foreground shadow-[0_2px_6px_rgba(0,0,0,0.1)]"
                        : "min-h-[34px] flex-1 rounded-lg text-sm font-semibold text-foreground/80"
                    }
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="mt-3.5" role="tabpanel">
                <MyBookings
                  bookings={bookings}
                  isLoading={bookingsLoading}
                  segment={segment}
                  onCancelBooking={handleCancelBooking}
                  onLeaveReview={handleLeaveReview}
                  onMessageOwner={handleMessageOwner}
                />
              </div>

              <FavoritesSection
                favoriteGrounds={favoriteGrounds}
                isLoading={groundsLoading}
                onBookGround={handleBookGround}
                onRemoveFavorite={handleToggleFavorite}
              />
            </div>

            {/* Desktop: next game */}
            <aside className="hidden lg:sticky lg:top-[88px] lg:block" aria-label="Next game">
              {nextGame ? (
                <div className="overflow-hidden rounded-[20px] bg-card shadow-soft">
                  <div className="relative aspect-video bg-secondary">
                    <img src={nextGame.groundImage || "/placeholder.svg"} alt="" className="size-full object-cover" />
                    <span className="absolute left-3 top-3 rounded-full bg-glass px-2.5 py-[5px] text-xs font-semibold text-foreground backdrop-blur-md">
                      Next game · {friendlyDate(nextGame.date)}
                    </span>
                  </div>
                  <div className="px-4 pb-4 pt-3.5">
                    <p className="text-lg font-bold text-foreground">{nextGame.groundName}</p>
                    <p className="text-sm text-muted-foreground">
                      {timeSpan(nextSlots)}
                      {nextSlots[0]?.court != null ? ` · Court ${[...new Set(nextSlots.map((s) => s.court))].join(", ")}` : ""}
                    </p>
                    <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                      {nextDirections ? (
                        <Button asChild>
                          <a href={nextDirections} target="_blank" rel="noopener noreferrer">
                            Directions
                          </a>
                        </Button>
                      ) : (
                        <Button asChild>
                          <a href={`/booking/${nextGame.groundId}`}>View ground</a>
                        </Button>
                      )}
                      <Button variant="secondary" onClick={() => handleMessageOwner(nextGame)}>
                        Message
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-[20px] bg-card p-5 shadow-soft">
                  <p className="font-semibold text-foreground">No games coming up</p>
                  <p className="mt-1 text-sm text-muted-foreground">Pick a ground and book an hour or two.</p>
                  <Button asChild className="mt-4 w-full">
                    <a href="/grounds">Browse grounds</a>
                  </Button>
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>
      <Footer />

      {reviewModal && (
        <ReviewModal
          groundId={reviewModal.groundId}
          groundName={reviewModal.groundName}
          bookingId={reviewModal.bookingId}
          onSubmitReview={handleSubmitReview}
          onClose={() => setReviewModal(null)}
        />
      )}

      {!messengerOpen && user && (
        <MessengerLauncher
          className="hidden md:flex"
          unreadCount={chatUnread}
          onClick={() => {
            setMessengerBookingId(null)
            setMessengerOpen(true)
          }}
        />
      )}

      {user && (
        <MessengerWindow
          isOpen={messengerOpen}
          onClose={() => {
            setMessengerOpen(false)
            setMessengerBookingId(null)
          }}
          userId={user.uid}
          userRole="player"
          activeBookingId={messengerBookingId}
        />
      )}
    </div>
  )
}
