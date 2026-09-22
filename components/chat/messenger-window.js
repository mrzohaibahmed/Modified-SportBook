"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatBookingDate } from "@/lib/booking-ui-utils"
import { formatMessageTime } from "@/lib/chat-utils"
import { showError } from "@/lib/toast"
import { cn } from "@/lib/utils"
import {
  ArrowLeft,
  Loader2,
  MessageSquare,
  Minimize2,
  Send,
  X,
} from "lucide-react"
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
        "fixed bottom-24 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-navy text-white shadow-lg transition-transform hover:scale-105 hover:bg-navy/90",
        className
      )}
      aria-label="Open messages"
    >
      <MessageSquare className="size-6" />
      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-orange px-1.5 py-0.5 text-[10px] font-bold text-white">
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
}) {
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

  return (
    <div className="fixed inset-0 z-[70] sm:inset-auto sm:bottom-6 sm:right-6 sm:left-auto sm:top-auto">
      <div
        className="absolute inset-0 bg-black/40 sm:hidden"
        onClick={onClose}
        aria-hidden
      />

      <div
        className={cn(
          "absolute flex flex-col overflow-hidden bg-white shadow-2xl",
          "inset-0 sm:relative sm:inset-auto",
          "sm:h-[min(80vh,620px)] sm:w-[min(92vw,860px)] sm:rounded-2xl sm:border sm:border-gray-200/80"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-navy px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <MessageSquare className="size-5 text-orange" aria-hidden />
            <div>
              <p className="text-sm font-semibold">Messages</p>
              {totalUnread > 0 && (
                <p className="text-xs text-white/70">{totalUnread} unread</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-white hover:bg-white/15 hover:text-white"
              aria-label="Minimize chat"
            >
              <Minimize2 className="size-4 sm:hidden" />
              <X className="hidden size-4 sm:block" />
            </Button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Conversation list */}
          <aside
            className={cn(
              "flex w-full shrink-0 flex-col border-r border-gray-200 bg-gray-50/80 sm:w-72 md:w-80",
              !showListOnMobile && "hidden sm:flex"
            )}
          >
            <div className="border-b border-gray-200 px-3 py-2.5">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                {userRole === "player" ? "Your chats" : "Player chats"}
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {listLoading && conversations.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-sm text-gray-500">
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Loading...
                </div>
              ) : conversations.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <MessageSquare className="mx-auto mb-3 size-10 text-gray-300" />
                  <p className="text-sm font-medium text-navy">No chats yet</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {userRole === "player"
                      ? "Message an owner from a confirmed booking."
                      : "Player messages will appear here."}
                  </p>
                </div>
              ) : (
                conversations.map((conv) => {
                  const unread = getUnreadCount(conv, userRole)
                  const isActive = selectedBookingId === conv.bookingId
                  const otherName = getOtherName(conv, userRole)
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => handleSelectConversation(conv)}
                      className={cn(
                        "flex w-full items-start gap-3 border-b border-gray-100 px-3 py-3 text-left transition-colors hover:bg-white",
                        isActive && "bg-white ring-1 ring-inset ring-orange/30"
                      )}
                    >
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy/10 text-sm font-semibold text-navy">
                        {otherName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-navy">
                            {otherName}
                          </p>
                          {conv.lastMessageAt && (
                            <span className="shrink-0 text-[10px] text-gray-400">
                              {formatMessageTime(conv.lastMessageAt)}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-gray-600">{conv.groundName}</p>
                        <p className="mt-0.5 truncate text-xs text-gray-500">
                          {conv.lastMessageText || "Start a conversation"}
                        </p>
                      </div>
                      {unread > 0 && (
                        <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-orange text-[10px] font-bold text-white">
                          {unread > 9 ? "9+" : unread}
                        </span>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </aside>

          {/* Chat panel */}
          <main
            className={cn(
              "flex min-w-0 flex-1 flex-col bg-[#ece5dd]/30",
              showListOnMobile && "hidden sm:flex"
            )}
          >
            {!showChatPanel ? (
              <div className="hidden flex-1 flex-col items-center justify-center px-6 text-center sm:flex">
                <MessageSquare className="mb-3 size-12 text-gray-300" />
                <p className="text-sm font-medium text-navy">Select a conversation</p>
                <p className="mt-1 text-xs text-gray-500">
                  Choose a chat from the list to view messages
                </p>
              </div>
            ) : chatLoading ? (
              <div className="flex flex-1 items-center justify-center text-gray-500">
                <Loader2 className="mr-2 size-5 animate-spin" />
                Opening chat...
              </div>
            ) : (
              <>
                <div className="flex shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-3 py-2.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleBackToList}
                    className="shrink-0 sm:hidden"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft className="size-4" />
                  </Button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy">
                      {conversation
                        ? getOtherName(conversation, userRole)
                        : "Chat"}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {conversation?.groundName}
                      {conversation?.bookingDate
                        ? ` · ${formatBookingDate(conversation.bookingDate)}`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
                  {messages.length === 0 ? (
                    <div className="flex h-full min-h-[120px] items-center justify-center text-center">
                      <p className="text-xs text-gray-500">
                        No messages yet. Say hello!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {messages.map((message) => {
                        const isMine = message.senderId === userId
                        return (
                          <div
                            key={message.id}
                            className={cn("flex", isMine ? "justify-end" : "justify-start")}
                          >
                            <div
                              className={cn(
                                "max-w-[78%] rounded-lg px-3 py-2 shadow-sm",
                                isMine
                                  ? "rounded-br-sm bg-[#dcf8c6] text-navy"
                                  : "rounded-bl-sm bg-white text-navy"
                              )}
                            >
                              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                                {message.text}
                              </p>
                              <p className="mt-0.5 text-right text-[10px] text-gray-500">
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

                <div className="shrink-0 border-t border-gray-200 bg-white p-2.5">
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleSend()
                    }}
                  >
                    <Input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Type a message"
                      disabled={sending || !conversation?.id}
                      className="h-10 flex-1 rounded-full border-gray-200 bg-gray-50 px-4 text-sm focus-visible:border-orange focus-visible:ring-orange/25"
                    />
                    <Button
                      type="submit"
                      disabled={sending || !draft.trim() || !conversation?.id}
                      className="size-10 shrink-0 rounded-full bg-orange p-0 text-white hover:bg-orange/90"
                      aria-label="Send"
                    >
                      {sending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" />
                      )}
                    </Button>
                  </form>
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
