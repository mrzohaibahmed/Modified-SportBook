"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { formatBookingDate } from "@/lib/booking-ui-utils"
import { formatMessageTime } from "@/lib/chat-utils"
import { showError } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { ArrowLeft, MessageCircle, MessageSquare, Search, X } from "lucide-react"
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
  const [query, setQuery] = useState("")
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

  const totalUnread = conversations.reduce((sum, c) => sum + getUnreadCount(c, userRole), 0)

  const showChatPanel = mobileShowChat || selectedBookingId
  const showListOnMobile = !mobileShowChat
  // Page variant: list and chat side by side from md; floating: from sm.
  const bp = isPage ? "md" : "sm"
  const q = query.trim().toLowerCase()
  const visibleConversations = q
    ? conversations.filter((c) =>
        [getOtherName(c, userRole), c.groundName, c.lastMessageText].some((v) => String(v || "").toLowerCase().includes(q))
      )
    : conversations

  const initials = (name) =>
    String(name || "?")
      .split(/\s+/)
      .map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")[0])
      .filter(Boolean)
      .join("")
      .slice(0, 2)
      .toUpperCase()

  const panel = (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden bg-card",
        isPage
          ? "h-full md:rounded-[20px] md:shadow-soft"
          : "absolute inset-0 shadow-lift sm:relative sm:inset-auto sm:h-[min(80vh,640px)] sm:w-[min(92vw,880px)] sm:rounded-[20px]"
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
            "flex w-full shrink-0 flex-col border-border bg-background md:bg-card",
            bp === "md" ? "md:w-[360px] md:border-r" : "sm:w-72 sm:border-r md:w-80",
            !showListOnMobile && (bp === "md" ? "hidden md:flex" : "hidden sm:flex")
          )}
        >
          <div className={cn("px-4", isPage ? "pb-2 pt-10 md:pt-5" : "pb-2 pt-3")}>
            {isPage && (
              <h1 className="mb-2 text-[34px] font-extrabold leading-[1.1] tracking-[-0.025em] text-foreground md:text-[26px]">
                Messages
              </h1>
            )}
            <label className="flex h-10 items-center gap-2 rounded-xl bg-control px-3 text-muted-foreground">
              <Search className="size-[18px] shrink-0" aria-hidden />
              <span className="sr-only">Search messages</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="min-w-0 flex-1 border-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-card">
            {listLoading && conversations.length === 0 ? (
              <ul aria-busy="true">
                {Array.from({ length: 5 }, (_, i) => (
                  <li key={i} className="flex items-center gap-3 border-b border-border px-4 py-3">
                    <div className="size-12 shrink-0 animate-pulse rounded-full bg-secondary" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-1/2 animate-pulse rounded bg-secondary" />
                      <div className="h-3 w-3/4 animate-pulse rounded bg-secondary" />
                    </div>
                  </li>
                ))}
                <li className="sr-only">Loading chats…</li>
              </ul>
            ) : visibleConversations.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-orange/15">
                  <MessageSquare className="size-6 text-orange" aria-hidden />
                </div>
                <p className="mt-4 font-semibold text-foreground">{q ? "No matching chats" : "No chats yet"}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {q
                    ? "Try a different name or ground."
                    : userRole === "player"
                    ? "Message an owner from a confirmed booking."
                    : "Player messages will appear here."}
                </p>
              </div>
            ) : (
              <ul>
                {visibleConversations.map((conv) => {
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
                          "grid w-full grid-cols-[48px_minmax(0,1fr)] items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors",
                          isActive ? "bg-orange/12" : "hover:bg-secondary/60"
                        )}
                      >
                        <span className="flex size-12 items-center justify-center rounded-full bg-navy text-base font-bold text-white">
                          {initials(otherName)}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className={cn("truncate text-base text-foreground", unread > 0 ? "font-bold" : "font-semibold")}>
                              {otherName}
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-muted-foreground">
                              {conv.lastMessageAt ? formatMessageTime(conv.lastMessageAt) : ""}
                              {unread > 0 && (
                                <span className="inline-block size-2.5 rounded-full bg-orange">
                                  <span className="sr-only">{unread} unread</span>
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="block truncate text-[13px] text-muted-foreground">{conv.groundName}</span>
                          <span className={cn("mt-0.5 block truncate text-sm", unread > 0 ? "font-medium text-foreground" : "text-muted-foreground")}>
                            {conv.lastMessageText || "Start a conversation"}
                          </span>
                        </span>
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
          className={cn("flex min-w-0 flex-1 flex-col bg-card", showListOnMobile && (bp === "md" ? "hidden md:flex" : "hidden sm:flex"))}
        >
          {!showChatPanel ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="flex size-16 items-center justify-center rounded-full bg-orange/15">
                <MessageSquare className="size-7 text-orange" aria-hidden />
              </div>
              <p className="mt-4 font-semibold text-foreground">Select a conversation</p>
              <p className="mt-1 text-sm text-muted-foreground">Choose a chat from the list to view messages.</p>
            </div>
          ) : chatLoading ? (
            <div className="flex flex-1 flex-col gap-3 p-6" aria-busy="true">
              <div className="h-10 w-1/2 animate-pulse rounded-[18px] bg-secondary" />
              <div className="ml-auto h-10 w-2/5 animate-pulse rounded-[18px] bg-secondary" />
              <div className="h-14 w-3/5 animate-pulse rounded-[18px] bg-secondary" />
              <span className="sr-only">Opening chat…</span>
            </div>
          ) : (
            <>
              <div className="pt-safe flex shrink-0 items-center gap-3 border-b border-border bg-glass px-4 py-3 backdrop-blur-xl md:px-6 md:py-4">
                <button
                  type="button"
                  onClick={handleBackToList}
                  className={cn(
                    "-ml-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-secondary",
                    bp === "md" ? "md:hidden" : "sm:hidden"
                  )}
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="size-5" />
                </button>
                <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
                  {initials(conversation ? getOtherName(conversation, userRole) : "C")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-foreground">
                    {conversation ? getOtherName(conversation, userRole) : "Chat"}
                  </p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {conversation?.groundName}
                    {conversation?.bookingDate ? ` · ${formatBookingDate(conversation.bookingDate)}` : ""}
                  </p>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-6" aria-live="polite">
                {messages.length === 0 ? (
                  <div className="flex h-full min-h-[120px] items-center justify-center text-center">
                    <p className="text-sm text-muted-foreground">No messages yet. Say hello!</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {messages.map((message) => {
                      const isMine = message.senderId === userId
                      return (
                        <div
                          key={message.id}
                          className={cn(
                            "max-w-[78%] rounded-[18px] px-3.5 py-2.5 text-[15px] md:max-w-[60%]",
                            isMine ? "self-end bg-orange text-navy" : "self-start bg-secondary text-foreground"
                          )}
                        >
                          <p className="whitespace-pre-wrap break-words leading-snug">{message.text}</p>
                          <p className={cn("mt-0.5 text-[11px]", isMine ? "text-navy/70" : "text-muted-foreground")}>
                            {formatMessageTime(message.createdAt)}
                          </p>
                        </div>
                      )
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              <div className="pb-safe shrink-0 border-t border-border bg-card px-4 py-3 md:px-6 md:py-3.5">
                <form
                  className="flex items-center gap-2.5"
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleSend()
                  }}
                >
                  <label htmlFor="message-draft" className="sr-only">
                    Message
                  </label>
                  <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl bg-control px-3 text-muted-foreground">
                    <MessageCircle className="size-[18px] shrink-0" aria-hidden />
                    <input
                      id="message-draft"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={conversation ? `Message ${getOtherName(conversation, userRole).split(" ")[0]}` : "Message"}
                      autoComplete="off"
                      disabled={sending || !conversation?.id}
                      className="min-w-0 flex-1 border-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
                    />
                  </div>
                  <Button type="submit" className="h-10 px-5" disabled={sending || !draft.trim() || !conversation?.id}>
                    {sending ? "Sending…" : "Send"}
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
