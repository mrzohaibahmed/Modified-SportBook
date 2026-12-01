"use client"

import { Calendar, Clock, Hash, Mail, MessageSquare, User } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatPrice as formatPKR } from "@/lib/price-format"
import {
  bookingStatusBadgeClass,
  formatBookingDate,
  formatBookingId,
  formatStatusLabel,
} from "@/lib/booking-ui-utils"
import { cn } from "@/lib/utils"
import { canChatForBookingStatus } from "@/lib/chat-utils"

export function OwnerBookingCard({ booking, className, onMessagePlayer }) {
  const displayId = booking.bookingId || booking.id
  const canMessage =
    canChatForBookingStatus(booking.status) && typeof onMessagePlayer === "function"

  return (
    <Card
      className={cn(
        "overflow-hidden rounded-3xl border-0 bg-card py-0 shadow-soft transition-shadow hover:shadow-lift",
        className
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-semibold text-white dark:bg-white dark:text-navy">
              {(booking.playerName || "P").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <h4 className="font-semibold text-navy">{booking.playerName || "Player"}</h4>
                <Badge className={bookingStatusBadgeClass(booking.status)}>
                  {formatStatusLabel(booking.status)}
                </Badge>
              </div>
              {booking.playerEmail && (
                <p className="flex items-center gap-1.5 truncate text-sm text-gray-600">
                  <Mail className="size-3.5 shrink-0 text-gray-400" aria-hidden />
                  {booking.playerEmail}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-secondary px-3 py-2 text-left sm:text-right">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total</p>
            <p className="text-lg font-bold text-foreground">{formatPKR(booking.totalPrice)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-2xl bg-secondary px-3 py-2.5">
            <div className="mb-1 flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-gray-500">
              <Calendar className="size-3.5 text-orange" aria-hidden />
              Date
            </div>
            <p className="text-sm font-semibold text-navy">{formatBookingDate(booking.date)}</p>
          </div>
          <div className="rounded-2xl bg-secondary px-3 py-2.5">
            <div className="mb-1 flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-gray-500">
              <Clock className="size-3.5 text-navy" aria-hidden />
              Time
            </div>
            <p className="text-sm font-semibold text-navy">
              {booking.startTime} – {booking.endTime}
            </p>
          </div>
          <div className="rounded-2xl bg-secondary px-3 py-2.5">
            <div className="mb-1 flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-gray-500">
              <User className="size-3.5 text-gray-400" aria-hidden />
              Court
            </div>
            <p className="text-sm font-semibold text-navy">Court {booking.court}</p>
          </div>
          <div className="rounded-2xl bg-secondary px-3 py-2.5">
            <div className="mb-1 flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-gray-500">
              <Hash className="size-3.5 text-gray-400" aria-hidden />
              Booking ID
            </div>
            <p className="truncate text-sm font-semibold text-navy">
              {formatBookingId(displayId)}
            </p>
          </div>
        </div>

        {canMessage && (
          <div className="border-t border-border pt-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onMessagePlayer(booking)}
            >
              <MessageSquare className="mr-1.5 size-3.5" aria-hidden />
              Message Player
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function OwnerBlockedSlotCard({ block, onUnblock, className }) {
  return (
    <Card
      className={cn(
        "overflow-hidden rounded-3xl border-0 bg-card py-0 shadow-soft ring-1 ring-inset ring-slot-held/30",
        className
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-semibold text-navy">Blocked Slot</h4>
              <Badge className="bg-red-600 text-white hover:bg-red-600">Blocked</Badge>
            </div>
            {block.reason && (
              <p className="rounded-2xl bg-slot-held/10 px-3 py-2 text-sm text-foreground">
                {block.reason}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-2xl bg-secondary px-3 py-2.5">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                  Date
                </p>
                <p className="text-sm font-semibold text-navy">
                  {block.date
                    ? formatBookingDate(block.date)
                    : "N/A"}
                </p>
              </div>
              <div className="rounded-2xl bg-secondary px-3 py-2.5">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                  Time
                </p>
                <p className="text-sm font-semibold text-navy">
                  {block.startTime} – {block.endTime}
                </p>
              </div>
              <div className="rounded-2xl bg-secondary px-3 py-2.5">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                  Court
                </p>
                <p className="text-sm font-semibold text-navy">Court {block.court}</p>
              </div>
              <div className="rounded-2xl bg-secondary px-3 py-2.5">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                  Created
                </p>
                <p className="text-sm font-semibold text-navy">
                  {block.createdAt
                    ? new Date(block.createdAt).toLocaleDateString()
                    : "—"}
                </p>
              </div>
            </div>
          </div>

          <Button
            onClick={() => onUnblock(block)}
            variant="outline"
            size="sm"
            className="shrink-0 border-0 bg-accent-green/15 text-foreground hover:bg-accent-green/25"
          >
            Unblock
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
