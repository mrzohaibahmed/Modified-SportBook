"use client"

import { useEffect } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { CalendarDays, Compass, LayoutDashboard, MessageCircle, UserRound } from "lucide-react"
import { cn } from "@/lib/utils"

function tabsFor(user) {
  if (!user) {
    return [
      { key: "discover", href: "/grounds", label: "Discover", icon: Compass },
      { key: "bookings", href: "/login", label: "Bookings", icon: CalendarDays },
      { key: "messages", href: "/login", label: "Messages", icon: MessageCircle },
      { key: "profile", href: "/profile", label: "Profile", icon: UserRound },
    ]
  }
  if (user.role === "owner") {
    return [
      { key: "dashboard", href: "/owner-dashboard", label: "Dashboard", icon: LayoutDashboard },
      { key: "bookings", href: "/owner-dashboard?section=bookings", label: "Bookings", icon: CalendarDays },
      { key: "messages", href: "/messages", label: "Messages", icon: MessageCircle, badge: true },
      { key: "profile", href: "/profile", label: "Profile", icon: UserRound },
    ]
  }
  if (user.role === "admin") {
    return [
      { key: "discover", href: "/grounds", label: "Discover", icon: Compass },
      { key: "dashboard", href: "/admin-dashboard", label: "Admin", icon: LayoutDashboard },
      { key: "profile", href: "/profile", label: "Profile", icon: UserRound },
    ]
  }
  return [
    { key: "discover", href: "/grounds", label: "Discover", icon: Compass },
    { key: "bookings", href: "/player-dashboard?tab=bookings", label: "Bookings", icon: CalendarDays },
    { key: "messages", href: "/messages", label: "Messages", icon: MessageCircle, badge: true },
    { key: "profile", href: "/profile", label: "Profile", icon: UserRound },
  ]
}

function activeKey(pathname, searchParams, user) {
  if (pathname.startsWith("/grounds") || pathname.startsWith("/booking") || pathname === "/") return "discover"
  if (pathname.startsWith("/messages")) return "messages"
  if (pathname.startsWith("/profile")) return "profile"
  if (pathname.startsWith("/player-dashboard")) return "bookings"
  if (pathname.startsWith("/admin-dashboard")) return "dashboard"
  if (pathname.startsWith("/owner-dashboard")) {
    return searchParams?.get("section") === "bookings" ? "bookings" : "dashboard"
  }
  if ((pathname.startsWith("/login") || pathname.startsWith("/signup")) && !user) return "profile"
  return null
}

/** iOS-style bottom tab bar, phones only (hidden from md up). */
export function MobileTabBar({ user, unread = 0 }) {
  const pathname = usePathname() || "/"
  const searchParams = useSearchParams()
  const current = activeKey(pathname, searchParams, user)
  const tabs = tabsFor(user)

  // Lets global CSS pad the page and lift floating buttons above the bar.
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-tabbar", "")
    return () => root.removeAttribute("data-tabbar")
  }, [])

  return (
    <nav
      aria-label="Primary"
      className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-border bg-glass backdrop-blur-xl backdrop-saturate-[1.8] md:hidden"
    >
      <ul className={cn("mx-auto grid h-[58px] max-w-md px-2 pt-1", tabs.length === 3 ? "grid-cols-3" : "grid-cols-4")}>
        {tabs.map(({ key, href, label, icon: Icon, badge }) => {
          const active = current === key
          return (
            <li key={key} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-[3px] text-[10.5px] font-medium transition-colors",
                  active ? "font-semibold text-foreground" : "text-muted-foreground"
                )}
              >
                <span className="relative">
                  <Icon
                    className={cn("size-[25px] transition-transform", active && "text-orange")}
                    strokeWidth={active ? 2.4 : 1.9}
                    aria-hidden
                  />
                  {badge && unread > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 min-w-[18px] rounded-full bg-orange px-1 text-center text-[10px] font-bold leading-[18px] text-navy">
                      {unread > 9 ? "9+" : unread}
                      <span className="sr-only"> unread</span>
                    </span>
                  )}
                </span>
                <span className="truncate">{label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
