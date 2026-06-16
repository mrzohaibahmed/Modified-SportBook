"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { MapPin, Sparkles } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"

const backgroundImages = [
  "/images/sports-field-night.jpg",
  "/images/football-on-turf.jpg",
  "/images/indoor-futsal-court.jpg",
]

const sports = ["Cricket", "Football", "Badminton", "Tennis"]

export function HeroSection() {
  const { user } = useAuth()
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [currentSportIndex, setCurrentSportIndex] = useState(0)

  useEffect(() => {
    const imageInterval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % backgroundImages.length)
    }, 4000)
    return () => clearInterval(imageInterval)
  }, [])

  useEffect(() => {
    const sportInterval = setInterval(() => {
      setCurrentSportIndex((prev) => (prev + 1) % sports.length)
    }, 3000)
    return () => clearInterval(sportInterval)
  }, [])

  return (
    <section className="relative flex h-screen items-center overflow-hidden">
      <div className="absolute inset-0">
        {backgroundImages.map((image, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-all duration-[2000ms] ease-in-out ${
              index === currentImageIndex ? "opacity-100 scale-100" : "opacity-0 scale-105"
            }`}
            style={{
              backgroundImage: `url(${image})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/50 to-black/65" />
        <div className="absolute inset-0 bg-black/25" />
      </div>

      <div className="relative z-10 w-full px-4 pt-16 text-white sm:pt-[4.25rem]">
        <div className="mx-auto max-w-7xl">
          <motion.div
            className="text-center"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="mb-4 text-5xl font-bold tracking-wide drop-shadow-[0_2px_24px_rgba(0,0,0,0.45)] md:text-6xl lg:text-7xl">
              Play Any Sport,{" "}
              <span className="inline-block min-w-[200px] text-orange transition-all duration-500 ease-in-out sm:min-w-[280px]">
                {sports[currentSportIndex]}
              </span>
            </h1>
            <h2 className="mb-8 text-4xl font-bold tracking-wide drop-shadow-[0_2px_16px_rgba(0,0,0,0.4)] md:text-5xl lg:text-6xl">
              Book Online
            </h2>
            <p className="mx-auto mb-12 max-w-xl text-center text-lg leading-relaxed text-gray-100 drop-shadow-md md:text-xl md:leading-relaxed">
              Discover and book premium indoor sports facilities in your area. From cricket to tennis, find your perfect
              court today.
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/grounds">
                <Button
                  size="lg"
                  className="group inline-flex items-center justify-center gap-2 rounded-xl bg-orange px-8 py-6 text-lg font-semibold text-white shadow-lg shadow-orange/35 transition-all duration-300 ease-in-out hover:scale-105 hover:bg-orange/90 hover:shadow-xl hover:shadow-orange/45"
                >
                  <MapPin className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
                  Browse Grounds
                </Button>
              </Link>
              <Link href={user ? "/grounds" : "/signup"}>
                <Button
                  size="lg"
                  variant="outline"
                  className="group inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white/90 bg-white/5 px-8 py-6 text-lg font-semibold text-white backdrop-blur-sm transition-all duration-300 ease-in-out hover:scale-105 hover:border-orange hover:bg-white/10 hover:text-white hover:shadow-lg"
                >
                  <Sparkles className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:rotate-12" />
                  Get Started
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-white/90 animate-bounce">
        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
        </svg>
      </div>
    </section>
  )
}
