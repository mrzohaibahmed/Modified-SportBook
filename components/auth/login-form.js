"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/contexts/auth-context" // ✅ Import Auth Context

export function LoginForm({ onLogin }) {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  })
  const [message, setMessage] = useState("") // For showing feedback
  const { resetPassword } = useAuth() // ✅ Get resetPassword from AuthContext

  const handleSubmit = (e) => {
    e.preventDefault()
    onLogin(formData)
  }

  const handleForgotPassword = async () => {
    const email = prompt("Enter your email to reset password:")
    if (!email) return
    try {
      await resetPassword(email)
      setMessage("Password reset email sent! Check your inbox.")
    } catch (error) {
      console.error("Password reset failed:", error)
      setMessage("Failed to send reset email. Please check your email address.")
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader className="bg-navy text-white rounded-t-lg">
        <CardTitle className="text-2xl text-center">Login</CardTitle>
        <CardDescription className="text-center text-gray-200">
          Welcome back! Please sign in to your account
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
              className="mt-1"
            />
          </div>

          <Button type="submit" className="w-full bg-orange hover:bg-orange/90 text-white">
            Login
          </Button>

          <div className="text-center mt-4">
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-sm text-blue-600 hover:underline"
            >
              Forgot Password?
            </button>
          </div>

          {message && (
            <p className="text-center text-sm text-gray-700 mt-2">{message}</p>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
