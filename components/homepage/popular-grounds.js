"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatPrice as formatPKR } from "@/lib/price-format"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"
import { GroundListingCard, GroundListingCardSkeleton } from "@/components/ground/ground-listing-card"
import { fetchPaymentStatuses, withPaymentStatuses } from "@/lib/pricing-client"

// Fallback mock data
const mockGrounds = [
  {
    id: 1,
    name: "Elite Sports Complex",
    image: "/modern-indoor-sports-complex-with-multiple-courts.jpg",
    sport: "Multi-Sport",
    sportType: "Multi-Sport",
    location: "Downtown",
    price: 6950,
    priceLabel: "PKR 6,950/hour",
    rating: 4.8,
    courts: 4,
    description: "Premium indoor complex with modern turf and all-day playing comfort.",
    images: ["/modern-indoor-sports-complex-with-multiple-courts.jpg"],
  },
  {
    id: 2,
    name: "Champions Cricket Arena",
    image: "/indoor-cricket-pitch-with-professional-lighting.jpg",
    sport: "Cricket",
    sportType: "Cricket",
    location: "Sports District",
    price: 8340,
    priceLabel: "PKR 8,340/hour",
    rating: 4.9,
    courts: 2,
    description: "Professional indoor cricket arena for matches, practice, and academy sessions.",
    images: ["/indoor-cricket-pitch-with-professional-lighting.jpg"],
  },
  {
    id: 3,
    name: "Futsal Pro Center",
    image: "/professional-futsal-court-with-blue-and-orange-col.jpg",
    sport: "Futsal",
    sportType: "Futsal",
    location: "City Center",
    price: 5560,
    priceLabel: "PKR 5,560/hour",
    rating: 4.7,
    courts: 3,
    description: "Fast-paced futsal venue with quality flooring and high-visibility lighting.",
    images: ["/professional-futsal-court-with-blue-and-orange-col.jpg"],
  },
]

export function PopularGrounds() {
  const router = useRouter()
  const [popularGrounds, setPopularGrounds] = useState(mockGrounds)
  const [isLoading, setIsLoading] = useState(true)
  const [viewGround, setViewGround] = useState(null)
  const sliderRef = useRef(null)

  useEffect(() => {
    const fetchPopularGrounds = async () => {
      try {
        const response = await fetch('/api/grounds')
        if (response.ok) {
          const groundsData = await response.json()
          const transformedGrounds = groundsData
            .slice()
            .sort((a, b) => (Number(b.rating || 0) - Number(a.rating || 0)))
            .map(ground => ({
            id: ground._id,
            name: ground.name,
            image: ground.images?.[0] || "/placeholder.svg",
            images: ground.images?.length ? ground.images : [ground.images?.[0] || "/placeholder.svg"],
            sport: ground.sportType,
            sportType: ground.sportType,
            location: ground.address.split(',')[0] || "Unknown",
            price: Number(ground.pricePerHour) || 0,
            priceLabel: `${formatPKR(ground.pricePerHour)}/hour`,
            rating: ground.rating || 4.5,
            courts: ground.numberOfCourts,
            description: ground.description || "Best indoor facility in town",
          }))

          // Ensure at least 5 cards; fill with fallback items if DB has fewer.
          const minCount = 5
          const merged = transformedGrounds.length >= minCount
            ? transformedGrounds.slice(0, minCount)
            : [
                ...transformedGrounds,
                ...mockGrounds.slice(0, Math.max(0, minCount - transformedGrounds.length)).map((g, idx) => ({
                  ...g,
                  id: `${g.id}-fallback-${idx}`,
                })),
              ]

          if (merged.length > 0) {
            setPopularGrounds(merged)
            // Badge grounds that can't be booked online yet (owner payouts
            // not set up). Fallback cards have no real id and are skipped.
            const realIds = transformedGrounds.slice(0, minCount).map((g) => g.id)
            fetchPaymentStatuses(realIds).then((statuses) =>
              setPopularGrounds((prev) => withPaymentStatuses(prev, statuses))
            )
          }
        } else {
          console.error('Failed to fetch popular grounds')
        }
      } catch (error) {
        console.error('Error fetching popular grounds:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchPopularGrounds()
  }, [])

  const scrollByCard = (direction) => {
    const el = sliderRef.current
    if (!el) return
    const card = el.querySelector("[data-card]")
    const step = card ? card.getBoundingClientRect().width + 20 : el.clientWidth * 0.8
    el.scrollBy({ left: direction * step, behavior: "smooth" })
  }

  return (
    <section className="bg-card py-20 sm:py-28" aria-labelledby="popular-heading">
      <div className="app-container">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="popular-heading" className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
              Popular Grounds
            </h2>
            <p className="mt-3 text-lg text-muted-foreground">Discover top-rated sports facilities near you.</p>
          </div>
          <div className="hidden gap-2 md:flex">
            <Button variant="outline" size="icon" onClick={() => scrollByCard(-1)} aria-label="Scroll left">
              <ChevronLeft className="size-5" />
            </Button>
            <Button variant="outline" size="icon" onClick={() => scrollByCard(1)} aria-label="Scroll right">
              <ChevronRight className="size-5" />
            </Button>
          </div>
        </div>
      </div>

      <div
        ref={sliderRef}
        className="no-scrollbar relative mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-4 px-4 pb-6 md:scroll-px-8 md:px-8 lg:scroll-px-12 lg:px-[max(48px,calc((100%-1440px)/2+48px))]"
        aria-busy={isLoading}
      >
        {isLoading
          ? Array.from({ length: 4 }, (_, i) => (
              <GroundListingCardSkeleton key={i} className="w-[82%] max-w-[360px] shrink-0 sm:w-[340px]" />
            ))
          : popularGrounds.map((ground) => (
              <div key={ground.id} data-card className="w-[82%] max-w-[360px] shrink-0 snap-start sm:w-[340px]">
                <GroundListingCard
                  ground={{ ...ground, address: ground.location }}
                  showDescription={false}
                  className="h-full"
                >
                  <div className="flex gap-2">
                    <Button variant="secondary" className="flex-1" onClick={() => setViewGround(ground)}>
                      View
                    </Button>
                    <Button asChild className="flex-1">
                      <Link href={`/booking/${ground.id}`}>Book now</Link>
                    </Button>
                  </div>
                </GroundListingCard>
              </div>
            ))}
      </div>

      <div className="app-container mt-6 text-center">
        <Button asChild variant="navy" size="lg">
          <Link href="/grounds">
            See all grounds
            <ArrowRight className="size-5" aria-hidden />
          </Link>
        </Button>
      </div>

      <GroundGalleryModal
        ground={viewGround}
        isOpen={!!viewGround}
        onClose={() => setViewGround(null)}
        onBookNow={(groundId) => {
          if (!groundId) return
          router.push(`/booking/${groundId}`)
        }}
      />
    </section>
  )
}
