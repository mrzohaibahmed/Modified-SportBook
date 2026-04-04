"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FavoritesSection } from "@/components/player/favorites-section"
import { MyBookings } from "@/components/player/my-bookings"
import { ReviewModal } from "@/components/player/review-modal"
import { EditProfileModal } from "@/components/profile/edit-profile-modal"
import { formatDashboardDisplayName } from "@/lib/display-name"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { showError, showSuccess } from "@/lib/toast"
import { Button } from "@/components/ui/button"

export default function PlayerDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [grounds, setGrounds] = useState([])
  const [bookings, setBookings] = useState([])
  const [reviewModal, setReviewModal] = useState(null)
  const [showEditProfile, setShowEditProfile] = useState(false)
  const [cancelDialog, setCancelDialog] = useState({ open: false, bookingId: null })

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
        const favoritesRes = await fetch(`/api/favorites?uid=${user.uid}`)
        const favoriteGrounds = favoritesRes.ok ? await favoritesRes.json() : []
        const favoriteIds = favoriteGrounds.map(f => f.id)

        // Transform grounds and mark favorites
        const transformed = groundsData.map(g => ({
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
        
        setGrounds(transformed)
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
          fetch(`/api/bookings?playerId=${user.uid}`),
          fetch(`/api/reviews?playerId=${user.uid}`),
        ]);
        const data = bookingsRes.ok ? await bookingsRes.json() : [];
        const reviews = reviewsRes.ok ? await reviewsRes.json() : [];
        const reviewedBookingIds = new Set(reviews.map((r) => String(r.bookingId)));

        const isBookingEnded = (b) => {
          const slots = b.slots && b.slots.length > 0 ? b.slots : [{ startTime: b.startTime, endTime: b.endTime, court: b.court }];
          const lastSlot = slots[slots.length - 1];
          const endDateTime = new Date(`${b.date}T${lastSlot.endTime}`);
          return endDateTime < new Date();
        };

        const bookingsMap = new Map();
        data.forEach((b) => {
          const slots = b.slots && b.slots.length > 0 ? b.slots : [{ startTime: b.startTime, endTime: b.endTime, court: b.court }];
          const canReview =
            (b.status === "completed" || b.status === "confirmed") &&
            isBookingEnded({ ...b, slots }) &&
            !reviewedBookingIds.has(String(b._id));

          bookingsMap.set(b._id, {
            id: b._id,
            groundId: b.groundId,
            groundName: b.groundName,
            groundImage: b.groundImage,
            groundLatitude: b.groundLatitude,
            groundLongitude: b.groundLongitude,
            date: b.date,
            slots,
            status: b.status,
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
        const response = await fetch(`/api/favorites?uid=${user.uid}&groundId=${groundId}`, {
          method: 'DELETE'
        })
        if (response.ok) {
          setGrounds(grounds.map(g => 
            g.id === groundId ? { ...g, isFavorite: false } : g
          ))
        }
      } else {
        // Add to favorites
        const response = await fetch('/api/favorites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
      const res = await fetch("/api/bookings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bookingId, status: "cancelled" }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        showError(data.message || "Failed to cancel booking")
        return
      }
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: "cancelled" } : b))
      )
      showSuccess("Booking cancelled")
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
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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

  return (
    <div className="min-h-screen flex flex-col">
      <ConfirmDialog
        open={cancelDialog.open}
        onOpenChange={(open) => setCancelDialog((s) => ({ ...s, open }))}
        title="Cancel booking?"
        description="This will free up the slot for others."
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
                  ${bookings.reduce((sum, b) => sum + b.totalPrice, 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-sm text-gray-600">Total Spent</div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content Tabs */}
          <Tabs defaultValue="favorites" className="space-y-6">
            <TabsList className="grid w-full grid-cols-2 bg-white">
              <TabsTrigger value="favorites" className="data-[state=active]:bg-navy data-[state=active]:text-white">
                My Favorites
              </TabsTrigger>
              <TabsTrigger value="bookings" className="data-[state=active]:bg-navy data-[state=active]:text-white">
                My Bookings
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
    </div>
  )
}
