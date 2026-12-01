"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ChevronRight,
  FileText,
  Info,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageCircle,
  Pencil,
  Shield,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ThemeSegmented } from "@/components/ui/theme-toggle"
import { EditProfileModal } from "@/components/profile/edit-profile-modal"
import { dashboardHrefFor } from "@/components/layout/Header"
import { PageTitle } from "@/components/layout/page-title"

const TILE = {
  navy: "bg-navy text-white",
  orange: "bg-orange text-navy",
  green: "bg-accent-green text-white",
  red: "bg-[#ff3b30] text-white",
}

function Row({ href, onClick, icon: Icon, label, destructive = false, tone = "navy" }) {
  const content = (
    <>
      <span className={`flex size-[30px] shrink-0 items-center justify-center rounded-[8px] ${TILE[destructive ? "red" : tone]}`}>
        <Icon className="size-[17px]" aria-hidden />
      </span>
      <span className={destructive ? "flex-1 text-[#d70015] dark:text-[#ff6961]" : "flex-1 text-foreground"}>
        {label}
      </span>
      {!destructive && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
    </>
  )
  const cls = "flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] transition-colors hover:bg-secondary/60"
  return (
    <li>
      {href ? (
        <Link href={href} className={cls}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={cls}>
          {content}
        </button>
      )}
    </li>
  )
}

function Group({ title, children }) {
  return (
    <section>
      {title && <h2 className="mb-2 px-4 text-[13px] font-medium uppercase tracking-wide text-muted-foreground">{title}</h2>}
      <ul className="overflow-hidden rounded-[18px] bg-card shadow-soft [&>li+li]:border-t [&>li+li]:border-border">{children}</ul>
    </section>
  )
}

/** Account hub used by the mobile "Profile" tab: details, appearance, help. */
export default function ProfilePage() {
  const { user, logout, isLoading } = useAuth()
  const router = useRouter()
  const [showEdit, setShowEdit] = useState(false)

  const handleLogout = async () => {
    try {
      await logout()
      router.push("/")
    } catch (error) {
      console.error("Logout failed:", error)
    }
  }

  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase()

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onLogout={logout} />
      <main id="main" className="flex-1 bg-background pb-10 pt-10 md:pb-16 md:pt-9">
        <div className="mx-auto w-full max-w-2xl space-y-7 px-4 md:px-10">
          <PageTitle title="Profile" subtitle="Account, appearance and help" />

          {isLoading ? (
            <div className="flex items-center gap-4 rounded-[20px] bg-card p-5 shadow-soft" aria-busy="true">
              <Skeleton className="size-16 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-56" />
              </div>
            </div>
          ) : user ? (
            <div className="flex items-center gap-4 rounded-[20px] bg-card p-5 shadow-soft">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-navy text-2xl font-semibold text-white dark:bg-white dark:text-navy">
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-semibold text-foreground">{user.name || "Your account"}</p>
                <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                <span className="mt-1.5 inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold capitalize text-foreground">
                  {user.role}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-[20px] bg-card p-6 text-center shadow-soft">
              <p className="text-lg font-semibold text-foreground">Sign in to book and track your games</p>
              <p className="mt-1 text-sm text-muted-foreground">Save favourites, manage bookings and chat with owners.</p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Button asChild>
                  <Link href="/login">Log in</Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/signup">Create account</Link>
                </Button>
              </div>
            </div>
          )}

          {user && (
            <Group title="Account">
              <Row onClick={() => setShowEdit(true)} icon={Pencil} label="Edit profile" />
              <Row href={dashboardHrefFor(user)} icon={LayoutDashboard} label="Dashboard" tone="orange" />
              {(user.role === "player" || user.role === "owner") && (
                <Row href="/messages" icon={MessageCircle} label="Messages" tone="green" />
              )}
            </Group>
          )}

          <section>
            <h2 className="mb-2 px-4 text-[13px] font-medium uppercase tracking-wide text-muted-foreground">Appearance</h2>
            <div className="rounded-[20px] bg-card p-3 shadow-soft">
              <ThemeSegmented />
            </div>
          </section>

          <Group title="Help & info">
            <Row href="/about" icon={Info} label="About SportBook" />
            <Row href="/contact" icon={Mail} label="Contact us" tone="orange" />
            <Row href="/terms" icon={FileText} label="Terms of Service" />
            <Row href="/privacy" icon={Shield} label="Privacy Policy" tone="orange" />
          </Group>

          {user && (
            <Group>
              <Row onClick={handleLogout} icon={LogOut} label="Log out" destructive />
            </Group>
          )}
        </div>
      </main>
      <Footer />

      {showEdit && user && <EditProfileModal user={user} onClose={() => setShowEdit(false)} />}
    </div>
  )
}
