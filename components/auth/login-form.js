"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/contexts/auth-context" // Import Auth Context
import { Eye, EyeOff } from "lucide-react"
import { mapAuthError } from "@/lib/mapAuthError"
import { showError } from "@/lib/toast"

export function LoginForm({ onLogin }) {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  })
  const [errors, setErrors] = useState({ email: "", password: "", general: "" })
  const { resetPassword } = useAuth() // Get resetPassword from AuthContext
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const [forgotOpen, setForgotOpen] = useState(false)
  const [resetEmail, setResetEmail] = useState("")
  const [resetError, setResetError] = useState("")
  const [resetSubmitting, setResetSubmitting] = useState(false)

  const isEmailFormatValid = (email) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim())

  const handleSubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()

    const nextErrors = { email: "", password: "", general: "" }
    if (!formData.email.trim()) nextErrors.email = "This field is required"
    else if (!isEmailFormatValid(formData.email)) nextErrors.email = "Invalid email format"
    if (!formData.password.trim()) nextErrors.password = "This field is required"
    else if (formData.password.length < 8) nextErrors.password = "Password should be at least 8 characters"

    if (nextErrors.email || nextErrors.password) {
      setErrors(nextErrors)
      return
    }

    setErrors({ email: "", password: "", general: "" })
    setLoading(true)
    try {
      await onLogin(formData)
    } catch (err) {
      const mapped = mapAuthError(err, "login")
      setErrors({ email: "", password: "", general: "", ...mapped })
      if (mapped?.general) showError(mapped.general)
    } finally {
      setLoading(false)
    }
  }

  const openForgotDialog = () => {
    setResetEmail(formData.email.trim())
    setResetError("")
    setForgotOpen(true)
  }

  const handleForgotDialogChange = (open) => {
    setForgotOpen(open)
    if (!open) {
      setResetError("")
      setResetSubmitting(false)
    }
  }

  const handleSendResetLink = async (e) => {
    e.preventDefault()
    const trimmed = resetEmail.trim()
    if (!trimmed) {
      setResetError("Please enter your email address.")
      return
    }
    if (!isEmailFormatValid(trimmed)) {
      setResetError("Please enter a valid email address.")
      return
    }
    setResetError("")
    setResetSubmitting(true)
    const ok = await resetPassword(trimmed)
    setResetSubmitting(false)
    if (ok) {
      setForgotOpen(false)
      setResetEmail("")
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md gap-0 overflow-hidden rounded-[20px] border-0 py-0 shadow-soft max-sm:overflow-visible max-sm:bg-transparent max-sm:shadow-none">
      <CardHeader className="space-y-2 px-6 pb-2 pt-8 max-sm:px-0 max-sm:pt-0 sm:px-8">
        <CardTitle className="text-center text-3xl font-bold tracking-tight max-sm:text-left max-sm:text-[34px] max-sm:font-extrabold">Login</CardTitle>
        <CardDescription className="text-center text-sm max-sm:text-left max-sm:text-[15px]">
          Welcome back! Please sign in to your account
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6 pb-8 pt-4 max-sm:px-0 sm:px-8">
        <form onSubmit={handleSubmit} noValidate autoComplete="on" className="space-y-3.5">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              name="email"
              autoComplete="username"
              value={formData.email}
              onChange={(e) => {
                setFormData({ ...formData, email: e.target.value })
                setErrors((p) => ({ ...p, email: "", general: "" }))
              }}
              required
              className={`mt-1 ${errors.email ? "border-red-500 focus-visible:ring-red-500" : ""}`}
            />
            {errors.email && <p className="text-red-500 text-sm">{errors.email}</p>}
          </div>

          <div>
            <Label htmlFor="password">Password</Label>
            <div className="relative mt-1">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                value={formData.password}
                onChange={(e) => {
                  setFormData({ ...formData, password: e.target.value })
                  setErrors((p) => ({ ...p, password: "", general: "" }))
                }}
                required
                className={`pr-10 ${errors.password ? "border-red-500 focus-visible:ring-red-500" : ""}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute inset-y-0 right-0 px-3 text-gray-500 hover:text-gray-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password && <p className="text-red-500 text-sm">{errors.password}</p>}
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-orange hover:bg-orange/90 text-white flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {loading ? (
              <>
                <span
                  className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                  aria-hidden
                />
                Processing...
              </>
            ) : (
              "Login"
            )}
          </Button>

          {errors.general && <p className="text-red-500 text-xs mt-2 text-center">{errors.general}</p>}

          <div className="mt-4 space-y-3 text-center text-sm">
            <div>
              <button
                type="button"
                onClick={openForgotDialog}
                disabled={loading}
                className="font-semibold text-foreground underline decoration-orange decoration-2 underline-offset-4 transition-opacity hover:opacity-80 disabled:pointer-events-none disabled:opacity-50"
              >
                Forgot password?
              </button>
            </div>
            <p className="text-gray-600">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="font-semibold text-foreground underline decoration-orange decoration-2 underline-offset-4 hover:opacity-80"
                prefetch={true}
              >
                Sign up
              </Link>
            </p>
          </div>

        </form>

        <Dialog open={forgotOpen} onOpenChange={handleForgotDialogChange}>
          <DialogContent className="gap-4 border-gray-200 sm:max-w-md" showCloseButton>
            <DialogHeader>
              <DialogTitle className="text-navy">Reset your password</DialogTitle>
              <DialogDescription className="text-left text-gray-600">
                Enter the email you use for SportBook. We&apos;ll send you a link to choose a new password.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSendResetLink} className="space-y-3">
              <div>
                <Label htmlFor="reset-email">Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  name="reset-email"
                  autoComplete="email"
                  value={resetEmail}
                  onChange={(e) => {
                    setResetEmail(e.target.value)
                    setResetError("")
                  }}
                  placeholder="you@example.com"
                  className={`mt-1.5 ${resetError ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                  disabled={resetSubmitting}
                  aria-invalid={!!resetError}
                  aria-describedby={resetError ? "reset-email-error" : undefined}
                />
                {resetError && (
                  <p id="reset-email-error" className="mt-1.5 text-sm text-red-600" role="alert">
                    {resetError}
                  </p>
                )}
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-gray-200 text-gray-800 hover:bg-gray-50 hover:text-gray-900 sm:w-auto"
                  onClick={() => handleForgotDialogChange(false)}
                  disabled={resetSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="w-full bg-orange text-white hover:bg-orange/90 sm:w-auto"
                  disabled={resetSubmitting}
                >
                  {resetSubmitting ? (
                    <>
                      <span
                        className="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                        aria-hidden
                      />
                      Sending…
                    </>
                  ) : (
                    "Send reset link"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
