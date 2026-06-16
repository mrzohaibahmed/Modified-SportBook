"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { formatPKR } from "@/lib/currency"
import { GroundGalleryModal } from "@/components/ground/ground-gallery-modal"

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
  const scrollRafRef = useRef(null)

  // Keep manual horizontal scroll "circular" (no blank end).
  useEffect(() => {
    const el = sliderRef.current
    if (!el) return

    // Start slightly inside the loop so both directions feel natural.
    const init = () => {
      const base = el.scrollWidth / 2
      if (Number.isFinite(base) && base > 0) {
        el.scrollLeft = Math.max(1, Math.floor(base / 6))
      }
    }

    // Wait one frame so layout/scrollWidth is ready.
    const t = requestAnimationFrame(init)
    return () => cancelAnimationFrame(t)
  }, [popularGrounds.length])

  const handleLoopScroll = () => {
    const el = sliderRef.current
    if (!el) return
    if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current)

    scrollRafRef.current = requestAnimationFrame(() => {
      const base = el.scrollWidth / 2
      if (!Number.isFinite(base) || base <= 0) return

      // If user reaches the end of the duplicated list, wrap back.
      if (el.scrollLeft >= base) {
        el.scrollLeft = el.scrollLeft - base
      }
      // If user scrolls to the very start, wrap forward.
      if (el.scrollLeft <= 0) {
        el.scrollLeft = el.scrollLeft + base
      }
    })
  }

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
  if (isLoading) {
    return (
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-navy mb-4">Popular Grounds</h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Discover the most booked sports facilities in your area
            </p>
          </div>
          <div className="flex justify-center">
            <div className="text-gray-600">Loading popular grounds...</div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <motion.section
      className="bg-white py-20"
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45 }}
    >
      <div className="container mx-auto px-4">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-4xl font-bold tracking-tight text-navy md:text-5xl">Popular Grounds</h2>
          <p className="mx-auto max-w-2xl text-xl text-gray-600">
            Discover top-rated sports facilities near you
          </p>
        </div>

        <div
          ref={sliderRef}
          onScroll={handleLoopScroll}
          className="popular-slider -mx-4 px-4 overflow-x-auto overflow-y-hidden pb-4"
        >
          <div className="grounds-track flex gap-5 w-max">
            {[...popularGrounds, ...popularGrounds].map((ground, idx) => (
              <motion.article
                key={`${ground.id}-${idx}`}
                className="group relative h-[280px] md:h-[380px] w-[280px] sm:w-[320px] md:w-[360px] lg:w-[380px] flex-none rounded-2xl overflow-hidden border border-white/10 shadow-lg snap-start"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.4 }}
              >
                <img
                  src={ground.image || "/placeholder.svg"}
                  alt={ground.name}
                  className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent group-hover:from-black/85 group-hover:via-black/60 transition duration-300" />

                <Badge className="absolute top-4 left-4 z-20 bg-orange text-white">{ground.sport}</Badge>
                <Badge className="absolute top-4 right-4 z-20 bg-white/95 text-navy">⭐ {ground.rating}</Badge>

                <div className="absolute inset-0 z-10 flex items-end">
                  <div className="m-4 w-[92%] rounded-xl bg-white/10 backdrop-blur-md p-4 text-white">
                    <h3 className="text-2xl md:text-3xl font-bold">{ground.name}</h3>
                    <p className="mt-1 text-sm text-gray-300">📍 {ground.location}</p>
                    <p className="mt-2 text-2xl font-bold text-orange">{ground.priceLabel}</p>
                    <p className="mt-1 text-sm text-gray-300">{ground.courts} courts available</p>

                    <div className="mt-4 flex gap-2">
                      <Link href={`/booking/${ground.id}`} className="flex-1">
                        <Button className="w-full bg-orange hover:bg-orange/90 text-white transition duration-300 hover:scale-[1.02] hover:shadow-lg hover:shadow-orange/30">
                          Book Now
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        className="border-white bg-white text-navy hover:bg-white/90 hover:text-navy"
                        onClick={() => setViewGround(ground)}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>

        <div className="mt-12 text-center">
          <Link href="/grounds">
            <Button
              size="lg"
              variant="outline"
              className="rounded-xl border-2 border-navy bg-transparent text-navy transition-all duration-300 ease-in-out hover:scale-105 hover:bg-navy hover:text-white hover:shadow-md"
            >
              View 
            </Button>
          </Link>
        </div>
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
      <style jsx>{`
        .popular-slider {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .popular-slider::-webkit-scrollbar {
          display: none;
        }
        .grounds-track {
          animation: grounds-scroll 70s linear infinite;
        }
        .popular-slider:hover .grounds-track {
          animation-play-state: paused;
        }
        @keyframes grounds-scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(calc(-50% - 10px));
          }
        }
      `}</style>
    </motion.section>
  )
}
