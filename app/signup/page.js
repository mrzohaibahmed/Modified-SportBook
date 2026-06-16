"use client"

import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { SignupForm } from "@/components/auth/signup-form"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import { showSuccess } from "@/lib/toast"

export default function SignupPage() {
  const { signup } = useAuth()
  const router = useRouter()

  const getDashboardRouteForRole = (role) => {
    if (role === "admin") return "/admin-dashboard"
    if (role === "owner") return "/owner-dashboard"
    return "/player-dashboard"
  }

  const handleSignup = async (userData) => {
    // 1️⃣ Create user in Firebase and send verification email (or throw)
    const result = await signup(userData)

    // 2️⃣ Verification flow: inline message is shown on the form — no redirect yet
    if (result?.verificationSent) {
      return result
    }

    // Fallback: if somehow verification wasn't required, proceed to dashboard
    const role = result?.role || userData.role || "player"
    showSuccess("Account created successfully")
    router.push(getDashboardRouteForRole(role))
    return result
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center bg-muted-gray pt-28 pb-12 sm:pt-[7.25rem] sm:pb-12">
        <SignupForm onSignup={handleSignup} />
      </main>
      <Footer />
    </div>
  )
}
