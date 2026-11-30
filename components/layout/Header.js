"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ChevronDown, LayoutDashboard, LogOut, UserRound } from "lucide-react"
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
  if (!user) return [{ href: "/grounds", label: "Discover" }]
  if (user.role === "owner")
    return [
      { href: "/owner-dashboard", label: "Dashboard" },
      { href: "/messages", label: "Messages", badge: true },
    ]
  if (user.role === "admin")
    return [
      { href: "/grounds", label: "Discover" },
      { href: "/admin-dashboard", label: "Admin" },
    ]
  return [
    { href: "/grounds", label: "Discover" },
    { href: "/player-dashboard", label: "Bookings" },
    { href: "/messages", label: "Messages", badge: true },
  ]
}

const secondaryLinks = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
]

function NavLink({ href, active, children }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
        active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </Link>
  )
}

function Wordmark() {
  return (
    <span className="text-xl font-bold tracking-tight sm:text-[1.35rem]">
      <span className="text-navy dark:text-white">Sport</span>
      <span className="text-orange">Book</span>
    </span>
  )
}

/**
 * Global header: frosted-glass sticky bar on every page, plus the mobile
 * bottom tab bar (pass hideTabBar on flows that have their own bottom bar).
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

  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase()

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lift"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-50 w-full border-b border-border/70 bg-glass backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-3 px-4 md:h-16 md:px-8">
          <Link href="/" aria-label="SportBook home" className="shrink-0 rounded-lg">
            <Wordmark />
          </Link>

          <nav aria-label="Main" className="hidden min-w-0 items-center gap-1 md:flex">
            {desktopLinksFor(user).map((link) => (
              <NavLink key={link.href} href={link.href} active={isActive(link.href)}>
                {link.label}
                {link.badge && unread > 0 && (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-orange px-1.5 text-[11px] font-bold leading-5 text-navy">
                    <span className="sr-only">, </span>
                    {unread > 99 ? "99+" : unread}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </NavLink>
            ))}
            <span className="hidden lg:contents">
              {secondaryLinks.map((link) => (
                <NavLink key={link.href} href={link.href} active={isActive(link.href)}>
                  {link.label}
                </NavLink>
              ))}
            </span>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle />
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="hidden h-10 items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 transition-colors hover:bg-secondary md:inline-flex"
                    aria-label="Account menu"
                  >
                    <span className="flex size-8 items-center justify-center rounded-full bg-navy text-sm font-semibold text-white dark:bg-white dark:text-navy">
                      {initial}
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
                <Button asChild size="sm" className="hidden h-10 sm:inline-flex">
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
