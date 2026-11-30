"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  const [grounds, setGrounds] = useState([])
  const [bookings, setBookings] = useState([])
  const [activeTab, setActiveTab] = useState("favorites")
  const [reviewModal, setReviewModal] = useState(null)
  const [showEditProfile, setShowEditProfile] = useState(false)
  const [cancelDialog, setCancelDialog] = useState({ open: false, bookingId: null })
  const [messengerOpen, setMessengerOpen] = useState(false)
  const [messengerBookingId, setMessengerBookingId] = useState(null)
  const [chatUnread, setChatUnread] = useState(0)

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

  return (
    <div className="min-h-screen flex flex-col">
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
      <main className="flex-1 bg-muted-gray pt-24 pb-8 sm:pt-[6.25rem] sm:pb-8">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-3xl font-bold text-navy mb-2">{formatDashboardDisplayName(user.name)}</h1>
                <p className="text-gray-600">Manage your favorites and bookings</p>
              </div>
              <Button
                onClick={() => setShowEditProfile(true)}
                variant="outline"
                className="bg-transparent border-navy text-navy hover:bg-navy hover:text-white"
              >
                Edit Profile
              </Button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-orange mb-2">{bookings.length}</div>
                <div className="text-sm text-gray-600">Total Bookings</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-blue mb-2">
                  {bookings.filter((b) => b.status === "confirmed").length}
                </div>
                <div className="text-sm text-gray-600">Upcoming</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-green mb-2">{favoriteGrounds.length}</div>
                <div className="text-sm text-gray-600">Favorites</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-purple mb-2">
                  {formatPKR(totalSpent)}
                </div>
                <div className="text-sm text-gray-600">Total Spent</div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="grid w-full grid-cols-2 rounded-xl bg-gray-100 p-1">
              <TabsTrigger
                value="bookings"
                className={`rounded-lg border transition-all duration-300 ${activeTab === "bookings" ? "bg-orange text-white border-orange shadow-sm" : "text-gray-700 bg-gray-200 border-gray-300 hover:bg-gray-300"}`}
              >
                My Bookings
              </TabsTrigger>
              <TabsTrigger
                value="favorites"
                className={`rounded-lg border transition-all duration-300 ${activeTab === "favorites" ? "bg-orange text-white border-orange shadow-sm" : "text-gray-700 bg-gray-200 border-gray-300 hover:bg-gray-300"}`}
              >
                My Favorites
              </TabsTrigger>
            </TabsList>

            <TabsContent value="favorites">
              <FavoritesSection
                favoriteGrounds={favoriteGrounds}
                onBookGround={handleBookGround}
                onRemoveFavorite={handleToggleFavorite}
              />
            </TabsContent>

            <TabsContent value="bookings">
              <MyBookings
                bookings={bookings}
                onCancelBooking={handleCancelBooking}
                onLeaveReview={handleLeaveReview}
                onMessageOwner={handleMessageOwner}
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
