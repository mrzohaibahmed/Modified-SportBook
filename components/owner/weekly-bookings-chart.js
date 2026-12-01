"use client"

import { useMemo } from "react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { addDaysToYMD, getDayOfWeekForYMD, getLocalDateString, formatYMDForDisplay } from "@/lib/booking-datetime"
import { formatPrice } from "@/lib/price-format"

/**
 * This week's (Mon–Sun, Lahore time) booked hours, from the owner's
 * already-loaded per-slot booking rows. Single series: no legend, the title
 * names it; hover tooltip per bar; an equivalent table for screen readers.
 */
export function useWeeklyBookingStats(bookings) {
  return useMemo(() => {
    const today = getLocalDateString()
    const dow = getDayOfWeekForYMD(today) // 0 = Sun
    const monday = addDaysToYMD(today, -((dow + 6) % 7))
    const days = Array.from({ length: 7 }, (_, i) => {
      const ymd = addDaysToYMD(monday, i)
      return {
        ymd,
        label: formatYMDForDisplay(ymd, { weekday: "short" }),
        full: formatYMDForDisplay(ymd, { weekday: "long", month: "short", day: "numeric" }),
        isToday: ymd === today,
        hours: 0,
        revenue: 0,
      }
    })
    const byDate = new Map(days.map((d) => [d.ymd, d]))
    ;(bookings || []).forEach((b) => {
      if (b.status === "cancelled" || b.status === "canceled") return
      const day = byDate.get(b.date)
      if (!day) return
      day.hours += 1
      day.revenue += Number(b.totalPrice) || 0
    })
    const totalHours = days.reduce((s, d) => s + d.hours, 0)
    const totalRevenue = days.reduce((s, d) => s + d.revenue, 0)
    const peak = totalHours > 0 ? days.reduce((best, d) => (d.hours > best.hours ? d : best), days[0]) : null
    return { days, totalHours, totalRevenue, peak }
  }, [bookings])
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-xl bg-popover px-3 py-2 text-xs shadow-lift ring-1 ring-border">
      <p className="font-semibold text-foreground">{d.full}</p>
      <p className="mt-0.5 text-muted-foreground">
        {d.hours} {d.hours === 1 ? "hour" : "hours"} booked · {formatPrice(d.revenue)}
      </p>
    </div>
  )
}

function DayTick({ x, y, payload, days }) {
  const day = days[payload.index]
  return (
    <text
      x={x}
      y={y + 14}
      textAnchor="middle"
      fontSize={12}
      fontWeight={day?.isToday ? 700 : 500}
      fill={day?.isToday ? "var(--foreground)" : "var(--muted-foreground)"}
    >
      {day?.isToday ? "Today" : payload.value}
    </text>
  )
}

export function WeeklyBookingsChart({ bookings, isLoading = false }) {
  const { days, totalHours, totalRevenue, peak } = useWeeklyBookingStats(bookings)

  return (
    <section aria-labelledby="weekly-chart-title" className="rounded-[20px] bg-card p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="weekly-chart-title" className="text-[17px] font-semibold text-foreground">
            Bookings this week
          </h2>
          <p className="text-[13px] text-muted-foreground">Hours booked, Monday to Sunday</p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-2xl font-bold tracking-tight text-foreground">
            {isLoading ? "—" : `${totalHours} ${totalHours === 1 ? "hr" : "hrs"}`}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {isLoading ? " " : peak ? `Peak ${peak.label} · ${formatPrice(totalRevenue)}` : formatPrice(totalRevenue)}
          </p>
        </div>
      </div>

      <div className="mt-5 h-48 sm:h-56" aria-hidden="true">
        {isLoading ? (
          <div className="flex h-full items-end gap-3 px-2 pb-6">
            {[40, 65, 30, 80, 55, 70, 45].map((h, i) => (
              <div key={i} className="flex-1 animate-pulse rounded-t-md bg-secondary" style={{ height: `${h}%` }} />
            ))}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={days} margin={{ top: 4, right: 0, bottom: 4, left: -20 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={(props) => <DayTick {...props} days={days} />}
                height={28}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                width={44}
                tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--secondary)", radius: 8 }} />
              <Bar dataKey="hours" fill="var(--chart-bar)" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <table className="sr-only">
        <caption>Hours booked per day this week</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Hours booked</th>
            <th scope="col">Revenue</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.ymd}>
              <th scope="row">{d.full}</th>
              <td>{d.hours}</td>
              <td>{formatPrice(d.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
