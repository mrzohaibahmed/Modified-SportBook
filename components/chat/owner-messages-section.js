"use client"

import { useCallback, useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AdminEmptyState } from "@/components/admin/admin-empty-state"
import { DashboardSectionHeader } from "@/components/dashboard/dashboard-section-header"
import { formatBookingDate } from "@/lib/booking-ui-utils"
import { formatMessageTime } from "@/lib/chat-utils"
import { MessageSquare } from "lucide-react"
import { cn } from "@/lib/utils"
import { authFetch } from "@/lib/api-client"

export function OwnerMessagesSection({ ownerId, onOpenChat }) {
  const [conversations, setConversations] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchConversations = useCallback(async () => {
    if (!ownerId) return
    try {
      const res = await authFetch(`/api/conversations?ownerId=${encodeURIComponent(ownerId)}`)
      if (res.ok) {
        const data = await res.json()
        setConversations(Array.isArray(data) ? data : [])
      }
    } catch (error) {
      console.error("Failed to load conversations", error)
    } finally {
      setLoading(false)
    }
  }, [ownerId])

  useEffect(() => {
    fetchConversations()
    const interval = setInterval(fetchConversations, 10000)
    return () => clearInterval(interval)
  }, [fetchConversations])

  const totalUnread = conversations.reduce(
    (sum, c) => sum + (c.ownerUnreadCount || 0),
    0
  )

  return (
    <section className="mb-8">
      <DashboardSectionHeader
        title="Player Messages"
        description={
          totalUnread > 0
            ? `${totalUnread} unread message${totalUnread > 1 ? "s" : ""} from players.`
            : "Chat with players who booked your grounds."
        }
      />

      {loading ? (
        <Card className="border-gray-200/80 shadow-sm">
          <CardContent className="p-8 text-center text-sm text-gray-500">
            Loading messages...
          </CardContent>
        </Card>
      ) : conversations.length === 0 ? (
        <div className="overflow-hidden rounded-xl border border-gray-200/80 bg-white shadow-sm">
          <AdminEmptyState
            icon={MessageSquare}
            title="No messages yet"
            description="When players message you about confirmed bookings, conversations will appear here."
          />
        </div>
      ) : (
        <div className="space-y-3">
          {conversations.map((conversation) => (
            <Card
              key={conversation.id}
              className={cn(
                "cursor-pointer border border-gray-200/80 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md",
                conversation.ownerUnreadCount > 0 && "border-l-4 border-l-orange"
              )}
              onClick={() =>
                onOpenChat({
                  bookingId: conversation.bookingId,
                  groundName: conversation.groundName,
                  bookingDate: conversation.bookingDate,
                  otherPartyName: conversation.playerName,
                })
              }
            >
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-navy/10 text-sm font-semibold text-navy">
                  {(conversation.playerName || "P").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy">
                        {conversation.playerName || "Player"}
                      </p>
                      <p className="truncate text-sm text-gray-600">
                        {conversation.groundName}
                        {conversation.bookingDate
                          ? ` · ${formatBookingDate(conversation.bookingDate)}`
                          : ""}
                      </p>
                    </div>
                    {conversation.ownerUnreadCount > 0 && (
                      <span className="shrink-0 rounded-full bg-orange px-2 py-0.5 text-xs font-semibold text-white">
                        {conversation.ownerUnreadCount}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-sm text-gray-500">
                    {conversation.lastMessageText || "No messages yet"}
                  </p>
                  {conversation.lastMessageAt && (
                    <p className="mt-0.5 text-xs text-gray-400">
                      {formatMessageTime(conversation.lastMessageAt)}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0 border-navy text-navy hover:bg-navy/10"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenChat({
                      bookingId: conversation.bookingId,
                      groundName: conversation.groundName,
                      bookingDate: conversation.bookingDate,
                      otherPartyName: conversation.playerName,
                    })
                  }}
                >
                  Open
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
