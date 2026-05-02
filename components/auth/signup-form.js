"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Eye, EyeOff } from "lucide-react"
import { mapAuthError } from "@/lib/mapAuthError"
import { showError } from "@/lib/toast"

export function SignupForm({ onSignup }) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "player",
  })
  const [errors, setErrors] = useState({ name: "", email: "", password: "", confirmPassword: "", general: "" })
  const [verificationNotice, setVerificationNotice] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const isEmailFormatValid = (email) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim())

  const getPasswordChecklist = (password) => {
    const p = String(password || "")
    return [
      { id: "len", label: "At least 6 characters", ok: p.length >= 6 },
      { id: "lower", label: "1 lowercase letter (a-z)", ok: /[a-z]/.test(p) },
      { id: "upper", label: "1 uppercase letter (A-Z)", ok: /[A-Z]/.test(p) },
      { id: "special", label: "1 special character (e.g. !@#$)", ok: /[^A-Za-z0-9]/.test(p) },
    ]
  }

  const getPasswordMissingLabels = (password) => {
    return getPasswordChecklist(password)
      .filter((r) => !r.ok)
      .map((r) => r.label)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()

    const next = { name: "", email: "", password: "", confirmPassword: "", general: "" }
    if (!formData.name.trim()) next.name = "This field is required"
    if (!formData.email.trim()) next.email = "This field is required"
    else if (!isEmailFormatValid(formData.email)) next.email = "Invalid email format"
    if (!formData.password.trim()) next.password = "Password is required"
    if (!formData.confirmPassword.trim()) next.confirmPassword = "This field is required"
    if (formData.password && formData.password.length < 8) next.password = "Password should be at least 8 characters"
    if (formData.password !== formData.confirmPassword) next.confirmPassword = "Passwords do not match"

    if (next.name || next.email || next.password || next.confirmPassword) {
      setErrors(next)
      return
    }

    setErrors({ name: "", email: "", password: "", confirmPassword: "", general: "" })
    setVerificationNotice("")
    setLoading(true)
    try {
      const result = await onSignup({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: formData.role,
      })
      if (result?.verificationSent) {
        setVerificationNotice(
          "A verification email has been sent to your inbox. Please open it and verify your email before logging in."
        )
        setFormData((p) => ({ ...p, password: "", confirmPassword: "" }))
      }
    } catch (err) {
      const mapped = mapAuthError(err, "signup")
      setErrors({ name: "", email: "", password: "", confirmPassword: "", general: "", ...mapped })
      // Only toast unexpected/general failures. Password/email errors should be shown inline.
      if (mapped?.general && !mapped?.password && !mapped?.email && !mapped?.confirmPassword && !mapped?.name) {
        showError(mapped.general)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto gap-0 py-0 overflow-hidden rounded-xl border shadow-sm">
      <CardHeader className="space-y-1 bg-navy px-5 py-4 text-white sm:px-6 sm:py-4">
        <CardTitle className="text-center text-xl font-semibold sm:text-2xl">Sign Up</CardTitle>
        <CardDescription className="text-center text-sm text-gray-200">
          Create your account to get started
        </CardDescription>
      </CardHeader>
      <CardContent className="px-5 py-5 sm:px-6">
        {verificationNotice && (
          <div
            className="mb-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-navy"
            role="status"
          >
            <p className="font-medium text-navy">{verificationNotice}</p>
            <p className="mt-2 text-gray-700">
              After verifying, you can{" "}
              <Link href="/login" className="font-medium text-orange hover:underline" prefetch={true}>
                go to the login page
              </Link>
              .
            </p>
          </div>
        )}
        <form onSubmit={handleSubmit} noValidate autoComplete="off" className="space-y-3.5">
          <div>
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              type="text"
              name="name"
              autoComplete="off"
              minLength={2}
              maxLength={60}
              value={formData.name}
              onChange={(e) => {
                setFormData({ ...formData, name: e.target.value })
                setErrors((p) => ({ ...p, name: "", general: "" }))
                setVerificationNotice("")
              }}
              required
              className={`mt-1 ${errors.name ? "border-red-500 focus-visible:ring-red-500" : ""}`}
            />
            {errors.name && <p className="mt-1.5 text-[11px] leading-4 text-red-600">{errors.name}</p>}
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              name="email"
              autoComplete="off"
              value={formData.email}
              onChange={(e) => {
                setFormData({ ...formData, email: e.target.value })
                setErrors((p) => ({ ...p, email: "", general: "" }))
                setVerificationNotice("")
              }}
              required
              className={`mt-1 ${errors.email ? "border-red-500 focus-visible:ring-red-500" : ""}`}
            />
            {errors.email && <p className="mt-1.5 text-[11px] leading-4 text-red-600">{errors.email}</p>}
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
            {errors.password && <p className="mt-1.5 text-[11px] leading-4 text-red-600">{errors.password}</p>}
            {!errors.password && formData.password && (
              (() => {
                const missing = getPasswordMissingLabels(formData.password)
                if (missing.length === 0) return null
                return (
                  <p className="mt-1.5 text-[11px] leading-4 text-red-600">
                    Weak password. Add: {missing.join(", ")}.
                  </p>
                )
              })()
            )}
          </div>

          <div>
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <div className="relative mt-1">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                name="confirmPassword"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                value={formData.confirmPassword}
                onChange={(e) => {
                  setFormData({ ...formData, confirmPassword: e.target.value })
                  setErrors((p) => ({ ...p, confirmPassword: "", general: "" }))
                }}
                required
                className={`pr-10 ${errors.confirmPassword ? "border-red-500 focus-visible:ring-red-500" : ""}`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((s) => !s)}
                className="absolute inset-y-0 right-0 px-3 text-gray-500 hover:text-gray-700"
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="mt-1.5 text-[11px] leading-4 text-red-600">{errors.confirmPassword}</p>
            )}
          </div>

          <div>
            <Label className="text-base font-medium">I am a:</Label>
            <RadioGroup
              value={formData.role}
              onValueChange={(value) => setFormData({ ...formData, role: value })}
              className="mt-2"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="player" id="player" />
                <Label htmlFor="player">Player/User</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="owner" id="owner" />
                <Label htmlFor="owner">Ground Owner</Label>
              </div>
            </RadioGroup>
          </div>

          <Button
            type="submit"
            disabled={loading || !!verificationNotice}
            className="w-full bg-orange hover:bg-orange/90 text-white flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {loading ? (
              <>
                <span
                  className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                  aria-hidden
                />
                Creating account...
              </>
            ) : (
              "Sign Up"
            )}
          </Button>
          {errors.general && <p className="text-red-500 text-xs mt-2 text-center">{errors.general}</p>}

          <p className="mt-4 text-center text-sm text-gray-600">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-orange hover:underline" prefetch={true}>
              Log in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
