"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * iOS-style large title. On phones a compact frosted title bar fades in at
 * the top once the large title has scrolled out of view.
 */
export function PageTitle({ title, subtitle, desktopTitle, desktopSubtitle, action, className }) {
  const ref = useRef(null)
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(([entry]) => setCompact(!entry.isIntersecting), {
      rootMargin: "-44px 0px 0px 0px",
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const dTitle = desktopTitle || title
  const dSub = desktopSubtitle ?? subtitle

  return (
    <>
      <div
        aria-hidden={!compact}
        className={cn(
          "pt-safe fixed inset-x-0 top-0 z-40 border-b transition-[opacity,background-color,border-color] duration-200 md:hidden",
          compact
            ? "border-border bg-glass opacity-100 backdrop-blur-xl backdrop-saturate-150"
            : "pointer-events-none border-transparent opacity-0"
        )}
      >
        <p className="flex h-11 items-center justify-center truncate px-16 text-[17px] font-semibold text-foreground">
          {title}
        </p>
      </div>

      <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
        <div ref={ref} className="min-w-0">
          <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-[-0.025em] text-foreground md:text-[44px] md:tracking-[-0.03em]">
            <span className="md:hidden">{title}</span>
            <span className="hidden md:inline">{dTitle}</span>
          </h1>
          {(subtitle || dSub) && (
            <p className="mt-1 text-[15px] text-muted-foreground md:mt-2 md:text-[17px]">
              <span className="md:hidden">{subtitle}</span>
              <span className="hidden md:inline">{dSub}</span>
            </p>
          )}
        </div>
        {action}
      </div>
    </>
  )
}
