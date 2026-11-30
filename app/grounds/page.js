"use client"

import { useState, useEffect } from "react"
import { useAuth } from "../../contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { GroundBrowser } from "@/components/player/ground-browser"
import { useRouter } from "next/navigation"
import { authFetch } from "@/lib/api-client"
import { fetchBrowsePrices } from "@/lib/pricing-client"

export default function GroundsPage() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [grounds, setGrounds] = useState([])
  const [isLoadingGrounds, setIsLoadingGrounds] = useState(true)
  const [hasAttemptedResume, setHasAttemptedResume] = useState(false)
  const SESSION_STORAGE_PREFIX = "sportsbook:bookingSession"

  // If player has an active reservation, resume that booking session directly.
  useEffect(() => {
    const resumeIfPossible = async () => {
      if (!user?.uid) return
      if (hasAttemptedResume) return
      setHasAttemptedResume(true)

      try {
        // 1) First priority: resume the exact last step from local booking session
        // (works for date/slot/form, even before a reservation group exists).
        const sessionStorageKey = `${SESSION_STORAGE_PREFIX}:${user.uid}`
        const raw = localStorage.getItem(sessionStorageKey)
        const saved = raw ? JSON.parse(raw) : null
        if (saved?.groundId && saved?.currentStep) {
          const target = `/booking/${saved.groundId}?date=${encodeURIComponent(
            saved.selectedDate || ""
          )}&step=${encodeURIComponent(saved.currentStep)}${
            saved.reservationGroupId
              ? `&reservationGroupId=${encodeURIComponent(saved.reservationGroupId)}`
              : ""
          }&resume=1`
          router.replace(target)
          return
        }

        // 2) Fallback: resume from active reservation in DB (if any).
        const res = await authFetch(`/api/reservations/mine-active?playerId=${encodeURIComponent(user.uid)}`)
        if (!res.ok) return
        const data = await res.json().catch(() => ({}))
        if (!data?.hasActiveReservation || !data?.groundId || !data?.reservationGroupId) return

        let step = "slot"
        try {
          const rawFallback = localStorage.getItem(sessionStorageKey)
          const savedFallback = rawFallback ? JSON.parse(rawFallback) : null
          const sameGround = String(savedFallback?.groundId || "") === String(data.groundId || "")
          const sameGroup = String(savedFallback?.reservationGroupId || "") === String(data.reservationGroupId || "")
          if (sameGround && sameGroup && savedFallback?.currentStep) {
            step = savedFallback.currentStep
          }
        } catch {
          // fallback stays "slot"
        }

        const target = `/booking/${data.groundId}?reservationGroupId=${encodeURIComponent(
          data.reservationGroupId
        )}&date=${encodeURIComponent(data.date || "")}&step=${encodeURIComponent(step)}&resume=1`
        router.replace(target)
      } catch {
        // silent fallback to normal grounds browsing
      }
    }

    resumeIfPossible()
  }, [user?.uid, hasAttemptedResume, router])

  useEffect(() => {
    const fetchGroundsAndFavorites = async () => {
      setIsLoadingGrounds(true)
      try {
        // Fetch all grounds (only show active ones to players)
        const groundsRes = await fetch('/api/grounds');
        if (!groundsRes.ok) {
          console.error('Failed to fetch grounds');
          return;
        }
        let groundsData = await groundsRes.json();
        // Only show admin-approved grounds
        groundsData = groundsData.filter((g) => g.isActive !== false);
        
        // Fetch user's favorites (only when logged in)
        let favoriteIds = [];
        if (user?.uid) {
          const favoritesRes = await authFetch(`/api/favorites?uid=${user.uid}`);
          const favoriteGrounds = favoritesRes.ok ? await favoritesRes.json() : [];
          favoriteIds = favoriteGrounds.map((f) => f.id);
        }

        // Transform database fields to match interface (initially with base price)
        const baseTransformed = groundsData.map(ground => ({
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
          rating: ground.rating || 0,
          isFavorite: user?.uid ? favoriteIds.includes(ground._id) : false,
        }));

        // Try to enhance with dynamic pricing (for owners that enabled it)
        // One request prices every ground (was one request per ground).
        const prices = await fetchBrowsePrices(baseTransformed.map((g) => g.id));
        const withDynamic = await Promise.all(
          baseTransformed.map(async (g) => {
            try {
              const pricing = prices[g.id];
              if (!pricing) return g;
              if (pricing.isDynamic && typeof pricing.pricePerHour === "number") {
                return { 
                  ...g, 
                  price: pricing.pricePerHour, 
                  dynamic: true,
                  basePrice: g.price,
                };
              }
              return g;
            } catch {
              return g;
            }
          })
        );

        setGrounds(withDynamic);
      } catch (error) {
        console.error('Error fetching grounds:', error);
        // Fallback to mock data on error
        const mockGrounds = [
          {
            id: "1",
            name: "Elite Sports Complex",
            description: "Premium multi-sport facility with state-of-the-art equipment and professional lighting.",
            address: "123 Sports Avenue, Downtown District, City 12345",
            price: 25,
            sportType: "Multi-Sport",
            courts: 4,
            images: ["/modern-indoor-sports-complex-with-multiple-courts.jpg"],
            rating: 4.8,
            isFavorite: false,
          },
          {
            id: "2",
            name: "Champions Cricket Arena",
            description: "Professional indoor cricket facility with synthetic pitch and advanced bowling machines.",
            address: "456 Cricket Lane, Sports District, City 12345",
            price: 30,
            sportType: "Cricket",
            courts: 2,
            images: ["/indoor-cricket-pitch-with-professional-lighting.jpg"],
            rating: 4.9,
            isFavorite: false,
          },
          {
            id: "3",
            name: "Futsal Pro Center",
            description: "Modern futsal facility with professional-grade flooring and excellent lighting.",
            address: "789 Futsal Street, City Center, City 12345",
            price: 20,
            sportType: "Futsal",
            courts: 3,
            images: ["/professional-futsal-court-with-blue-and-orange-col.jpg"],
            rating: 4.7,
            isFavorite: false,
          },
          {
            id: "4",
            name: "Badminton Excellence",
            description: "Dedicated badminton courts with wooden flooring and professional nets.",
            address: "321 Badminton Ave, Sports Zone, City 12345",
            price: 18,
            sportType: "Badminton",
            courts: 4,
            images: ["/badminton-court-with-wooden-flooring-and-nets.jpg"],
            rating: 4.6,
            isFavorite: false,
          },
        ];
        setGrounds(mockGrounds);
      } finally {
        setIsLoadingGrounds(false)
      }
    };

    fetchGroundsAndFavorites();
  }, [user?.uid])

  const handleBookGround = (groundId) => {
    if (!user) {
      router.push("/login")
      return
    }
    router.push(`/booking/${groundId}`)
  }

  const handleToggleFavorite = async (groundId) => {
    if (!user) {
      router.push("/login")
      return
    }
    
    const ground = grounds.find(g => g.id === groundId)
    if (!ground) return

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

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} onLogout={logout} />
      <main className="flex-1 bg-muted-gray pt-24 pb-8 sm:pt-[6.25rem] sm:pb-8">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-navy mb-2">Browse Sports Grounds</h1>
            <p className="text-gray-600">Find the perfect sports facility for your next game</p>
          </div>

          <GroundBrowser
            grounds={grounds}
            isLoading={isLoadingGrounds}
            onBookGround={handleBookGround}
            onToggleFavorite={handleToggleFavorite}
          />
        </div>
      </main>
      <Footer />
    </div>
  )
}



