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

function Row({ href, onClick, icon: Icon, label, destructive = false }) {
  const content = (
    <>
      <span
        className={
          destructive
            ? "flex size-9 items-center justify-center rounded-xl bg-red-500/10 text-red-600 dark:text-red-400"
            : "flex size-9 items-center justify-center rounded-xl bg-secondary text-foreground"
        }
      >
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className={destructive ? "flex-1 font-medium text-red-600 dark:text-red-400" : "flex-1 font-medium text-foreground"}>
        {label}
      </span>
      {!destructive && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
    </>
  )
  const cls = "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary/60"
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
      {title && <h2 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">{title}</h2>}
      <ul className="divide-y divide-border overflow-hidden rounded-3xl bg-card shadow-soft">{children}</ul>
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
      <main id="main" className="flex-1 bg-surface pb-16 pt-8 sm:pt-12">
        <div className="container max-w-2xl space-y-8">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">Profile</h1>

          {isLoading ? (
            <div className="flex items-center gap-4 rounded-3xl bg-card p-5 shadow-soft" aria-busy="true">
              <Skeleton className="size-16 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-56" />
              </div>
            </div>
          ) : user ? (
            <div className="flex items-center gap-4 rounded-3xl bg-card p-5 shadow-soft">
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
            <div className="rounded-3xl bg-card p-6 text-center shadow-soft">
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
              <Row href={dashboardHrefFor(user)} icon={LayoutDashboard} label="Dashboard" />
              {(user.role === "player" || user.role === "owner") && (
                <Row href="/messages" icon={MessageCircle} label="Messages" />
              )}
            </Group>
          )}

          <section>
            <h2 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">Appearance</h2>
            <div className="rounded-3xl bg-card p-3 shadow-soft">
              <ThemeSegmented />
            </div>
          </section>

          <Group title="Help & info">
            <Row href="/about" icon={Info} label="About SportBook" />
            <Row href="/contact" icon={Mail} label="Contact us" />
            <Row href="/terms" icon={FileText} label="Terms of Service" />
            <Row href="/privacy" icon={Shield} label="Privacy Policy" />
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
