"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { AddGroundForm } from "@/components/owner/add-ground-form"
import { GroundCard } from "@/components/owner/ground-card"
import { BlockTimeInterface } from "@/components/owner/block-time-interface"
import { BookingsModal } from "@/components/owner/bookings-modal"
import { ReviewsModal } from "@/components/owner/reviews-modal"
import { EditProfileModal } from "@/components/profile/edit-profile-modal"
import { MessengerLauncher, MessengerWindow } from "@/components/chat/messenger-window"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { formatDashboardDisplayName } from "@/lib/display-name"
import { showError, showSuccess, showWarning } from "@/lib/toast"
import { formatPKR } from "@/lib/currency"
import { adminFetchOptions } from "@/lib/api-no-store"
import { Loader2 } from "lucide-react"

export default function OwnerDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [grounds, setGrounds] = useState([])
  const [showAddForm, setShowAddForm] = useState(false)
  const [selectedGroundForBookings, setSelectedGroundForBookings] = useState(null)
  const [selectedGroundForReviews, setSelectedGroundForReviews] = useState(null)
  const [selectedGroundForBlocking, setSelectedGroundForBlocking] = useState(null)
  const [bookings, setBookings] = useState([])
  const [showEditProfile, setShowEditProfile] = useState(false)
  const [editingGround, setEditingGround] = useState(null)
  const [stripeStatus, setStripeStatus] = useState(null)
  const [stripeLoading, setStripeLoading] = useState(false)
  const [dynamicPricingEnabled, setDynamicPricingEnabled] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState({ open: false, groundId: null })
  const [messengerOpen, setMessengerOpen] = useState(false)
  const [messengerBookingId, setMessengerBookingId] = useState(null)
  const [chatUnread, setChatUnread] = useState(0)

  // Ref for smooth scrolling to Add Ground form
  const formRef = useRef(null)

  // Fetch Stripe Connect status for owner
  useEffect(() => {
    const fetchStripeStatus = async () => {
      if (!user?.uid) return
      try {
        const res = await fetch(`/api/stripe/connect/status?uid=${user.uid}`)
        if (res.ok) {
          const data = await res.json()
          setStripeStatus(data)
        }
      } catch (e) {
        console.error("Failed to load Stripe status", e)
      }
    }
    fetchStripeStatus()
  }, [user?.uid])

  // Fetch owner's dynamic pricing setting
  useEffect(() => {
    const fetchOwnerSettings = async () => {
      if (!user?.uid) return
      try {
        const res = await fetch(`/api/users/${user.uid}`)
        if (res.ok) {
          const data = await res.json()
          setDynamicPricingEnabled(!!data.dynamicPricingEnabled)
        }
      } catch (e) {
        console.error("Failed to load owner settings", e)
      }
    }
    fetchOwnerSettings()
  }, [user?.uid])

  const handleStripeOnboarding = async () => {
    if (!user?.uid) return
    setStripeLoading(true)
    try {
      const res = await fetch("/api/stripe/connect/onboarding-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: user.uid }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showError(data.message || "Failed to start Stripe onboarding")
        return
      }
      if (data.url) {
        window.location.href = data.url
      }
    } catch (e) {
      console.error("Stripe onboarding failed", e)
      showError("Stripe onboarding failed. Please try again.")
    } finally {
      setStripeLoading(false)
    }
  }

  const handleOpenStripeDashboard = async () => {
    if (!user?.uid) return
    setStripeLoading(true)
    try {
      const res = await fetch("/api/stripe/connect/login-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: user.uid }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showError(data.message || "Failed to open Stripe dashboard")
        return
      }
      if (data.url) {
        window.open(data.url, "_blank", "noopener,noreferrer")
      }
    } catch (e) {
      console.error("Stripe dashboard link failed", e)
      showError("Failed to open Stripe dashboard. Please try again.")
    } finally {
      setStripeLoading(false)
    }
  }

  const handleToggleDynamicPricing = async () => {
    if (!user?.uid) return
    const next = !dynamicPricingEnabled
    setDynamicPricingEnabled(next)
    try {
      const res = await fetch("/api/owners/dynamic-pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: user.uid, enabled: next }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showError(data.message || "Failed to update dynamic pricing")
        // revert toggle on failure
        setDynamicPricingEnabled(!next)
      }
    } catch (e) {
      console.error("Failed to update dynamic pricing", e)
      showError("Failed to update dynamic pricing. Please try again.")
      setDynamicPricingEnabled(!next)
    }
  }

  // Fetch grounds from database (with dynamic pricing when enabled)
  useEffect(() => {
    const fetchGrounds = async () => {
      if (!user?.uid) return

      try {
        const [groundsRes, ownerRes] = await Promise.all([
          fetch(`/api/grounds?ownerId=${user.uid}`, adminFetchOptions),
          fetch(`/api/users/${user.uid}`),
        ])
        if (!groundsRes.ok) {
          console.error("Failed to fetch grounds")
          return
        }
        const groundsData = await groundsRes.json()
        const ownerData = ownerRes.ok ? await ownerRes.json() : {}
        const dynamicPricingOn = !!ownerData.dynamicPricingEnabled

        const baseTransformed = groundsData.map((ground) => ({
          id: ground._id,
          name: ground.name,
          description: ground.description,
          address: ground.address,
          latitude: ground.latitude,
          longitude: ground.longitude,
          price: ground.pricePerHour,
          sportType: ground.sportType,
          courts: ground.numberOfCourts,
          images: ground.images,
          businessRegistrationCertificate: ground.businessRegistrationCertificate || "",
          utilityBillCopy: ground.utilityBillCopy || "",
          rating: ground.rating || 0,
          isActive: ground.isActive,
        }))

        if (!dynamicPricingOn) {
          setGrounds(baseTransformed)
          return
        }

        const withPricing = await Promise.all(
          baseTransformed.map(async (g) => {
            try {
              const res = await fetch(`/api/pricing/ground?groundId=${g.id}`)
              if (!res.ok) return g
              const pricing = await res.json()
              if (pricing.isDynamic) {
                return {
                  ...g,
                  dynamicPrice: pricing.pricePerHour,
                  basePrice: pricing.basePrice,
                  isDynamic: true,
                }
              }
              return g
            } catch {
              return g
            }
          })
        )
        setGrounds(withPricing)
      } catch (error) {
        console.error("Error fetching grounds:", error)
      }
    }

    fetchGrounds()
  }, [user?.uid])

  // Fetch bookings for owner
  useEffect(() => {
    const fetchOwnerBookings = async () => {
      if (!user?.uid) return
      try {
        const res = await fetch(`/api/bookings?ownerId=${user.uid}`)
        if (res.ok) {
          const data = await res.json()
          // Transform to show all slots within each booking
          const transformedBookings = [];
          data.forEach((b) => {
            // If booking has old structure (single slot), convert it
            if (!b.slots || b.slots.length === 0) {
              // Legacy booking format
              transformedBookings.push({
                id: b._id,
                bookingId: b._id,
                playerName: b.playerName || b.playerId,
                playerEmail: b.playerEmail || "",
                date: b.date,
                startTime: b.startTime,
                endTime: b.endTime,
                court: b.court,
                status: b.status,
                totalPrice: b.totalPrice,
                groundId: b.groundId,
                groundName: b.groundName,
                slotCount: 1,
              });
            } else {
              // New format with multiple slots - create one entry per slot
              b.slots.forEach((slot, index) => {
                transformedBookings.push({
                  id: `${b._id}-${index}`,
                  bookingId: b._id,
                  playerName: b.playerName || b.playerId,
                  playerEmail: b.playerEmail || "",
                  date: b.date,
                  startTime: slot.startTime,
                  endTime: slot.endTime,
                  court: slot.court,
                  status: b.status,
                  totalPrice: b.totalPrice / b.slots.length, // Split price per slot
                  groundId: b.groundId,
                  groundName: b.groundName,
                  slotCount: b.slots.length,
                  isGrouped: true,
                });
              });
            }
          });
          setBookings(transformedBookings)
        }
      } catch (e) {
        console.error("Failed to load owner bookings", e)
      }
    }
    fetchOwnerBookings()
  }, [user?.uid])

  useEffect(() => {
    if (user && user.role !== "owner") {
      router.push("/player-dashboard")
    }
  }, [user, router])

  useEffect(() => {
    if (!user?.uid) return
    const loadUnread = async () => {
      try {
        const res = await fetch(`/api/conversations?ownerId=${encodeURIComponent(user.uid)}`)
        if (res.ok) {
          const data = await res.json()
          const count = (Array.isArray(data) ? data : []).reduce(
            (sum, c) => sum + (c.ownerUnreadCount || 0),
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

  if (!user || user.role !== "owner") {
    return null
  }

  const handleAddGround = async (groundData) => {
    try {
      if (editingGround) {
        // Update existing ground
        const response = await fetch("/api/grounds", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: editingGround.id,
            ownerId: user.uid,
            name: groundData.name,
            description: groundData.description,
            address: groundData.address,
            latitude: groundData.latitude,
            longitude: groundData.longitude,
            pricePerHour: groundData.price,
            numberOfCourts: groundData.courts,
            sportType: groundData.sportType,
            images: groundData.images || [],
            businessRegistrationCertificate: groundData.businessRegistrationCertificate,
            utilityBillCopy: groundData.utilityBillCopy,
          }),
        })

        if (response.ok) {
          const result = await response.json()
          const updatedGround = {
            id: result.ground._id,
            name: result.ground.name,
            description: result.ground.description,
            address: result.ground.address,
            latitude: result.ground.latitude,
            longitude: result.ground.longitude,
            price: result.ground.pricePerHour,
            sportType: result.ground.sportType,
            courts: result.ground.numberOfCourts,
            images: result.ground.images,
            businessRegistrationCertificate: result.ground.businessRegistrationCertificate || "",
            utilityBillCopy: result.ground.utilityBillCopy || "",
            rating: result.ground.rating || 0,
            isActive: result.ground.isActive,
          }

          setGrounds(
            grounds.map((g) =>
              g.id === editingGround.id ? { ...g, ...updatedGround } : g
            )
          )
          setEditingGround(null)
        } else {
          console.error("Failed to update ground")
          showError("Failed to update ground. Please try again.")
        }
      } else {
        // Add new ground
        const response = await fetch("/api/grounds", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ownerId: user.uid,
            name: groundData.name,
            description: groundData.description,
            address: groundData.address,
            latitude: groundData.latitude,
            longitude: groundData.longitude,
            pricePerHour: groundData.price,
            numberOfCourts: groundData.courts,
            sportType: groundData.sportType,
            images: groundData.images || [],
            businessRegistrationCertificate: groundData.businessRegistrationCertificate,
            utilityBillCopy: groundData.utilityBillCopy,
          }),
        })

        if (response.ok) {
          const result = await response.json()
          const newGround = {
            id: result.ground._id,
            name: result.ground.name,
            description: result.ground.description,
            address: result.ground.address,
            latitude: result.ground.latitude,
            longitude: result.ground.longitude,
            price: result.ground.pricePerHour,
            sportType: result.ground.sportType,
            courts: result.ground.numberOfCourts,
            images: result.ground.images,
            businessRegistrationCertificate: result.ground.businessRegistrationCertificate || "",
            utilityBillCopy: result.ground.utilityBillCopy || "",
            rating: result.ground.rating || 0,
            isActive: result.ground.isActive,
          }
          setGrounds([...grounds, newGround])
        } else {
          console.error("Failed to add ground")
          showError("Failed to add ground. Please try again.")
        }
      }
      setShowAddForm(false)
    } catch (error) {
      console.error("Error saving ground:", error)
      showError("An error occurred while saving the ground. Please try again.")
    }
  }

  const handleEditGround = (ground) => {
    setEditingGround(ground)
    setShowAddForm(true)
    requestAnimationFrame(() => {
      setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      }, 0)
    })
  }

  const handleDeleteGround = async (groundId) => {
    if (!groundId) {
      showError("Error: Ground ID is missing. Please try again.")
      return
    }
    setDeleteDialog({ open: true, groundId })
  }

  const confirmDeleteGround = async () => {
    const groundId = deleteDialog.groundId
    if (!groundId) return
    try {
      const response = await fetch(`/api/grounds?id=${groundId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        const groundsRes = await fetch(
          `/api/grounds?ownerId=${user.uid}`,
          adminFetchOptions
        )
        if (groundsRes.ok) {
          const groundsData = await groundsRes.json()
          setGrounds(
            groundsData.map((ground) => ({
              id: String(ground._id),
              name: ground.name,
              description: ground.description,
              address: ground.address,
              latitude: ground.latitude,
              longitude: ground.longitude,
              price: ground.pricePerHour,
              sportType: ground.sportType,
              courts: ground.numberOfCourts,
              images: ground.images,
              businessRegistrationCertificate:
                ground.businessRegistrationCertificate || "",
              utilityBillCopy: ground.utilityBillCopy || "",
              rating: ground.rating || 0,
              isActive: ground.isActive,
            }))
          )
        } else {
          setGrounds(grounds.filter((g) => g.id !== groundId))
        }
        showSuccess("Ground deleted")
      } else {
        const raw = await response.text().catch(() => "")
        let msg = "Failed to delete ground. Please try again."
        try {
          const j = JSON.parse(raw)
          if (j.message) msg = j.message
        } catch {
          if (raw) msg = raw
        }
        console.error("Failed to delete ground:", response.status, raw)
        showError(msg)
      }
    } catch (error) {
      console.error("Error deleting ground:", error)
      showError("An error occurred while deleting the ground. Please try again.")
    } finally {
      setDeleteDialog({ open: false, groundId: null })
    }
  }

  const handleViewBookings = (groundId) => {
    setSelectedGroundForBookings(groundId)
  }

  const handleViewReviews = (groundId) => {
    setSelectedGroundForReviews(groundId)
  }

  const handleBlockTime = (groundId) => {
    const ground = grounds.find((g) => g.id === groundId)
    if (ground) {
      setSelectedGroundForBlocking({ id: groundId, name: ground.name })
    }
  }

  const handleTimeBlock = (blockData) => {
    const slotCount = blockData.slots?.length || 0
    showSuccess(
      `${slotCount} time slot${slotCount > 1 ? "s" : ""} blocked successfully for ${blockData.date}.`
    )
  }

  const handleCancelForm = () => {
    setShowAddForm(false)
    setEditingGround(null)
  }

  const handleMessagePlayer = (booking) => {
    setMessengerBookingId(booking.bookingId || booking.id)
    setMessengerOpen(true)
  }

  const selectedGround = selectedGroundForBookings
    ? grounds.find((g) => g.id === selectedGroundForBookings)
    : null

  const groundBookings = selectedGroundForBookings
    ? bookings.filter((b) => b.groundId === selectedGroundForBookings)
    : []

  const validBookingsForStats = bookings.filter(
    (booking) => booking.status !== "cancelled" && booking.status !== "canceled"
  )

  const totalValidBookings =
    new Set(
      validBookingsForStats
        .map((booking) => booking.bookingId || booking.id)
        .filter(Boolean)
    ).size || validBookingsForStats.filter((booking) => !booking.isGrouped).length

  const totalValidRevenue = validBookingsForStats
    .filter((booking, idx, arr) => {
      // For grouped bookings, only count once per unique bookingId.
      if (booking.isGrouped) {
        const firstIdx = arr.findIndex((x) => x.bookingId === booking.bookingId)
        return idx === firstIdx
      }
      return true
    })
    .reduce(
      (sum, booking) =>
        sum + (booking.slotCount ? booking.totalPrice * booking.slotCount : booking.totalPrice),
      0
    )

  return (
    <div className="min-h-screen flex flex-col">
      <ConfirmDialog
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((s) => ({ ...s, open }))}
        title="Delete ground?"
        description="This action cannot be undone."
        confirmText="Delete"
        onConfirm={confirmDeleteGround}
      />
      <Header user={user} onLogout={logout} />
      <main className="flex-1 bg-muted-gray pt-24 pb-8 sm:pt-[6.25rem] sm:pb-8">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-3xl font-bold text-navy mb-2">{formatDashboardDisplayName(user.name)}</h1>
                <p className="text-gray-600">Manage your sports facilities, bookings and earnings</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <Button
                  onClick={handleOpenStripeDashboard}
                  className="w-full sm:w-auto bg-white border-2 border-orange text-orange font-semibold shadow-sm transition-all duration-200 hover:bg-orange hover:text-white hover:border-orange hover:shadow-md"
                  disabled={stripeLoading}
                  title={!stripeStatus?.hasAccount ? "Stripe account not created yet" : "Open your Stripe Express dashboard"}
                >
                  {stripeLoading ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin" />
                      Processing...
                    </span>
                  ) : (
                    "Stripe Dashboard"
                  )}
                </Button>
                <Button
                  onClick={handleToggleDynamicPricing}
                  variant="outline"
                  className={dynamicPricingEnabled 
                    ? "w-full sm:w-auto bg-green-50 border-green-500 text-green-700 hover:bg-green-100" 
                    : "w-full sm:w-auto bg-transparent border-gray-300 text-gray-700 hover:bg-gray-100"}
                >
                  {dynamicPricingEnabled ? "Dynamic Pricing: ON" : "Dynamic Pricing: OFF"}
                </Button>
                <Button
                  onClick={() => setShowEditProfile(true)}
                  variant="outline"
                  className="w-full sm:w-auto bg-transparent border-navy text-navy transition-colors hover:bg-orange hover:text-white hover:border-orange"
                >
                  Edit Profile
                </Button>
              </div>
            </div>
          </div>

          {/* Stripe onboarding banner */}
          {stripeStatus?.hasAccount && (!stripeStatus?.charges_enabled || !stripeStatus?.payouts_enabled) && (
            <Card className="mb-6 border-orange">
              <CardContent className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <div className="font-semibold text-navy">Stripe setup required</div>
                  <div className="text-sm text-gray-600">
                    Your Stripe account is restricted until you complete onboarding. This is required by Stripe to enable
                    payments and transfers.
                  </div>
                </div>
                <Button
                  onClick={handleStripeOnboarding}
                  className="bg-orange hover:bg-orange/90 text-white"
                  disabled={stripeLoading}
                >
                  Complete Stripe Setup
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Dashboard stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-orange mb-2">{grounds.length}</div>
                <div className="text-sm text-gray-600">Total Grounds</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-purple mb-2">
                  {grounds.reduce((sum, g) => sum + g.courts, 0)}
                </div>
                <div className="text-sm text-gray-600">Total Courts</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-blue mb-2">
                  {totalValidBookings}
                </div>
                <div className="text-sm text-gray-600">Total Bookings</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-accent-green mb-2">
                  {formatPKR(totalValidRevenue)}
                </div>
                <div className="text-sm text-gray-600">Total Revenue</div>
              </CardContent>
            </Card>
          </div>

          {/* Add new ground */}
          <div className="mb-8">
            <Button onClick={() => setShowAddForm(true)} className="bg-orange hover:bg-orange/90 text-white" size="lg">
              + Add New Ground
            </Button>
          </div>

          {showAddForm && (
            <div ref={formRef} className="mb-8">
              <AddGroundForm
                key={editingGround?.id ?? "new"}
                onAddGround={handleAddGround}
                onCancel={handleCancelForm}
                initialData={editingGround}
              />
            </div>
          )}

          {/* My Grounds Section */}
          <div>
            <h2 className="text-2xl font-bold text-navy mb-6">My Grounds</h2>
            {grounds.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <div className="text-gray-500 mb-4">
                    <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1}
                        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-4m-5 0H3m2 0h4M9 7h6m-6 4h6m-6 4h6"
                      />
                    </svg>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">No grounds added yet</h3>
                  <p className="text-gray-500 mb-4">Start by adding your first sports facility</p>
                  <Button onClick={() => setShowAddForm(true)} className="bg-orange hover:bg-orange/90 text-white">
                    Add Your First Ground
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {grounds.map((ground) => (
                  <GroundCard
                    key={ground.id}
                    ground={ground}
                    onEdit={handleEditGround}
                    onDelete={handleDeleteGround}
                    onViewBookings={handleViewBookings}
                    onBlockTime={handleBlockTime}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />

      {selectedGroundForBookings && selectedGround && (
        <BookingsModal
          groundId={selectedGroundForBookings}
          groundName={selectedGround.name}
          bookings={groundBookings}
          onClose={() => setSelectedGroundForBookings(null)}
          onMessagePlayer={handleMessagePlayer}
        />
      )}

      {selectedGroundForReviews && (
        <ReviewsModal
          groundId={selectedGroundForReviews}
          groundName={grounds.find((g) => g.id === selectedGroundForReviews)?.name || "Ground"}
          onClose={() => setSelectedGroundForReviews(null)}
        />
      )}

      {selectedGroundForBlocking && (
  <BlockTimeInterface
    groundId={selectedGroundForBlocking.id}
    groundName={selectedGroundForBlocking.name}
    ownerId={user.uid}
    courts={Array.from(
      { length: grounds.find((g) => g.id === selectedGroundForBlocking.id)?.courts || 0 },
      (_, i) => ({ id: i + 1, name: `Court ${i + 1}` })
    )}
    onBlockSlots={handleTimeBlock}
    onClose={() => setSelectedGroundForBlocking(null)}
  />
)}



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
          userRole="owner"
          activeBookingId={messengerBookingId}
        />
      )}
    </div>
  )
}
