"use client"

import { useEffect, useState } from "react"
import { ChevronLeft } from "lucide-react"
import { cn } from "@/lib/utils"

/** Round frosted icon button used on detail screens (back, share…). */
export function CircleButton({ className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-full bg-glass text-foreground shadow-[0_1px_4px_rgba(0,0,0,0.08)] backdrop-blur-xl transition-transform active:scale-95",
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

/**
 * Phone-only top bar for detail screens: floating round buttons over the
 * content (e.g. a hero photo) that turn into a frosted bar with a centred
 * title once the page is scrolled.
 */
export function MobileNavBar({ title, onBack, backLabel = "Back", actions, threshold = 40 }) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [threshold])

  return (
    <div
      className={cn(
        "pt-safe fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color] duration-200 md:hidden",
        scrolled ? "border-border bg-glass backdrop-blur-xl backdrop-saturate-150" : "border-transparent"
      )}
    >
      <div className="relative flex h-14 items-center justify-between px-4">
        {onBack ? (
          <CircleButton onClick={onBack} aria-label={backLabel}>
            <ChevronLeft className="size-5" aria-hidden />
          </CircleButton>
        ) : (
          <span />
        )}
        <p
          className={cn(
            "pointer-events-none absolute inset-x-16 truncate text-center text-[17px] font-semibold text-foreground transition-opacity duration-200",
            scrolled ? "opacity-100" : "opacity-0"
          )}
          aria-hidden={!scrolled}
        >
          {title}
        </p>
        <div className="flex items-center gap-2">{actions}</div>
      </div>
    </div>
  )
}
