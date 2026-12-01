"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { ArrowRight, CalendarCheck, CreditCard, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"
import { Logo } from "@/components/layout/Header"
import { cn } from "@/lib/utils"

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
    }, 5000)
    return () => clearInterval(imageInterval)
  }, [])

  useEffect(() => {
    const sportInterval = setInterval(() => {
      setCurrentSportIndex((prev) => (prev + 1) % sports.length)
    }, 2600)
    return () => clearInterval(sportInterval)
  }, [])

  return (
    <section className="overflow-hidden bg-background">
      <div className="app-container pt-8 text-center sm:pt-20 lg:pt-24">
        <div className="mb-8 flex justify-center md:hidden">
          <Logo />
        </div>
        <p className="animate-fade-up text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Indoor sports in Lahore
        </p>
        <h1 className="animate-fade-up mx-auto mt-4 max-w-4xl text-[2.5rem] font-bold leading-[1.05] tracking-tight text-foreground [animation-delay:80ms] sm:text-6xl lg:text-7xl">
          Play any sport.
          <br />
          Book{" "}
          <span
            key={sports[currentSportIndex]}
            className="inline-block animate-fade-up underline decoration-orange decoration-[0.12em] underline-offset-[0.14em]"
            aria-live="polite"
          >
            {sports[currentSportIndex]}
          </span>{" "}
          online.
        </h1>
        <p className="animate-fade-up mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground [animation-delay:160ms] sm:text-xl">
          Discover and book premium indoor sports facilities in your area. From cricket to tennis, find your perfect
          court today.
        </p>
        <div className="animate-fade-up mt-9 flex flex-col items-stretch justify-center gap-3 [animation-delay:240ms] sm:flex-row sm:items-center">
          <Button asChild size="lg">
            <Link href="/grounds">
              Browse grounds
              <ArrowRight className="size-5" aria-hidden />
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href={user ? "/grounds" : "/signup"}>Get started</Link>
          </Button>
        </div>
      </div>

      <div className="app-container mt-12 sm:mt-16">
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-secondary shadow-lift sm:aspect-[16/9] lg:aspect-[21/9]">
          {backgroundImages.map((image, index) => (
            <img
              key={image}
              src={image}
              alt=""
              aria-hidden
              className={cn(
                "absolute inset-0 size-full object-cover transition-[opacity,transform] duration-[1600ms] ease-out",
                index === currentImageIndex ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"
              )}
            />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent" />
          <ul className="absolute inset-x-3 bottom-3 flex flex-wrap justify-center gap-2 sm:inset-x-6 sm:bottom-6">
            {[
              { icon: Zap, label: "Live availability" },
              { icon: CalendarCheck, label: "Instant confirmation" },
              { icon: CreditCard, label: "Secure online payment" },
            ].map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-1.5 rounded-full bg-glass px-3 py-1.5 text-xs font-semibold text-foreground backdrop-blur-md sm:px-4 sm:py-2 sm:text-sm"
              >
                <Icon className="size-4 text-orange" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
