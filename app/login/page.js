"use client"

import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { LoginForm } from "@/components/auth/login-form"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"

export default function LoginPage() {
  const { login, user } = useAuth()
  const router = useRouter()

  const handleLogin = async (credentials) => {
    try {
      // 1️⃣ Log in the user using Firebase Auth
      const firebaseUser = await login(credentials)

      // 2️⃣ Fetch the user’s full record from MongoDB
      const response = await fetch(`/api/users/${firebaseUser.uid}`)
      if (!response.ok) throw new Error("Failed to fetch user data from database")

      const userData = await response.json()

      // 3️⃣ Store role and user info locally for quick access
      localStorage.setItem("userRole", userData.role)
      localStorage.setItem("sportbook_user", JSON.stringify(userData))

      // 4️⃣ Redirect to appropriate dashboard
      router.push(userData.role === "owner" ? "/owner-dashboard" : "/player-dashboard")
    } catch (error) {
      console.error("Login failed:", error)
      alert("Login failed. Please try again.")
    }
  }

  // 5️⃣ Redirect if already logged in
  if (user) {
    router.push(user.role === "owner" ? "/owner-dashboard" : "/player-dashboard")
    return null
  }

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
