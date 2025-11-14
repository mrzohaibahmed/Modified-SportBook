"use client"

import { useRouter } from "next/navigation"
import { useAuth } from "../../contexts/auth-context"
import { SignupForm } from "@/components/auth/signup-form"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"

export default function SignupPage() {
  const { signup, user } = useAuth()
  const router = useRouter()

  const handleSignup = async (userData) => {
    try {
      // 1️⃣ Create user in Firebase Authentication
      const userCredential = await signup(userData)
      const firebaseUser = userCredential.user

      // 2️⃣ Store user info in MongoDB through your API
      await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          name: userData.name,
          role: userData.role || "player", // default role
        }),
      })

      // 3️⃣ Redirect based on selected role
      router.push(userData.role === "owner" ? "/owner-dashboard" : "/player-dashboard")
    } catch (error) {
      console.error("Signup failed:", error)
      alert("Signup failed. Please try again.")
    }
  }

  // 4️⃣ Redirect if already logged in
  if (user) {
    router.push(user.role === "owner" ? "/owner-dashboard" : "/player-dashboard")
    return null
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
