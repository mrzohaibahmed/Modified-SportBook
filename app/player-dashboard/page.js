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
import { Button } from "@/components/ui/button"

export default function PlayerDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [grounds, setGrounds] = useState([])
  const [bookings, setBookings] = useState([])
  const [reviewModal, setReviewModal] = useState(null)
  const [showEditProfile, setShowEditProfile] = useState(false)

  // Load real grounds and mark favorites from MongoDB
  useEffect(() => {
    const fetchGroundsAndFavorites = async () => {
      if (!user?.uid) return;
      
      try {
        // Fetch all grounds (only show active ones on player side)
        const groundsRes = await fetch('/api/grounds')
        if (!groundsRes.ok) return
        let groundsData = await groundsRes.json()
        groundsData = groundsData.filter((g) => g.isActive !== false)
        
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
        const res = await fetch(`/api/bookings?playerId=${user.uid}`)
        if (res.ok) {
          const data = await res.json()
          // Transform to UI shape - group slots by booking
          const bookingsMap = new Map();
          data.forEach(b => {
            // Handle legacy format or new format with slots
            const slots = b.slots && b.slots.length > 0 ? b.slots : [{ startTime: b.startTime, endTime: b.endTime, court: b.court }];
            
            bookingsMap.set(b._id, {
              id: b._id,
              groundId: b.groundId,
              groundName: b.groundName,
              groundImage: b.groundImage,
              date: b.date,
              slots: slots,
              status: b.status,
              totalPrice: b.totalPrice,
              canReview: b.status === 'completed',
              slotCount: slots.length,
            });
          });
          
          setBookings(Array.from(bookingsMap.values()))
        }
      } catch (e) {
        console.error('Failed to load bookings', e)
      }
    }
    fetchBookings()
  }, [user?.uid])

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
    if (!confirm("Are you sure you want to cancel this booking?")) return
    try {
      const res = await fetch("/api/bookings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bookingId, status: "cancelled" }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        alert(data.message || "Failed to cancel booking")
        return
      }
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: "cancelled" } : b))
      )
    } catch (e) {
      console.error("Cancel booking failed", e)
      alert("Failed to cancel booking. Please try again.")
    }
  }

  const handleLeaveReview = (groundId, groundName) => {
    setReviewModal({ groundId, groundName })
  }

  const handleSubmitReview = (review) => {
    alert(`Review submitted for ${review.groundId}: ${review.rating} stars - ${review.comment}`)

    setBookings(
      bookings.map((booking) =>
        booking.groundId === review.groundId && booking.canReview
          ? { ...booking, canReview: false }
          : booking
      )
    )
  }

  const handleUpdateProfile = (updatedUser) => {
    alert(`Profile updated successfully! Name: ${updatedUser.name}, Email: ${updatedUser.email}`)
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1 py-8 bg-muted-gray">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-3xl font-bold text-navy mb-2">{user.name}'s Dashboard</h1>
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
          onSubmitReview={handleSubmitReview}
          onClose={() => setReviewModal(null)}
        />
      )}

      {/* Edit Profile Modal */}
      {showEditProfile && user && (
        <EditProfileModal
          user={user}
          onUpdateProfile={handleUpdateProfile}
          onClose={() => setShowEditProfile(false)}
        />
      )}
    </div>
  )
}
