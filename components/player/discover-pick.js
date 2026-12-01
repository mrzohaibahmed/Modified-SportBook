"use client"

import { useEffect, useState } from "react"
import { ChevronRight, Sparkles } from "lucide-react"
import { apiFetch } from "@/lib/api-client"
import { getFirstBookableHourForDate, getLocalDateString, parseSlotStartHour } from "@/lib/booking-datetime"
import { formatHourLabel } from "@/components/booking/time-slot-selector"
import { cn } from "@/lib/utils"

/**
 * "Tonight at 7 pm looks ideal" card: the existing slot recommender's best
 * remaining slot today for the top-rated ground. Read-only use of the
 * existing GET /api/recommendations/slots; hidden when there is no pick.
 */
export function DiscoverPick({ ground, userId, onOpen, className }) {
  const [pick, setPick] = useState(null)

  useEffect(() => {
    if (!ground?.id) return
    let cancelled = false
    const today = getLocalDateString()
    const firstHour = getFirstBookableHourForDate(today)
    apiFetch(
      `/api/recommendations/slots?groundId=${encodeURIComponent(ground.id)}&date=${encodeURIComponent(today)}&playerId=${encodeURIComponent(userId || "")}`
    )
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => {
        if (cancelled) return
        const best = (Array.isArray(data?.slots) ? data.slots : [])
          .filter((s) => s?.isRecommended && parseSlotStartHour(s.startTime) >= firstHour)
          .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0))[0]
        setPick(best || null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [ground?.id, userId])

  if (!pick) return null
  const hour = parseSlotStartHour(pick.startTime)
  const when = hour >= 17 ? "Tonight" : "Today"

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] bg-card p-4 text-left shadow-soft transition-shadow hover:shadow-lift",
        "bg-[linear-gradient(135deg,rgb(255_138_0/0.12),transparent_70%)]",
        className
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-[14px] bg-orange">
        <Sparkles className="size-[22px] text-navy" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-foreground">
          {when} at {formatHourLabel(hour).toLowerCase().replace(" ", "")} looks ideal
        </span>
        <span className="block truncate text-[13px] text-muted-foreground">
          {ground.name}
          {pick.reason ? ` · ${pick.reason}` : Number(pick.score) ? ` · ${Math.round(Number(pick.score))}% match` : ""}
        </span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
    </button>
  )
}
