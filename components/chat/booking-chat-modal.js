"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { formatBookingDate } from "@/lib/booking-ui-utils"
import { formatMessageTime } from "@/lib/chat-utils"
import { showError } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { Loader2, MapPin, Send, X } from "lucide-react"

export function BookingChatModal({
  isOpen,
  onClose,
  bookingId,
  userId,
  userRole,
  groundName,
  bookingDate,
  otherPartyName,
}) {
  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState("")
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef(null)
  const pollRef = useRef(null)

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [])

  const loadConversation = useCallback(async () => {
    if (!bookingId || !userId) return null
    const res = await fetch(
      `/api/conversations?bookingId=${encodeURIComponent(bookingId)}&userId=${encodeURIComponent(userId)}`
    )
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.message || "Failed to open chat")
    }
    return res.json()
  }, [bookingId, userId])

  const loadMessages = useCallback(
    async (conversationId, markRead = true) => {
      if (!conversationId || !userId) return []
      const res = await fetch(
        `/api/messages?conversationId=${encodeURIComponent(conversationId)}&userId=${encodeURIComponent(userId)}&markRead=${markRead}`
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.message || "Failed to load messages")
      }
      return res.json()
    },
    [userId]
  )

  const refreshChat = useCallback(
    async (markRead = true) => {
      if (!bookingId || !userId) return
      try {
        const conv = await loadConversation()
        setConversation(conv)
        if (conv?.id) {
          const msgs = await loadMessages(conv.id, markRead)
          setMessages(msgs)
        }
      } catch (error) {
        console.error(error)
      }
    },
    [bookingId, userId, loadConversation, loadMessages]
  )

  useEffect(() => {
    if (!isOpen || !bookingId || !userId) return

    let cancelled = false
    setLoading(true)

    ;(async () => {
      try {
        const conv = await loadConversation()
        if (cancelled) return
        setConversation(conv)
        if (conv?.id) {
          const msgs = await loadMessages(conv.id, true)
          if (!cancelled) setMessages(msgs)
        }
      } catch (error) {
        if (!cancelled) showError(error.message || "Could not open chat")
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    pollRef.current = setInterval(() => {
      refreshChat(true)
    }, 5000)

    return () => {
      cancelled = true
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [isOpen, bookingId, userId, loadConversation, loadMessages, refreshChat])

  useEffect(() => {
    if (isOpen && messages.length > 0) {
      scrollToBottom()
    }
  }, [isOpen, messages, scrollToBottom])

  useEffect(() => {
    if (!isOpen) {
      setDraft("")
      setConversation(null)
      setMessages([])
    }
  }, [isOpen])

  const handleSend = async () => {
    const text = draft.trim()
    if (!text || !conversation?.id || sending) return

    setSending(true)
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversation.id,
          senderId: userId,
          text,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.message || "Failed to send message")
      }

      const newMessage = await res.json()
      setMessages((prev) => [...prev, newMessage])
      setDraft("")
      setConversation((prev) =>
        prev
          ? {
              ...prev,
              lastMessageText: text,
              lastMessageAt: newMessage.createdAt,
            }
          : prev
      )
      setTimeout(scrollToBottom, 50)
    } catch (error) {
      showError(error.message || "Failed to send message")
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  if (!isOpen) return null

  const displayGround = groundName || conversation?.groundName || "Ground"
  const displayDate = bookingDate || conversation?.bookingDate
  const displayOther =
    otherPartyName ||
    (userRole === "player" ? conversation?.ownerName : conversation?.playerName) ||
    (userRole === "player" ? "Ground Owner" : "Player")

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Booking chat"
      onClick={onClose}
    >
      <div
        className="flex h-[min(92vh,640px)] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-gray-200/80 bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 border-b border-white/10 bg-navy px-4 py-4 text-white sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-white/70">
                Booking Chat
              </p>
              <h2 className="truncate text-lg font-bold">{displayGround}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/80">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5 text-orange" aria-hidden />
                  Chat with {displayOther}
                </span>
                {displayDate && (
                  <span>Booking: {formatBookingDate(displayDate)}</span>
                )}
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="shrink-0 text-white hover:bg-white/15 hover:text-white"
              aria-label="Close chat"
            >
              <X className="size-5" />
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-muted-gray/30 px-4 py-4">
          {loading ? (
            <div className="flex h-full min-h-[200px] items-center justify-center text-gray-500">
              <Loader2 className="mr-2 size-5 animate-spin" />
              Opening chat...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center px-4 text-center">
              <p className="text-sm font-medium text-navy">No messages yet</p>
              <p className="mt-1 max-w-xs text-sm text-gray-500">
                {userRole === "player"
                  ? "Send a message to the ground owner about your confirmed booking."
                  : "Reply to the player about their booking at your ground."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((message) => {
                const isMine = message.senderId === userId
                return (
                  <div
                    key={message.id}
                    className={cn("flex", isMine ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-sm",
                        isMine
                          ? "rounded-br-md bg-navy text-white"
                          : "rounded-bl-md border border-gray-200 bg-white text-navy"
                      )}
                    >
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                        {message.text}
                      </p>
                      <p
                        className={cn(
                          "mt-1 text-[10px]",
                          isMine ? "text-white/70" : "text-gray-400"
                        )}
                      >
                        {formatMessageTime(message.createdAt)}
                      </p>
                    </div>
                  </div>
                )
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-gray-100 bg-white p-3 sm:p-4">
          <div className="flex gap-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your message..."
              rows={2}
              disabled={loading || sending}
              className="min-h-[44px] resize-none rounded-xl border-gray-200 text-sm focus-visible:border-orange focus-visible:ring-orange/25"
            />
            <Button
              type="button"
              onClick={handleSend}
              disabled={loading || sending || !draft.trim()}
              className="h-auto shrink-0 self-end bg-orange px-3 text-white hover:bg-orange/90"
              aria-label="Send message"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-gray-400">Press Enter to send · Shift+Enter for new line</p>
        </div>
      </div>
    </div>
  )
}
