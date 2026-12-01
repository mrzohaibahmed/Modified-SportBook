"use client"

import { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { MessengerWindow } from "@/components/chat/messenger-window"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Full-page Messages (list + chat side by side on desktop). Uses the same
 * MessengerWindow and APIs as the floating chat on the dashboards.
 * Optional ?booking=<id> opens that booking's conversation.
 */
export default function MessagesPage() {
  const { user, logout, isLoading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const bookingId = searchParams.get("booking") || null

  useEffect(() => {
    if (isLoading) return
    if (!user) router.replace("/login")
    else if (user.role === "admin") router.replace("/admin-dashboard")
  }, [user, isLoading, router])

  // On phones the composer sits right above the tab bar; hide the floating
  // assistant button here so it can't cover the Send button.
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-fullchat", "")
    return () => root.removeAttribute("data-fullchat")
  }, [])

  const ready = !isLoading && user && (user.role === "player" || user.role === "owner")

  return (
    <div className="flex flex-col bg-surface md:min-h-screen">
      <Header user={user} onLogout={logout} />
      <main id="main" className="flex-1 md:pb-8 md:pt-8">
        <div className="mx-auto w-full max-w-[1200px] md:px-8">
          <h1 className="hidden text-4xl font-bold tracking-tight text-foreground md:mb-6 md:block md:text-5xl">
            Messages
          </h1>
          <div className="h-[calc(100dvh-3.5rem-4.25rem-env(safe-area-inset-bottom))] md:h-[min(720px,calc(100dvh-14rem))]">
            {ready ? (
              <MessengerWindow
                isOpen
                variant="page"
                onClose={() => router.back()}
                userId={user.uid}
                userRole={user.role}
                activeBookingId={bookingId}
              />
            ) : (
              <div className="flex h-full gap-4 md:rounded-3xl md:bg-card md:p-4 md:shadow-lift" aria-busy="true">
                <div className="w-full space-y-3 p-4 md:w-80 md:p-0">
                  {Array.from({ length: 5 }, (_, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Skeleton className="size-11 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3.5 w-1/2" />
                        <Skeleton className="h-3 w-3/4" />
                      </div>
                    </div>
                  ))}
                </div>
                <Skeleton className="hidden flex-1 md:block" />
                <span className="sr-only">Loading messages…</span>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
