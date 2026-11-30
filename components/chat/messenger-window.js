"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatBookingDate } from "@/lib/booking-ui-utils"
import { formatMessageTime } from "@/lib/chat-utils"
import { showError } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { ArrowLeft, ArrowUp, MessageSquare, X } from "lucide-react"
import { authFetch } from "@/lib/api-client"

function getUnreadCount(conversation, userRole) {
  if (userRole === "player") return conversation.playerUnreadCount || 0
  return conversation.ownerUnreadCount || 0
}

function getOtherName(conversation, userRole) {
  if (userRole === "player") return conversation.ownerName || "Ground Owner"
  return conversation.playerName || "Player"
}

export function MessengerLauncher({ unreadCount = 0, onClick, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "fixed bottom-24 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-navy text-white shadow-lift transition-transform hover:scale-105 dark:bg-white dark:text-navy",
        className
      )}
      aria-label={unreadCount > 0 ? `Open messages, ${unreadCount} unread` : "Open messages"}
    >
      <MessageSquare className="size-6" aria-hidden />
      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-orange px-1.5 py-0.5 text-[10px] font-bold text-navy" aria-hidden>
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>
  )
}

export function MessengerWindow({
  isOpen,
  onClose,
  userId,
  userRole,
  activeBookingId = null,
  variant = "floating",
}) {
  const isPage = variant === "page"
  const [conversations, setConversations] = useState([])
  const [selectedBookingId, setSelectedBookingId] = useState(null)
  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState("")
  const [listLoading, setListLoading] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [mobileShowChat, setMobileShowChat] = useState(false)
  const messagesEndRef = useRef(null)

  const listQuery =
    userRole === "player"
      ? `playerId=${encodeURIComponent(userId)}`
      : `ownerId=${encodeURIComponent(userId)}`

  const fetchConversations = useCallback(async () => {
    if (!userId) return []
    const res = await authFetch(`/api/conversations?${listQuery}`)
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data) ? data : []
  }, [userId, listQuery])

  const loadConversationByBooking = useCallback(
    async (bookingId) => {
      const res = await authFetch(
        `/api/conversations?bookingId=${encodeURIComponent(bookingId)}&userId=${encodeURIComponent(userId)}`
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.message || "Could not open chat")
      }
      return res.json()
    },
    [userId]
  )

  const loadMessages = useCallback(
    async (conversationId, markRead = true) => {
      const res = await authFetch(
        `/api/messages?conversationId=${encodeURIComponent(conversationId)}&userId=${encodeURIComponent(userId)}&markRead=${markRead}`
      )
      if (!res.ok) return []
      return res.json()
    },
    [userId]
  )

  const refreshList = useCallback(async () => {
    const list = await fetchConversations()
    setConversations(list)
    return list
  }, [fetchConversations])

  const openBookingChat = useCallback(
    async (bookingId) => {
      if (!bookingId) return
      setSelectedBookingId(bookingId)
      setMobileShowChat(true)
      setChatLoading(true)
      try {
        const conv = await loadConversationByBooking(bookingId)
        setConversation(conv)
        if (conv?.id) {
          const msgs = await loadMessages(conv.id, true)
          setMessages(msgs)
        }
        await refreshList()
      } catch (error) {
        showError(error.message || "Could not open chat")
      } finally {
        setChatLoading(false)
      }
    },
    [loadConversationByBooking, loadMessages, refreshList]
  )

  useEffect(() => {
    if (!isOpen || !userId) return
    setListLoading(true)
    refreshList().finally(() => setListLoading(false))
    const interval = setInterval(refreshList, 8000)
    return () => clearInterval(interval)
  }, [isOpen, userId, refreshList])

  useEffect(() => {
    if (!isOpen) return
    if (activeBookingId) {
      openBookingChat(activeBookingId)
    }
  }, [isOpen, activeBookingId, openBookingChat])

  useEffect(() => {
    if (!isOpen || !conversation?.id) return
    const interval = setInterval(async () => {
      const msgs = await loadMessages(conversation.id, true)
      setMessages(msgs)
      refreshList()
    }, 5000)
    return () => clearInterval(interval)
  }, [isOpen, conversation?.id, loadMessages, refreshList])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, chatLoading])

  useEffect(() => {
    if (!isOpen) {
      setSelectedBookingId(null)
      setConversation(null)
      setMessages([])
      setDraft("")
      setMobileShowChat(false)
    }
  }, [isOpen])

  const handleSend = async () => {
    const text = draft.trim()
    if (!text || !conversation?.id || sending) return
    setSending(true)
    try {
      const res = await authFetch("/api/messages", {
        method: "POST",
        body: JSON.stringify({
          conversationId: conversation.id,
          senderId: userId,
          text,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.message || "Failed to send")
      }
      const newMessage = await res.json()
      setMessages((prev) => [...prev, newMessage])
      setDraft("")
      refreshList()
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50)
    } catch (error) {
      showError(error.message || "Failed to send message")
    } finally {
      setSending(false)
    }
  }

  const handleSelectConversation = (conv) => {
    openBookingChat(conv.bookingId)
  }

  const handleBackToList = () => {
    setMobileShowChat(false)
    setSelectedBookingId(null)
    setConversation(null)
    setMessages([])
  }

  if (!isOpen) return null

  const totalUnread = conversations.reduce(
    (sum, c) => sum + getUnreadCount(c, userRole),
    0
  )

  const showChatPanel = mobileShowChat || selectedBookingId
  const showListOnMobile = !mobileShowChat
  // Page variant: list and chat side by side from md; floating: from sm.
  const bp = isPage ? "md" : "sm"

  const panel = (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden bg-card",
        isPage
          ? "h-full rounded-none md:rounded-3xl md:shadow-lift md:ring-1 md:ring-border/60"
          : "absolute inset-0 shadow-lift sm:relative sm:inset-auto sm:h-[min(80vh,640px)] sm:w-[min(92vw,880px)] sm:rounded-3xl sm:ring-1 sm:ring-border/60"
      )}
      onClick={(e) => e.stopPropagation()}
      role={isPage ? undefined : "dialog"}
      aria-modal={isPage ? undefined : true}
      aria-label={isPage ? undefined : "Messages"}
    >
      {!isPage && (
        <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <p className="text-lg font-bold tracking-tight text-foreground">Messages</p>
            {totalUnread > 0 && <p className="text-xs text-muted-foreground">{totalUnread} unread</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-full bg-secondary text-foreground hover:bg-secondary/70"
            aria-label="Close messages"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Conversation list */}
        <aside
          aria-label={userRole === "player" ? "Your chats" : "Player chats"}
          className={cn(
            "flex w-full shrink-0 flex-col border-border",
            bp === "md" ? "md:w-80 md:border-r lg:w-96" : "sm:w-72 sm:border-r md:w-80",
            !showListOnMobile && (bp === "md" ? "hidden md:flex" : "hidden sm:flex")
          )}
        >
          <div className="px-4 pb-2 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {userRole === "player" ? "Your chats" : "Player chats"}
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {listLoading && conversations.length === 0 ? (
              <ul className="space-y-1" aria-busy="true">
                {Array.from({ length: 5 }, (_, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-2xl px-3 py-3">
                    <div className="size-11 shrink-0 animate-pulse rounded-full bg-secondary" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-1/2 animate-pulse rounded bg-secondary" />
                      <div className="h-3 w-3/4 animate-pulse rounded bg-secondary" />
                    </div>
                  </li>
                ))}
                <li className="sr-only">Loading chats…</li>
              </ul>
            ) : conversations.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent">
                  <MessageSquare className="size-6 text-orange" aria-hidden />
                </div>
                <p className="mt-4 font-semibold text-foreground">No chats yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {userRole === "player"
                    ? "Message an owner from a confirmed booking."
                    : "Player messages will appear here."}
                </p>
              </div>
            ) : (
              <ul className="space-y-0.5">
                {conversations.map((conv) => {
                  const unread = getUnreadCount(conv, userRole)
                  const isActive = selectedBookingId === conv.bookingId
                  const otherName = getOtherName(conv, userRole)
                  return (
                    <li key={conv.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectConversation(conv)}
                        aria-current={isActive ? "true" : undefined}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors",
                          isActive ? "bg-secondary" : "hover:bg-secondary/60"
                        )}
                      >
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-semibold text-white dark:bg-white dark:text-navy">
                          {otherName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className={cn("truncate text-sm text-foreground", unread > 0 ? "font-bold" : "font-semibold")}>
                              {otherName}
                            </p>
                            {conv.lastMessageAt && (
                              <span className="shrink-0 text-[11px] text-muted-foreground">
                                {formatMessageTime(conv.lastMessageAt)}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">{conv.groundName}</p>
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <p className={cn("truncate text-xs", unread > 0 ? "font-semibold text-foreground" : "text-muted-foreground")}>
                              {conv.lastMessageText || "Start a conversation"}
                            </p>
                            {unread > 0 && (
                              <span className="flex min-w-5 shrink-0 items-center justify-center rounded-full bg-orange px-1.5 text-[10px] font-bold leading-5 text-navy">
                                {unread > 9 ? "9+" : unread}
                                <span className="sr-only"> unread</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Chat panel */}
        <section
          aria-label="Conversation"
          className={cn(
            "flex min-w-0 flex-1 flex-col bg-surface",
            showListOnMobile && (bp === "md" ? "hidden md:flex" : "hidden sm:flex")
          )}
        >
          {!showChatPanel ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="flex size-16 items-center justify-center rounded-full bg-card shadow-soft">
                <MessageSquare className="size-7 text-orange" aria-hidden />
              </div>
              <p className="mt-4 font-semibold text-foreground">Select a conversation</p>
              <p className="mt-1 text-sm text-muted-foreground">Choose a chat from the list to view messages.</p>
            </div>
          ) : chatLoading ? (
            <div className="flex flex-1 flex-col gap-3 p-5" aria-busy="true">
              <div className="h-10 w-1/2 animate-pulse rounded-2xl bg-card" />
              <div className="ml-auto h-10 w-2/5 animate-pulse rounded-2xl bg-card" />
              <div className="h-14 w-3/5 animate-pulse rounded-2xl bg-card" />
              <span className="sr-only">Opening chat…</span>
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-2 border-b border-border bg-glass px-3 py-2.5 backdrop-blur-xl">
                <button
                  type="button"
                  onClick={handleBackToList}
                  className={cn(
                    "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-secondary",
                    bp === "md" ? "md:hidden" : "sm:hidden"
                  )}
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="size-5" />
                </button>
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-semibold text-white dark:bg-white dark:text-navy">
                  {(conversation ? getOtherName(conversation, userRole) : "C").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {conversation ? getOtherName(conversation, userRole) : "Chat"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {conversation?.groundName}
                    {conversation?.bookingDate ? ` · ${formatBookingDate(conversation.bookingDate)}` : ""}
                  </p>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
                {messages.length === 0 ? (
                  <div className="flex h-full min-h-[120px] items-center justify-center text-center">
                    <p className="text-sm text-muted-foreground">No messages yet. Say hello! 👋</p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {messages.map((message) => {
                      const isMine = message.senderId === userId
                      return (
                        <div key={message.id} className={cn("flex", isMine ? "justify-end" : "justify-start")}>
                          <div
                            className={cn(
                              "max-w-[78%] rounded-3xl px-4 py-2.5",
                              isMine
                                ? "rounded-br-lg bg-orange text-navy"
                                : "rounded-bl-lg bg-card text-foreground shadow-soft"
                            )}
                          >
                            <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{message.text}</p>
                            <p className={cn("mt-1 text-right text-[10px]", isMine ? "text-navy/70" : "text-muted-foreground")}>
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

              <div className="pb-safe shrink-0 border-t border-border bg-card p-3">
                <form
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleSend()
                  }}
                >
                  <label htmlFor="message-draft" className="sr-only">
                    Message
                  </label>
                  <Input
                    id="message-draft"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Message"
                    autoComplete="off"
                    disabled={sending || !conversation?.id}
                    className="h-11 flex-1 rounded-full border-transparent bg-secondary px-4"
                  />
                  <Button
                    type="submit"
                    size="icon"
                    disabled={sending || !draft.trim() || !conversation?.id}
                    className="shrink-0"
                    aria-label={sending ? "Sending" : "Send"}
                  >
                    <ArrowUp className={cn("size-5", sending && "animate-pulse")} />
                  </Button>
                </form>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )

  if (isPage) return panel

  return (
    <div className="fixed inset-0 z-[70] sm:inset-auto sm:bottom-6 sm:left-auto sm:right-6 sm:top-auto">
      <div className="absolute inset-0 bg-black/40 sm:hidden" onClick={onClose} aria-hidden />
      {panel}
    </div>
  )
}
