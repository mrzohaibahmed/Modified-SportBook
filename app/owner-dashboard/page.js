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
import { PageTitle } from "@/components/layout/page-title"
import Link from "next/link"
import { addDaysToYMD, formatYMDForDisplay, getLocalDateString } from "@/lib/booking-datetime"
import { cn } from "@/lib/utils"
import { AddGroundForm } from "@/components/owner/add-ground-form"
import { GroundCard } from "@/components/owner/ground-card"
import { BlockTimeInterface } from "@/components/owner/block-time-interface"
import { BookingsModal } from "@/components/owner/bookings-modal"
import { ReviewsModal } from "@/components/owner/reviews-modal"
import { EditProfileModal } from "@/components/profile/edit-profile-modal"
import { MessengerLauncher, MessengerWindow } from "@/components/chat/messenger-window"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { showError, showSuccess, showWarning } from "@/lib/toast"
import { fetchBrowsePrices } from "@/lib/pricing-client"
import { formatPrice } from "@/lib/price-format"
import { formatSlotRange } from "@/components/booking/time-slot-selector"
import { canChatForBookingStatus } from "@/lib/chat-utils"
import { adminFetchOptions } from "@/lib/api-no-store"
import { authFetch } from "@/lib/api-client"
import {
  Building2,
  CalendarDays,
  CalendarX,
  ChevronRight,
  ExternalLink,
  LayoutDashboard,
  MessageCircle,
  Plus,
  Settings,
} from "lucide-react"

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "bookings", label: "Bookings" },
  { id: "settings", label: "Settings" },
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
  const scrollToGrounds = () =>
    requestAnimationFrame(() =>
      setTimeout(() => document.getElementById("my-grounds")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60)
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
    else if (sectionParam === "grounds") {
      setSection("overview")
      scrollToGrounds()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionParam])

  const goToSection = (id) => {
    if (id === "grounds") {
      setSection("overview")
      router.replace("/owner-dashboard", { scroll: false })
      scrollToGrounds()
      return
    }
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

        // Show the grounds straight away; dynamic prices are merged in when
        // they arrive (they can depend on a slow weather lookup).
        setGrounds(baseTransformed)
        setGroundsLoading(false)
        if (!dynamicPricingOn) return

        // One request prices every ground (was one request per ground).
        const prices = await fetchBrowsePrices(baseTransformed.map((g) => g.id))
        setGrounds((prev) =>
          prev.map((g) => {
            const pricing = prices[g.id]
            if (!g.isDynamic && pricing?.isDynamic) {
              return { ...g, dynamicPrice: pricing.pricePerHour, basePrice: pricing.basePrice, isDynamic: true }
            }
            return g
          })
        )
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
    if (section !== "overview") goToSection("overview")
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
  const liveBookings = bookings.filter((b) => b.status !== "cancelled" && b.status !== "canceled")
  const upcomingBookings = liveBookings
    .filter((b) => String(b.date || "") >= todayStr)
    .sort((a, b) => {
      const byDate = String(a.date || "").localeCompare(String(b.date || ""))
      if (byDate !== 0) return byDate
      return String(a.startTime || "").localeCompare(String(b.startTime || ""))
    })
  const todaysBookings = upcomingBookings.filter((b) => b.date === todayStr)
  const bookingsByDay = upcomingBookings.slice(0, upcomingVisible).reduce((acc, b) => {
    ;(acc[b.date] ||= []).push(b)
    return acc
  }, {})
  // No account at all (or one that doesn't exist in this Stripe mode) also
  // needs setup: until then players can't pay for this owner's grounds.
  const noStripeAccount = !!stripeStatus && !stripeStatus.hasAccount
  const needsStripeSetup =
    !!stripeStatus &&
    (!stripeStatus.hasAccount ||
      stripeStatus.paymentsReady === false ||
      !stripeStatus.charges_enabled ||
      !stripeStatus.payouts_enabled)

  const statCards = [
    { label: "Total grounds", value: String(grounds.length), loading: groundsLoading },
    { label: "Total courts", value: String(grounds.reduce((sum, g) => sum + (Number(g.courts) || 0), 0)), loading: groundsLoading },
    { label: "Total bookings", value: String(totalValidBookings), loading: bookingsLoading, note: `${todaysBookings.length} today` },
    { label: "Total revenue", value: formatPrice(totalValidRevenue), loading: bookingsLoading },
  ]

  const rowCls = "flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left text-[15px]"

  const stripeBanner = needsStripeSetup && (
    <div className="flex items-center gap-3 rounded-[18px] bg-orange/12 px-4 py-3.5 text-sm">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-foreground">
          {noStripeAccount ? "Set up payouts to accept bookings" : "Stripe setup required"}
        </p>
        <p className="text-muted-foreground">
          Players can&apos;t book your grounds online until payouts are connected. You receive 90% of each booking.
        </p>
      </div>
      <Button size="sm" className="ml-auto shrink-0 rounded-full" onClick={handleStripeOnboarding} disabled={stripeLoading}>
        {stripeLoading ? "Opening…" : "Set up"}
      </Button>
    </div>
  )

  const dynamicPricingRow = (
    <div className={rowCls}>
      <label htmlFor="dynamic-pricing" className="min-w-0 cursor-pointer">
        <span className="block text-foreground">Same-day dynamic pricing</span>
        <span className="block text-[13px] text-muted-foreground">Higher prices for peak hours and good weather</span>
      </label>
      <Switch
        id="dynamic-pricing"
        checked={dynamicPricingEnabled}
        onCheckedChange={handleToggleDynamicPricing}
        className="h-[31px] w-[51px] shrink-0 data-[state=checked]:bg-orange [&>span]:size-[27px] [&>span]:data-[state=checked]:translate-x-[20px]"
      />
    </div>
  )

  const sideItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "grounds", label: "My grounds", icon: Building2 },
    { id: "bookings", label: "Bookings", icon: CalendarDays },
    { id: "messages", label: "Player messages", icon: MessageCircle, href: "/messages" },
    { id: "settings", label: "Payouts & settings", icon: Settings },
  ]

  const chips = [
    { id: "overview", label: "Overview" },
    { id: "bookings", label: "Bookings" },
    { id: "settings", label: "Settings" },
  ]

  const dayHeading = (ymd) => {
    if (ymd === todayStr) return "Today"
    if (ymd === addDaysToYMD(todayStr, 1)) return "Tomorrow"
    return formatYMDForDisplay(ymd, { weekday: "long", day: "numeric", month: "long" })
  }

  const bookingRow = (b) => (
    <li key={b.id} className={rowCls}>
      <span className="min-w-0">
        <span className="block truncate text-foreground">
          {b.startTime ? formatSlotRange(b.startTime, b.endTime) : "—"} · Court {b.court}
        </span>
        <span className="block truncate text-[13px] text-muted-foreground">
          {b.playerName || "Player"}
          {b.groundName ? ` · ${b.groundName}` : ""}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span className="text-muted-foreground">{formatPrice(b.totalPrice)}</span>
        {canChatForBookingStatus(b.status) && (
          <button
            type="button"
            onClick={() => handleMessagePlayer(b)}
            className="inline-flex size-9 items-center justify-center rounded-full bg-secondary text-foreground hover:bg-secondary/70"
            aria-label={`Message ${b.playerName || "player"}`}
          >
            <MessageCircle className="size-4" aria-hidden />
          </button>
        )}
      </span>
    </li>
  )

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ConfirmDialog
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((s) => ({ ...s, open }))}
        title="Delete ground?"
        description="This action cannot be undone."
        confirmText="Delete"
        onConfirm={confirmDeleteGround}
      />
      <Header user={user} onLogout={logout} />
      <main id="main" className="flex-1 pb-10 pt-10 md:pb-16 md:pt-9">
        <div className="app-container lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-9">
          {/* Sidebar (desktop) */}
          <aside className="hidden lg:block" aria-label="Dashboard sections">
            <nav className="sticky top-[100px] grid gap-0.5">
              {sideItems.map(({ id, label, icon: Icon, href }) => {
                const active = id === section && !href && !(id === "grounds")
                const cls = cn(
                  "flex h-11 w-full items-center gap-3 rounded-[10px] px-3.5 text-left text-[15px] font-medium transition-colors",
                  active ? "bg-navy text-white dark:bg-white dark:text-navy" : "text-muted-foreground hover:bg-card hover:text-foreground"
                )
                const inner = (
                  <>
                    <Icon className="size-[18px]" aria-hidden />
                    <span className="flex-1">{label}</span>
                    {id === "messages" && chatUnread > 0 && (
                      <span className="size-2.5 rounded-full bg-orange">
                        <span className="sr-only">{chatUnread} unread</span>
                      </span>
                    )}
                  </>
                )
                return href ? (
                  <Link key={id} href={href} className={cls}>
                    {inner}
                  </Link>
                ) : (
                  <button key={id} type="button" onClick={() => goToSection(id)} aria-current={active ? "page" : undefined} className={cls}>
                    {inner}
                  </button>
                )
              })}
            </nav>
          </aside>

          <div className="min-w-0">
            <PageTitle
              title={section === "bookings" ? "Bookings" : section === "settings" ? "Settings" : "Dashboard"}
              subtitle="Your facilities, bookings and earnings"
              desktopSubtitle="Manage your sports facilities, bookings and earnings"
              action={
                <Button onClick={openAddGround} className="hidden lg:inline-flex">
                  <Plus className="size-[18px]" aria-hidden />
                  Add ground
                </Button>
              }
            />

            {/* Section switcher (phones & tablets) */}
            <div role="tablist" aria-label="Dashboard sections" className="mt-4 flex rounded-[10px] bg-control p-0.5 lg:hidden">
              {chips.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={section === id}
                  onClick={() => goToSection(id)}
                  className={cn(
                    "min-h-[34px] flex-1 rounded-lg text-sm font-semibold",
                    section === id ? "bg-card text-foreground shadow-[0_2px_6px_rgba(0,0,0,0.1)]" : "text-foreground/80"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-5 lg:mt-7">
              {section === "overview" && (
                <>
                  {stripeBanner}

                  <ul className="grid grid-cols-2 gap-2.5 xl:grid-cols-4 xl:gap-4">
                    {statCards.map((s) => (
                      <li key={s.label} className="min-w-0 rounded-[20px] bg-card px-4 py-3.5 shadow-soft">
                        <p className="text-[13px] text-muted-foreground">{s.label}</p>
                        {s.loading ? (
                          <Skeleton className="my-1 h-7 w-16" />
                        ) : (
                          <p className="truncate text-[clamp(18px,5.5vw,22px)] font-bold tracking-[-0.02em] text-foreground">
                            {s.value}
                          </p>
                        )}
                        {s.note && <p className="text-xs font-semibold text-slot-open-fg">{s.note}</p>}
                      </li>
                    ))}
                  </ul>

                  <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
                    <WeeklyBookingsChart bookings={bookings} isLoading={bookingsLoading} />
                    <div className="grid content-start gap-4">
                      <ul className="divide-y divide-border overflow-hidden rounded-[18px] bg-card shadow-soft">
                        <li className={rowCls}>
                          <span className="font-bold text-foreground">Today</span>
                          <span className="text-muted-foreground">
                            {todaysBookings.length} {todaysBookings.length === 1 ? "booking" : "bookings"}
                          </span>
                        </li>
                        {todaysBookings.slice(0, 4).map(bookingRow)}
                        {todaysBookings.length > 4 && (
                          <li>
                            <button type="button" onClick={() => goToSection("bookings")} className={cn(rowCls, "text-muted-foreground")}>
                              <span>See all bookings</span>
                              <ChevronRight className="size-4" aria-hidden />
                            </button>
                          </li>
                        )}
                      </ul>
                      <div className="overflow-hidden rounded-[18px] bg-card shadow-soft">{dynamicPricingRow}</div>
                    </div>
                  </div>

                  <section id="my-grounds" aria-labelledby="my-grounds-heading" className="scroll-mt-24">
                    <div className="mb-2.5 mt-2 flex items-baseline justify-between gap-3">
                      <h2 id="my-grounds-heading" className="text-[21px] font-bold tracking-[-0.015em] text-foreground">
                        My grounds
                      </h2>
                      <button
                        type="button"
                        onClick={openAddGround}
                        className="inline-flex items-center gap-1 text-[15px] font-medium text-foreground underline decoration-orange decoration-2 underline-offset-4"
                      >
                        <Plus className="size-4" aria-hidden />
                        Add
                      </button>
                    </div>

                    {showAddForm && (
                      <div ref={formRef} className="mb-5 scroll-mt-24">
                        <AddGroundForm
                          key={editingGround?.id ?? "new"}
                          onAddGround={handleAddGround}
                          onCancel={handleCancelForm}
                          initialData={editingGround}
                        />
                      </div>
                    )}

                    {groundsLoading ? (
                      <div className="grid gap-5 lg:grid-cols-2" aria-busy="true">
                        {Array.from({ length: 2 }, (_, i) => (
                          <Skeleton key={i} className="h-[420px] rounded-[20px]" />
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
                      <div className="grid gap-5 lg:grid-cols-2">
                        {grounds.map((ground) => (
                          <GroundCard
                            key={ground.id}
                            ground={ground}
                            onEdit={handleEditGround}
                            onDelete={handleDeleteGround}
                            onViewBookings={handleViewBookings}
                            onBlockTime={handleBlockTime}
                            onViewReviews={handleViewReviews}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}

              {section === "bookings" && (
                <section aria-label="Upcoming bookings">
                  {bookingsLoading ? (
                    <div className="space-y-4" aria-busy="true">
                      <Skeleton className="h-44 rounded-[18px]" />
                      <Skeleton className="h-44 rounded-[18px]" />
                    </div>
                  ) : upcomingBookings.length === 0 ? (
                    <EmptyState icon={CalendarX} title="No upcoming bookings" description="New bookings will appear here the moment players pay." />
                  ) : (
                    <div className="space-y-5">
                      {Object.entries(bookingsByDay).map(([day, list]) => (
                        <section key={day} aria-label={dayHeading(day)}>
                          <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {dayHeading(day)}
                          </h2>
                          <ul className="divide-y divide-border overflow-hidden rounded-[18px] bg-card shadow-soft">
                            {list.map(bookingRow)}
                          </ul>
                        </section>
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

              {section === "settings" && (
                <>
                  {stripeBanner}
                  <section>
                    <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Pricing</h2>
                    <div className="overflow-hidden rounded-[18px] bg-card shadow-soft">{dynamicPricingRow}</div>
                  </section>
                  <section>
                    <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Payouts</h2>
                    <div className="divide-y divide-border overflow-hidden rounded-[18px] bg-card shadow-soft">
                      <div className={rowCls}>
                        <span className="text-foreground">Stripe Express</span>
                        <span className="text-right text-muted-foreground">
                          {!stripeStatus
                            ? "—"
                            : noStripeAccount
                              ? "Not set up"
                              : needsStripeSetup
                                ? "Setup incomplete"
                                : "Connected · 90% per booking"}
                        </span>
                      </div>
                      {needsStripeSetup && (
                        <button type="button" onClick={handleStripeOnboarding} disabled={stripeLoading} className={cn(rowCls, "hover:bg-secondary/60")}>
                          <span className="text-foreground">
                            {stripeLoading ? "Opening Stripe…" : noStripeAccount ? "Set up Stripe payouts" : "Complete Stripe setup"}
                          </span>
                          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                        </button>
                      )}
                      {stripeStatus?.hasAccount && (
                        <button
                          type="button"
                          onClick={handleOpenStripeDashboard}
                          disabled={stripeLoading}
                          title="Open your Stripe Express dashboard"
                          className={cn(rowCls, "hover:bg-secondary/60 disabled:opacity-60")}
                        >
                          <span className="text-foreground">{stripeLoading ? "Opening Stripe…" : "Stripe dashboard"}</span>
                          <ExternalLink className="size-4 text-muted-foreground" aria-hidden />
                        </button>
                      )}
                    </div>
                  </section>
                  <section>
                    <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Account</h2>
                    <div className="divide-y divide-border overflow-hidden rounded-[18px] bg-card shadow-soft">
                      <div className={rowCls}>
                        <span className="text-foreground">Name</span>
                        <span className="truncate text-muted-foreground">{user.name}</span>
                      </div>
                      <div className={rowCls}>
                        <span className="text-foreground">Email</span>
                        <span className="truncate text-muted-foreground">{user.email}</span>
                      </div>
                      <button type="button" onClick={() => setShowEditProfile(true)} className={cn(rowCls, "hover:bg-secondary/60")}>
                        <span className="text-foreground">Edit profile</span>
                        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                      </button>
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

      {showEditProfile && user && <EditProfileModal user={user} onClose={() => setShowEditProfile(false)} />}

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
