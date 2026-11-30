"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { CalendarCheck, CalendarDays, Heart, Wallet } from "lucide-react"
import { FavoritesSection } from "@/components/player/favorites-section"
import { MyBookings } from "@/components/player/my-bookings"
import { ReviewModal } from "@/components/player/review-modal"
import { EditProfileModal } from "@/components/profile/edit-profile-modal"
import { formatDashboardDisplayName } from "@/lib/display-name"
import { MessengerLauncher, MessengerWindow } from "@/components/chat/messenger-window"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { showError, showSuccess } from "@/lib/toast"
import { fetchBrowsePrices } from "@/lib/pricing-client"
import { Button } from "@/components/ui/button"
import { formatPKR } from "@/lib/currency"
import { authFetch } from "@/lib/api-client"

export default function PlayerDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [grounds, setGrounds] = useState([])
  const [bookings, setBookings] = useState([])
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "favorites" ? "favorites" : "bookings"
  )
  const [groundsLoading, setGroundsLoading] = useState(true)
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [reviewModal, setReviewModal] = useState(null)
  const [showEditProfile, setShowEditProfile] = useState(false)
  const [cancelDialog, setCancelDialog] = useState({ open: false, bookingId: null })
  const [messengerOpen, setMessengerOpen] = useState(false)
  const [messengerBookingId, setMessengerBookingId] = useState(null)
  const [chatUnread, setChatUnread] = useState(0)

  // Keep the tab in sync with ?tab= (used by the mobile tab bar)
  useEffect(() => {
    const tab = searchParams.get("tab")
    if (tab === "bookings" || tab === "favorites") setActiveTab(tab)
  }, [searchParams])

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

        // One request prices every ground (was one request per ground).
        const prices = await fetchBrowsePrices(baseTransformed.map((g) => g.id))
        const withDynamic = await Promise.all(
          baseTransformed.map(async (g) => {
            try {
              const pricing = prices[g.id]
              if (!pricing) return g
              if (pricing.isDynamic && typeof pricing.pricePerHour === "number") {
                return {
                  ...g,
                  price: pricing.pricePerHour,
                  dynamic: true,
                  basePrice: g.price,
                }
              }
              return g
            } catch {
              return g
            }
          })
        )
        
        setGrounds(withDynamic)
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

  const handleUpdateProfile = (updatedUser) => {
    showSuccess("Profile updated successfully")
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

  const upcomingCount = bookings.filter((b) => b.status === "confirmed").length
  const stats = [
    { label: "Total bookings", value: bookings.length, icon: CalendarDays, loading: bookingsLoading },
    { label: "Upcoming", value: upcomingCount, icon: CalendarCheck, loading: bookingsLoading },
    { label: "Favourites", value: favoriteGrounds.length, icon: Heart, loading: groundsLoading },
    { label: "Total spent", value: formatPKR(totalSpent), icon: Wallet, loading: bookingsLoading },
  ]

  return (
    <div className="flex min-h-screen flex-col">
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
      <main id="main" className="flex-1 bg-surface pb-16 pt-8 sm:pt-12">
        <div className="container">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-muted-foreground">
                Hi, {formatDashboardDisplayName(user.name)}
              </p>
              <h1 className="mt-1 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">My Bookings</h1>
            </div>
            <Button onClick={() => setShowEditProfile(true)} variant="outline" className="self-start sm:self-auto">
              Edit profile
            </Button>
          </div>

          {/* Stats */}
          <ul className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {stats.map(({ label, value, icon: Icon, loading }) => (
              <li key={label} className="min-w-0 rounded-3xl bg-card p-5 shadow-soft">
                <Icon className="size-5 text-orange" aria-hidden />
                {loading ? (
                  <Skeleton className="mt-4 h-8 w-16" />
                ) : (
                  <p className="mt-4 truncate text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{value}</p>
                )}
                <p className="mt-0.5 text-sm text-muted-foreground">{label}</p>
              </li>
            ))}
          </ul>

          {/* Segmented tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-10 gap-8">
            <TabsList className="grid h-12 w-full grid-cols-2 sm:w-80">
              <TabsTrigger value="bookings">Bookings</TabsTrigger>
              <TabsTrigger value="favorites">Favourites</TabsTrigger>
            </TabsList>

            <TabsContent value="bookings">
              <MyBookings
                bookings={bookings}
                isLoading={bookingsLoading}
                onCancelBooking={handleCancelBooking}
                onLeaveReview={handleLeaveReview}
                onMessageOwner={handleMessageOwner}
              />
            </TabsContent>

            <TabsContent value="favorites">
              <FavoritesSection
                favoriteGrounds={favoriteGrounds}
                isLoading={groundsLoading}
                onBookGround={handleBookGround}
                onRemoveFavorite={handleToggleFavorite}
              />
            </TabsContent>
          </Tabs>
        </div>
      </main>
      <Footer />

      {/* Review Modal */}
      {reviewModal && (
        <ReviewModal
          groundId={reviewModal.groundId}
          groundName={reviewModal.groundName}
          bookingId={reviewModal.bookingId}
          onSubmitReview={handleSubmitReview}
          onClose={() => setReviewModal(null)}
        />
      )}

      {/* Edit Profile Modal */}
      {showEditProfile && user && (
        <EditProfileModal user={user} onClose={() => setShowEditProfile(false)} />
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
