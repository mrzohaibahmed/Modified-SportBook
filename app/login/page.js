"use client"

import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { LoginForm } from "@/components/auth/login-form"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { useEffect } from "react"
import { showSuccess } from "@/lib/toast"

export default function LoginPage() {
  const { login, user } = useAuth()
  const router = useRouter()

  const getDashboardRouteForRole = (role) => {
    if (role === "admin") return "/admin-dashboard"
    if (role === "owner") return "/owner-dashboard"
    return "/player-dashboard"
  }

  const handleLogin = async (credentials) => {
    try {
      // 1️⃣ Log in the user using Firebase Auth + MongoDB sync (via AuthContext)
      // login() already:
      // - signs in with Firebase
      // - fetches role/details from MongoDB (/api/users/[uid])
      // - updates AuthContext + localStorage
      const loggedInUser = await login(credentials)

      if (!loggedInUser || !loggedInUser.role) return

      showSuccess("Login successful")

      // 2️⃣ Redirect to appropriate dashboard (including admin)
      router.push(getDashboardRouteForRole(loggedInUser.role))
    } catch (error) {
      console.error("Login failed:", error)
      throw error
    }
  }

  // 3️⃣ Redirect if already logged in (run in effect to avoid React warnings)
  useEffect(() => {
    if (user && user.role) {
      router.push(getDashboardRouteForRole(user.role))
    }
  }, [user])

  if (user && user.role) {
    return <p className="text-center mt-10">Redirecting...</p>
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center bg-muted-gray pt-28 pb-12 sm:pt-[7.25rem] sm:pb-12">
        <LoginForm onLogin={handleLogin} />
      </main>
      <Footer />
    </div>
  )
}
