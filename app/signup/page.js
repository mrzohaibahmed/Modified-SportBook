"use client"

import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { SignupForm } from "@/components/auth/signup-form"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"

export default function SignupPage() {
  const { signup } = useAuth()
  const router = useRouter()

  const getDashboardRouteForRole = (role) => {
    if (role === "admin") return "/admin-dashboard"
    if (role === "owner") return "/owner-dashboard"
    return "/player-dashboard"
  }

  const handleSignup = async (userData) => {
    try {
      // 1️⃣ Create user in Firebase and send verification email
      const result = await signup(userData)

      // 2️⃣ If verification email was sent, redirect to login page
      if (result?.verificationSent) {
        alert(result.message || "Verification email sent! Please check your inbox and verify your email before logging in.")
        router.push("/login")
      } else {
        // Fallback: if somehow verification wasn't required, proceed to dashboard
        const role = result?.role || userData.role || "player"
        router.push(getDashboardRouteForRole(role))
      }
    } catch (error) {
      console.error("Signup failed:", error)
      alert(error.message || "Signup failed. Please try again.")
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center py-12 bg-muted-gray">
        <SignupForm onSignup={handleSignup} />
      </main>
      <Footer />
    </div>
  )
}
