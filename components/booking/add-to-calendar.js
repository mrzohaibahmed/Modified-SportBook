"use client"

import { CalendarPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { downloadBookingIcs, googleCalendarUrl } from "@/lib/calendar"

/**
 * "Add to Calendar" menu: Apple/Outlook via a downloaded .ics file, or
 * Google Calendar via its create-event link. Purely client-side.
 * booking: { id, groundName, address, date, slots: [{ startTime, endTime, court }] }
 */
export function AddToCalendarButton({ booking, variant = "secondary", size = "default", className }) {
  const googleUrl = googleCalendarUrl(booking)
  if (!booking?.date || !booking?.slots?.length) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          <CalendarPlus className="size-4" aria-hidden />
          Add to Calendar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56 rounded-2xl p-1.5">
        <DropdownMenuItem className="rounded-xl px-2.5 py-2" onSelect={() => downloadBookingIcs(booking)}>
          Apple Calendar / Outlook (.ics)
        </DropdownMenuItem>
        {googleUrl && (
          <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
            <a href={googleUrl} target="_blank" rel="noopener noreferrer">
              Google Calendar
            </a>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
