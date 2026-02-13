"use client"

import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { LoginForm } from "@/components/auth/login-form"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { useEffect } from "react"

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

      // 2️⃣ Redirect to appropriate dashboard (including admin)
      router.push(getDashboardRouteForRole(loggedInUser.role))
    } catch (error) {
      console.error("Login failed:", error)
      alert("Login failed. Please try again.")
    }
  }

  // 3️⃣ Redirect if already logged in (run in effect to avoid React warnings)
  useEffect(() => {
    if (user) {
      router.push(getDashboardRouteForRole(user.role))
    }
  }, [user, router])

  if (user) return null

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center py-12 bg-muted-gray">
        <LoginForm onLogin={handleLogin} />
      </main>
      <Footer />
    </div>
  )
}
