"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ChevronDown, LayoutDashboard, LogOut, MapPin, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/ui/theme-toggle"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MobileTabBar } from "@/components/layout/MobileTabBar"
import { useUnreadMessages } from "@/hooks/use-unread-messages"
import { cn } from "@/lib/utils"

export function dashboardHrefFor(user) {
  if (user?.role === "admin") return "/admin-dashboard"
  if (user?.role === "owner") return "/owner-dashboard"
  return "/player-dashboard"
}

function desktopLinksFor(user) {
  if (!user)
    return [
      { href: "/grounds", label: "Browse grounds" },
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
    ]
  if (user.role === "owner")
    return [
      { href: "/owner-dashboard", label: "Dashboard" },
      { href: "/messages", label: "Messages", badge: true },
    ]
  if (user.role === "admin")
    return [
      { href: "/grounds", label: "Browse grounds" },
      { href: "/admin-dashboard", label: "Admin" },
    ]
  return [
    { href: "/grounds", label: "Browse grounds" },
    { href: "/player-dashboard", label: "My bookings" },
    { href: "/messages", label: "Messages", badge: true },
  ]
}

/** Navy logo tile with the orange pin, as in the mockup. */
export function Logo({ className }) {
  return (
    <span className={cn("flex items-center gap-2 text-xl font-extrabold tracking-[-0.02em] text-foreground", className)}>
      <span className="flex size-[26px] items-center justify-center rounded-lg bg-navy">
        <MapPin className="size-[15px] text-orange" strokeWidth={2.4} aria-hidden />
      </span>
      SportBook
    </span>
  )
}

/**
 * Desktop: frosted-glass sticky header. Phones: no top header at all; the
 * bottom tab bar is the navigation (pass hideTabBar on flows that have their
 * own bottom bar, like booking).
 */
export function Header({ user, onLogout, hideTabBar = false }) {
  const router = useRouter()
  const pathname = usePathname() || "/"
  const unread = useUnreadMessages(user)

  const isActive = (href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`))

  const handleLogout = async () => {
    try {
      await onLogout?.()
      router.push("/")
    } catch (error) {
      console.error("Logout failed:", error)
    }
  }

  const initials = (user?.name || user?.email || "?")
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")[0])
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase()

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lift"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-50 hidden w-full border-b border-border bg-glass backdrop-blur-xl backdrop-saturate-150 md:block">
        <div className="mx-auto flex h-16 w-full max-w-[1260px] items-center gap-8 px-8 lg:px-10">
          <Link href="/" aria-label="SportBook home" className="shrink-0 rounded-lg">
            <Logo />
          </Link>

          <nav aria-label="Main" className="flex min-w-0 items-center gap-1.5">
            {desktopLinksFor(user).map((link) => {
              const active = isActive(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[15px] transition-colors",
                    active ? "bg-secondary font-semibold text-foreground" : "font-medium text-muted-foreground hover:text-foreground"
                  )}
                >
                  {link.label}
                  {link.badge && unread > 0 && (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-orange px-1.5 text-[11px] font-bold leading-5 text-navy">
                      {unread > 99 ? "99+" : unread}
                      <span className="sr-only"> unread</span>
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-10 items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 transition-colors hover:bg-secondary"
                    aria-label="Account menu"
                  >
                    <span className="flex size-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                      {initials}
                    </span>
                    <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1.5">
                  <DropdownMenuLabel className="px-2.5 py-2">
                    <p className="truncate text-sm font-semibold">{user.name || "Your account"}</p>
                    {user.email && <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
                    <Link href="/profile">
                      <UserRound className="size-4" aria-hidden /> Profile
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
                    <Link href={dashboardHrefFor(user)}>
                      <LayoutDashboard className="size-4" aria-hidden /> Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleLogout} className="rounded-xl px-2.5 py-2">
                    <LogOut className="size-4" aria-hidden /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="h-10">
                  <Link href="/login">Log in</Link>
                </Button>
                <Button asChild size="sm" className="h-10">
                  <Link href="/signup">Sign up</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {!hideTabBar && (
        <Suspense fallback={null}>
          <MobileTabBar user={user} unread={unread} />
        </Suspense>
      )}
    </>
  )
}
