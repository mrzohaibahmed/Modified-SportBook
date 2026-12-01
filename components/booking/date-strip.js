"use client"

import { useEffect, useMemo, useRef } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { addDaysToYMD } from "@/lib/booking-datetime"
import { cn } from "@/lib/utils"

function partsFor(ymd) {
  const [y, m, d] = ymd.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return {
    weekday: dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    day: d,
    month: dt.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
    long: dt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }),
  }
}

/**
 * Horizontal, swipeable strip of bookable dates (today → max window).
 * Each date is a radio; tapping one calls onSelect(YYYY-MM-DD).
 */
export function DateStrip({ todayStr, maxDateStr, selectedDate, onSelect, disabled = false }) {
  const scrollerRef = useRef(null)

  const dates = useMemo(() => {
    const list = []
    let cur = todayStr
    for (let i = 0; i < 400 && cur <= maxDateStr; i++) {
      list.push(cur)
      cur = addDaysToYMD(cur, 1)
    }
    return list
  }, [todayStr, maxDateStr])

  useEffect(() => {
    if (!selectedDate || !scrollerRef.current) return
    const el = scrollerRef.current.querySelector(`[data-date="${selectedDate}"]`)
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" })
  }, [selectedDate])

  const scrollBy = (dir) => scrollerRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" })

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        role="radiogroup"
        aria-label="Choose a date"
        className="no-scrollbar relative -mx-1 flex snap-x items-start gap-2 overflow-x-auto px-1 py-1"
      >
        {dates.map((ymd, i) => {
          const p = partsFor(ymd)
          const selected = ymd === selectedDate
          return (
            <button
              key={ymd}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${i === 0 ? "Today, " : i === 1 ? "Tomorrow, " : ""}${p.long}`}
              data-date={ymd}
              disabled={disabled}
              onClick={() => onSelect(ymd)}
              className={cn(
                "grid w-[54px] shrink-0 snap-start justify-items-center gap-0.5 rounded-2xl py-2 transition-colors disabled:opacity-60",
                selected
                  ? "bg-navy text-white dark:bg-white dark:text-navy"
                  : "bg-card text-foreground shadow-[inset_0_0_0_0.5px_var(--border)] hover:bg-card/70"
              )}
            >
              <span className={cn("text-xs font-medium", selected ? "opacity-75" : "text-muted-foreground")}>
                {i === 0 ? "Today" : p.weekday}
              </span>
              <span className="text-xl font-bold leading-tight">{p.day}</span>
            </button>
          )
        })}
      </div>
            <div className="mt-2 hidden justify-end gap-1 sm:flex">
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label="Earlier dates"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => scrollBy(1)}
          className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label="Later dates"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  )
}
