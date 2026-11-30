"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { WeeklyBookingsChart } from "@/components/owner/weekly-bookings-chart"
import { OwnerBookingCard } from "@/components/dashboard/owner-booking-card"
import { getLocalDateString } from "@/lib/booking-datetime"
import { cn } from "@/lib/utils"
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
import { fetchBrowsePrices } from "@/lib/pricing-client"
import { formatPKR } from "@/lib/currency"
import { adminFetchOptions } from "@/lib/api-no-store"
import { authFetch } from "@/lib/api-client"
import {
  Building2,
  CalendarDays,
  CalendarX,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LayoutGrid,
  MessageCircle,
  Plus,
  Settings,
  Wallet,
  Zap,
} from "lucide-react"

const SECTIONS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "grounds", label: "Grounds", icon: Building2 },
  { id: "bookings", label: "Bookings", icon: CalendarDays },
  { id: "settings", label: "Settings", icon: Settings },
]

const UPCOMING_PAGE = 8

export default function OwnerDashboard() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const sectionParam = searchParams.get("section")
  const [section, setSection] = useState(
    SECTIONS.some((x) => x.id === sectionParam) ? sectionParam : "overview"
  )
  const [groundsLoading, setGroundsLoading] = useState(true)
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [upcomingVisible, setUpcomingVisible] = useState(UPCOMING_PAGE)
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

  // Keep the visible section in sync with ?section= (mobile tab bar links here)
  useEffect(() => {
    if (SECTIONS.some((x) => x.id === sectionParam)) setSection(sectionParam)
  }, [sectionParam])

  const goToSection = (id) => {
    setSection(id)
    router.replace(id === "overview" ? "/owner-dashboard" : `/owner-dashboard?section=${id}`, { scroll: false })
  }

  // Fetch Stripe Connect status for owner
  useEffect(() => {
    const fetchStripeStatus = async () => {
      if (!user?.uid) return
      try {
        const res = await authFetch(`/api/stripe/connect/status?uid=${user.uid}`)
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
        const res = await authFetch(`/api/users/${user.uid}`)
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
      const res = await authFetch("/api/stripe/connect/onboarding-link", {
        method: "POST",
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
      const res = await authFetch("/api/stripe/connect/login-link", {
        method: "POST",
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
      const res = await authFetch("/api/owners/dynamic-pricing", {
        method: "POST",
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
          authFetch(`/api/grounds?ownerId=${user.uid}`, adminFetchOptions),
          authFetch(`/api/users/${user.uid}`),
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

        // One request prices every ground (was one request per ground).
        const prices = await fetchBrowsePrices(baseTransformed.map((g) => g.id))
        const withPricing = await Promise.all(
          baseTransformed.map(async (g) => {
            try {
              const pricing = prices[g.id]
              if (!pricing) return g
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
      } finally {
        setGroundsLoading(false)
      }
    }

    fetchGrounds()
  }, [user?.uid])

  // Fetch bookings for owner
  useEffect(() => {
    const fetchOwnerBookings = async () => {
      if (!user?.uid) return
      try {
        const res = await authFetch(`/api/bookings?ownerId=${user.uid}`)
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
      } finally {
        setBookingsLoading(false)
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
        const res = await authFetch(`/api/conversations?ownerId=${encodeURIComponent(user.uid)}`)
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
        const response = await authFetch("/api/grounds", {
          method: "PUT",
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
          if (result.needsReReview) {
            showWarning(result.message)
          }
        } else {
          console.error("Failed to update ground")
          showError("Failed to update ground. Please try again.")
        }
      } else {
        // Add new ground
        const response = await authFetch("/api/grounds", {
          method: "POST",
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

  const openAddGround = () => {
    setEditingGround(null)
    setShowAddForm(true)
    if (section !== "grounds") goToSection("grounds")
    requestAnimationFrame(() => {
      setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      }, 50)
    })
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
      const response = await authFetch(`/api/grounds?id=${groundId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        const groundsRes = await authFetch(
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

  const todayStr = getLocalDateString()
  const upcomingBookings = bookings
    .filter((b) => b.status !== "cancelled" && b.status !== "canceled" && String(b.date || "") >= todayStr)
    .sort((a, b) => {
      const byDate = String(a.date || "").localeCompare(String(b.date || ""))
      if (byDate !== 0) return byDate
      return String(a.startTime || "").localeCompare(String(b.startTime || ""))
    })
  const needsStripeSetup =
    stripeStatus?.hasAccount && (!stripeStatus?.charges_enabled || !stripeStatus?.payouts_enabled)

  const statCards = [
    { label: "Grounds", value: grounds.length, icon: Building2, loading: groundsLoading },
    { label: "Courts", value: grounds.reduce((sum, g) => sum + (Number(g.courts) || 0), 0), icon: LayoutGrid, loading: groundsLoading },
    { label: "Bookings", value: totalValidBookings, icon: CalendarDays, loading: bookingsLoading },
    { label: "Revenue", value: formatPKR(totalValidRevenue), icon: Wallet, loading: bookingsLoading },
  ]

  const currentSection = SECTIONS.find((x) => x.id === section) || SECTIONS[0]

  const stripeBanner = needsStripeSetup && (
    <div className="flex flex-col gap-4 rounded-3xl bg-accent p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <CreditCard className="mt-0.5 size-5 shrink-0 text-orange" aria-hidden />
        <div>
          <p className="font-semibold text-foreground">Stripe setup required</p>
          <p className="text-sm text-muted-foreground">
            Your Stripe account is restricted until you complete onboarding. This is required by Stripe to enable
            payments and transfers.
          </p>
        </div>
      </div>
      <Button onClick={handleStripeOnboarding} disabled={stripeLoading} className="shrink-0">
        {stripeLoading ? "Opening…" : "Complete Stripe setup"}
      </Button>
    </div>
  )

  const dynamicPricingRow = (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <label htmlFor="dynamic-pricing" className="font-medium text-foreground">
          Dynamic pricing
        </label>
        <p className="text-sm text-muted-foreground">Adjust same-day prices for weather and peak hours.</p>
      </div>
      <Switch
        id="dynamic-pricing"
        checked={dynamicPricingEnabled}
        onCheckedChange={handleToggleDynamicPricing}
        className="h-7 w-12 [&>span]:size-6"
      />
    </div>
  )

  return (
    <div className="flex min-h-screen flex-col">
      <ConfirmDialog
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((s) => ({ ...s, open }))}
        title="Delete ground?"
        description="This action cannot be undone."
        confirmText="Delete"
        onConfirm={confirmDeleteGround}
      />
      <Header user={user} onLogout={logout} />
      <main id="main" className="flex-1 bg-surface pb-16 pt-8 sm:pt-12">
        <div className="container lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
          {/* Sidebar (desktop) */}
          <aside className="hidden lg:block" aria-label="Dashboard sections">
            <nav className="sticky top-24 space-y-1">
              <p className="mb-4 truncate px-3 text-sm font-medium text-muted-foreground">
                {formatDashboardDisplayName(user.name)}
              </p>
              {SECTIONS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => goToSection(id)}
                  aria-current={section === id ? "page" : undefined}
                  className={cn(
                    "flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-semibold transition-colors",
                    section === id ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
                  )}
                >
                  <Icon className={cn("size-5", section === id && "text-orange")} aria-hidden />
                  {label}
                </button>
              ))}
              <a
                href="/messages"
                className="flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-card/60 hover:text-foreground"
              >
                <MessageCircle className="size-5" aria-hidden />
                Messages
                {chatUnread > 0 && (
                  <span className="ml-auto min-w-5 rounded-full bg-orange px-1.5 text-center text-[11px] font-bold leading-5 text-navy">
                    {chatUnread}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </a>
            </nav>
          </aside>

          <div className="min-w-0">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-muted-foreground lg:hidden">
                  {formatDashboardDisplayName(user.name)}
                </p>
                <h1 className="mt-1 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                  {currentSection.label}
                </h1>
              </div>
              {section !== "settings" && (
                <Button onClick={openAddGround} className="self-start sm:self-auto">
                  <Plus className="size-4" aria-hidden />
                  Add ground
                </Button>
              )}
            </div>

            {/* Section switcher (phones & tablets) */}
            <div
              role="tablist"
              aria-label="Dashboard sections"
              className="no-scrollbar relative -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 lg:hidden"
            >
              {SECTIONS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={section === id}
                  onClick={() => goToSection(id)}
                  className={cn(
                    "h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors",
                    section === id ? "bg-navy text-white dark:bg-white dark:text-navy" : "bg-card text-foreground shadow-soft"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-8 space-y-8">
              {/* OVERVIEW */}
              {section === "overview" && (
                <>
                  {stripeBanner}
                  <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
                    {statCards.map(({ label, value, icon: Icon, loading }) => (
                      <li key={label} className="min-w-0 rounded-3xl bg-card p-5 shadow-soft">
                        <Icon className="size-5 text-orange" aria-hidden />
                        {loading ? (
                          <Skeleton className="mt-4 h-8 w-20" />
                        ) : (
                          <p className="mt-4 truncate text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                            {value}
                          </p>
                        )}
                        <p className="mt-0.5 text-sm text-muted-foreground">Total {label.toLowerCase()}</p>
                      </li>
                    ))}
                  </ul>

                  <WeeklyBookingsChart bookings={bookings} isLoading={bookingsLoading} />

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="overflow-hidden rounded-3xl bg-card shadow-soft">{dynamicPricingRow}</div>
                    <button
                      type="button"
                      onClick={handleOpenStripeDashboard}
                      disabled={stripeLoading}
                      title={!stripeStatus?.hasAccount ? "Stripe account not created yet" : "Open your Stripe Express dashboard"}
                      className="flex items-center justify-between gap-4 rounded-3xl bg-card px-5 py-4 text-left shadow-soft transition-shadow hover:shadow-lift disabled:opacity-60"
                    >
                      <span>
                        <span className="block font-medium text-foreground">
                          {stripeLoading ? "Opening Stripe…" : "Stripe dashboard"}
                        </span>
                        <span className="block text-sm text-muted-foreground">Payouts, balances and transfers.</span>
                      </span>
                      <ExternalLink className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  </div>
                </>
              )}

              {/* GROUNDS */}
              {section === "grounds" && (
                <>
                  {showAddForm && (
                    <div ref={formRef} className="scroll-mt-24">
                      <AddGroundForm
                        key={editingGround?.id ?? "new"}
                        onAddGround={handleAddGround}
                        onCancel={handleCancelForm}
                        initialData={editingGround}
                      />
                    </div>
                  )}

                  {groundsLoading ? (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
                      {Array.from({ length: 3 }, (_, i) => (
                        <div key={i} className="rounded-3xl bg-card p-2.5 shadow-soft">
                          <Skeleton className="aspect-[4/3] rounded-2xl" />
                          <div className="space-y-2 p-2 pt-4">
                            <Skeleton className="h-5 w-2/3" />
                            <Skeleton className="h-4 w-1/2" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : grounds.length === 0 ? (
                    <EmptyState
                      icon={Building2}
                      title="List your first ground"
                      description="Add your facility with photos, courts and pricing — players can book it as soon as it's approved."
                      action={
                        <Button onClick={openAddGround}>
                          <Plus className="size-4" aria-hidden />
                          Add your first ground
                        </Button>
                      }
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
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
                </>
              )}

              {/* BOOKINGS */}
              {section === "bookings" && (
                <section aria-labelledby="upcoming-heading">
                  <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 id="upcoming-heading" className="text-2xl font-bold tracking-tight text-foreground">
                        Upcoming
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Every booked slot across your grounds. Open a ground for blocked slots and feedback.
                      </p>
                    </div>
                  </div>
                  {bookingsLoading ? (
                    <div className="space-y-4" aria-busy="true">
                      <Skeleton className="h-40 rounded-3xl bg-card" />
                      <Skeleton className="h-40 rounded-3xl bg-card" />
                    </div>
                  ) : upcomingBookings.length === 0 ? (
                    <EmptyState
                      icon={CalendarX}
                      title="No upcoming bookings"
                      description="New bookings will appear here the moment players pay."
                    />
                  ) : (
                    <div className="space-y-4">
                      {upcomingBookings.slice(0, upcomingVisible).map((booking) => (
                        <OwnerBookingCard
                          key={booking.id}
                          booking={booking}
                          onMessagePlayer={handleMessagePlayer}
                        />
                      ))}
                      {upcomingBookings.length > upcomingVisible && (
                        <Button variant="secondary" onClick={() => setUpcomingVisible((n) => n + UPCOMING_PAGE)}>
                          Show more ({upcomingBookings.length - upcomingVisible} left)
                        </Button>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* SETTINGS */}
              {section === "settings" && (
                <>
                  {stripeBanner}
                  <section>
                    <h2 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">Pricing</h2>
                    <div className="overflow-hidden rounded-3xl bg-card shadow-soft">{dynamicPricingRow}</div>
                  </section>
                  <section>
                    <h2 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">Payouts</h2>
                    <div className="divide-y divide-border overflow-hidden rounded-3xl bg-card shadow-soft">
                      <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-medium text-foreground">Stripe Express</p>
                          <p className="text-sm text-muted-foreground">
                            {!stripeStatus?.hasAccount
                              ? "Stripe account not created yet."
                              : needsStripeSetup
                              ? "Onboarding incomplete — payouts are restricted."
                              : "Connected. You receive 90% of each booking."}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {needsStripeSetup && (
                            <Button size="sm" onClick={handleStripeOnboarding} disabled={stripeLoading}>
                              Complete setup
                            </Button>
                          )}
                          <Button size="sm" variant="secondary" onClick={handleOpenStripeDashboard} disabled={stripeLoading}>
                            <Zap className="size-4" aria-hidden />
                            {stripeLoading ? "Processing…" : "Stripe dashboard"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </section>
                  <section>
                    <h2 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">Account</h2>
                    <div className="flex items-center justify-between gap-4 rounded-3xl bg-card px-5 py-4 shadow-soft">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{user.name}</p>
                        <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => setShowEditProfile(true)}>
                        Edit profile
                      </Button>
                    </div>
                  </section>
                </>
              )}
            </div>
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
          userRole="owner"
          activeBookingId={messengerBookingId}
        />
      )}
    </div>
  )
}
