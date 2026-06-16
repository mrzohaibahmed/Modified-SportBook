"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Keeps white nav labels readable on bright areas behind frosted glass */
const glassNavText = "drop-shadow-[0_1px_3px_rgba(0,0,0,0.55)]"

/** Single global glass navbar — same on every page, no scroll-based changes */
const navGlassClass =
  "fixed isolate inset-x-0 top-0 z-50 w-full overflow-hidden border-b border-white/20 bg-white/20 backdrop-blur-md backdrop-saturate-150 shadow-[0_1px_0_0_rgba(255,255,255,0.2)_inset] transform will-change-[backdrop-filter]"

function NavGlassTintLayers() {
  return (
    <>
      <span className="pointer-events-none absolute inset-0 z-0 bg-black/10" aria-hidden />
      <span className="pointer-events-none absolute inset-0 z-0 bg-white/10" aria-hidden />
    </>
  )
}

function NavLink({ href, children, onClick, className }) {
  const pathname = usePathname()
  const active =
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname?.startsWith(`${href}/`)

  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "group relative px-1.5 py-2 text-sm font-medium transition-all duration-300 ease-in-out",
        glassNavText,
        active ? "text-orange" : "text-white/90 hover:text-orange"
      )}
    >
      <span className="relative z-10">{children}</span>
      <span
        className={cn(
          "absolute bottom-0 left-0 h-0.5 rounded-full bg-orange transition-all duration-300 ease-out",
          active ? "w-full opacity-100" : "w-0 opacity-0 group-hover:w-full group-hover:opacity-100"
        )}
        aria-hidden
      />
    </Link>
  )
}

export function Header({ user, onLogout }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const router = useRouter()
  const pathname = usePathname()

  const handleLogout = async () => {
    try {
      await onLogout()
      router.push("/")
    } catch (error) {
      console.error("Logout failed:", error)
    }
  }

  const dashboardHref =
    user?.role === "admin"
      ? "/admin-dashboard"
      : user?.role === "owner"
        ? "/owner-dashboard"
        : "/player-dashboard"

  const linkActive = (href) => {
    if (href === "/") return pathname === "/"
    return pathname === href || pathname?.startsWith(`${href}/`)
  }

  const closeMobile = () => setIsMenuOpen(false)

  const loginBtnClass = cn(
    "rounded-xl border-2 border-white/35 bg-white/15 text-white backdrop-blur-sm transition-all duration-300 ease-in-out hover:scale-105 hover:border-orange hover:bg-white/25 hover:shadow-md hover:shadow-orange/20",
    glassNavText
  )
  const signupBtnClass =
    "rounded-xl bg-orange text-white shadow-md shadow-orange/30 transition-all duration-300 ease-in-out hover:scale-105 hover:bg-orange/90 hover:shadow-lg hover:shadow-orange/40"

  return (
    <header className={navGlassClass}>
      <NavGlassTintLayers />

      <div className="relative z-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex h-16 items-center justify-between sm:h-[4.25rem]">
            <Link
              href="/"
              className="logo-text shrink-0 text-2xl font-bold text-orange transition-opacity duration-300 hover:opacity-90 sm:text-3xl"
              aria-label="SportBook home"
              onClick={closeMobile}
            >
              SportBook
            </Link>

            <nav className="hidden items-center gap-2 md:flex lg:gap-3">
              <NavLink href="/">Home</NavLink>
              <NavLink href="/grounds">Grounds</NavLink>
              <NavLink href="/about">About</NavLink>
              <NavLink href="/contact">Contact</NavLink>

              {user ? (
                <div className="ml-2 flex items-center gap-3 pl-2 lg:ml-4 lg:gap-4 lg:pl-4">
                  <Link
                    href={dashboardHref}
                    className={cn(
                      "group relative px-1.5 py-2 text-sm font-medium transition-all duration-300 ease-in-out",
                      glassNavText,
                      pathname?.includes("dashboard") ? "text-orange" : "text-white/90 hover:text-orange"
                    )}
                  >
                    <span className="relative z-10">Dashboard</span>
                    <span
                      className={cn(
                        "absolute bottom-0 left-0 h-0.5 rounded-full bg-orange transition-all duration-300 ease-out",
                        pathname?.includes("dashboard")
                          ? "w-full opacity-100"
                          : "w-0 opacity-0 group-hover:w-full group-hover:opacity-100"
                      )}
                      aria-hidden
                    />
                  </Link>
                  <Button
                    onClick={handleLogout}
                    variant="outline"
                    size="sm"
                    className={cn(loginBtnClass, "border-white/40 text-white hover:text-white")}
                  >
                    Logout
                  </Button>
                </div>
              ) : (
                <div className="ml-2 flex items-center gap-3 pl-2 lg:ml-4 lg:gap-4 lg:pl-4">
                  <Link href="/login">
                    <Button size="sm" variant="outline" className={loginBtnClass}>
                      Login
                    </Button>
                  </Link>
                  <Link href="/signup">
                    <Button size="sm" className={signupBtnClass}>
                      Sign Up
                    </Button>
                  </Link>
                </div>
              )}
            </nav>

            <button
              type="button"
              className={cn(
                "rounded-lg p-2 text-white transition-colors duration-300 hover:bg-white/10 md:hidden",
                glassNavText
              )}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-expanded={isMenuOpen}
              aria-label="Toggle menu"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          {isMenuOpen && (
            <div className="relative border-t border-white/20 md:hidden">
              <NavGlassTintLayers />
              <div className="relative z-10 flex flex-col gap-1 py-4">
                {[
                  { href: "/", label: "Home" },
                  { href: "/grounds", label: "Grounds" },
                  { href: "/about", label: "About" },
                  { href: "/contact", label: "Contact" },
                ].map(({ href, label }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={closeMobile}
                    className={cn(
                      "rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-300",
                      glassNavText,
                      linkActive(href) ? "bg-white/10 text-orange" : "text-white/90 hover:bg-white/5 hover:text-orange"
                    )}
                  >
                    {label}
                  </Link>
                ))}
                {user ? (
                  <>
                    <Link
                      href={dashboardHref}
                      onClick={closeMobile}
                      className={cn(
                        "rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-300",
                        glassNavText,
                        pathname?.includes("dashboard")
                          ? "bg-white/10 text-orange"
                          : "text-white/90 hover:bg-white/5 hover:text-orange"
                      )}
                    >
                      Dashboard
                    </Link>
                    <Button
                      onClick={() => {
                        handleLogout()
                        closeMobile()
                      }}
                      variant="outline"
                      size="sm"
                      className={cn(loginBtnClass, "mt-2 w-full border-white/40")}
                    >
                      Logout
                    </Button>
                  </>
                ) : (
                  <div className="mt-3 flex flex-col gap-3">
                    <Link href="/login" onClick={closeMobile}>
                      <Button variant="outline" size="sm" className={cn(loginBtnClass, "w-full")}>
                        Login
                      </Button>
                    </Link>
                    <Link href="/signup" onClick={closeMobile}>
                      <Button size="sm" className={cn(signupBtnClass, "w-full")}>
                        Sign Up
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
