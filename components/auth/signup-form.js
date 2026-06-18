"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Eye, EyeOff, Upload, X } from "lucide-react"
import { mapAuthError } from "@/lib/mapAuthError"
import { showError } from "@/lib/toast"

const MAX_CNIC_IMAGE_SIZE = 1.5 * 1024 * 1024 // 1.5 MB
const CNIC_REGEX = /^\d{5}-\d{7}-\d$/
const VALID_NAME_REGEX = /^[\p{L}]+(?:[ '-][\p{L}]+)*$/u

const formatCnic = (value) => {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 13)
  if (digits.length <= 5) return digits
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`
}

export function SignupForm({ onSignup }) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "player",
    cnic: "",
    cnicFrontImage: "",
    cnicBackImage: "",
  })
  const [errors, setErrors] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    cnic: "",
    cnicFrontImage: "",
    cnicBackImage: "",
    general: "",
  })
  const cnicFrontInputRef = useRef(null)
  const cnicBackInputRef = useRef(null)
  const [verificationNotice, setVerificationNotice] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const isEmailFormatValid = (email) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim())

  const getNameValidationError = (name) => {
    const trimmed = String(name || "").trim().replace(/\s+/g, " ")
    if (!trimmed) return "This field is required"
    if (trimmed.length < 2) return "Name must be at least 2 characters"
    if (trimmed.length > 60) return "Name must be at most 60 characters"
    if (!VALID_NAME_REGEX.test(trimmed)) {
      return "Enter a valid name using only letters, spaces, hyphens, or apostrophes"
    }
    return ""
  }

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

  const readImageFile = (file, field) => {
    if (!file.type.startsWith("image/")) {
      setErrors((p) => ({ ...p, [field]: "Please upload a valid image file" }))
      return
    }
    if (file.size > MAX_CNIC_IMAGE_SIZE) {
      setErrors((p) => ({ ...p, [field]: "Image must be smaller than 1.5 MB" }))
      return
    }
    const reader = new FileReader()
    reader.onload = (event) => {
      setFormData((prev) => ({ ...prev, [field]: event.target?.result || "" }))
      setErrors((p) => ({ ...p, [field]: "", general: "" }))
    }
    reader.readAsDataURL(file)
  }

  const handleCnicImageUpload = (e, field, inputRef) => {
    const file = e.target.files?.[0]
    if (file) readImageFile(file, field)
    if (inputRef.current) inputRef.current.value = ""
  }

  const clearCnicImage = (field, inputRef) => {
    setFormData((prev) => ({ ...prev, [field]: "" }))
    setErrors((p) => ({ ...p, [field]: "" }))
    if (inputRef.current) inputRef.current.value = ""
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()

    const next = {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      cnic: "",
      cnicFrontImage: "",
      cnicBackImage: "",
      general: "",
    }
    const nameError = getNameValidationError(formData.name)
    if (nameError) next.name = nameError
    if (!formData.email.trim()) next.email = "This field is required"
    else if (!isEmailFormatValid(formData.email)) next.email = "Invalid email format"
    if (!formData.password.trim()) next.password = "Password is required"
    if (!formData.confirmPassword.trim()) next.confirmPassword = "This field is required"
    if (formData.password && formData.password.length < 8) next.password = "Password should be at least 8 characters"
    if (formData.password !== formData.confirmPassword) next.confirmPassword = "Passwords do not match"

    if (formData.role === "owner") {
      if (!formData.cnic.trim()) next.cnic = "CNIC is required for ground owners"
      else if (!CNIC_REGEX.test(formData.cnic.trim())) next.cnic = "Enter a valid CNIC (e.g. 12345-1234567-1)"
      if (!formData.cnicFrontImage) next.cnicFrontImage = "CNIC front image is required"
      if (!formData.cnicBackImage) next.cnicBackImage = "CNIC back image is required"
    }

    if (
      next.name ||
      next.email ||
      next.password ||
      next.confirmPassword ||
      next.cnic ||
      next.cnicFrontImage ||
      next.cnicBackImage
    ) {
      setErrors(next)
      return
    }

    setErrors({
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      cnic: "",
      cnicFrontImage: "",
      cnicBackImage: "",
      general: "",
    })
    setVerificationNotice("")
    setLoading(true)
    try {
      const signupPayload = {
        name: formData.name.trim().replace(/\s+/g, " "),
        email: formData.email,
        password: formData.password,
        role: formData.role,
      }
      if (formData.role === "owner") {
        signupPayload.cnic = formData.cnic.trim()
        signupPayload.cnicFrontImage = formData.cnicFrontImage
        signupPayload.cnicBackImage = formData.cnicBackImage
      }
      const result = await onSignup(signupPayload)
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
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  role: value,
                  ...(value === "player"
                    ? { cnic: "", cnicFrontImage: "", cnicBackImage: "" }
                    : {}),
                }))
              }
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

          {formData.role === "owner" && (
            <div className="space-y-3.5 rounded-lg border border-orange/20 bg-orange/5 p-4">
              <p className="text-sm font-medium text-navy">Owner Verification</p>

              <div>
                <Label htmlFor="cnic">CNIC Number</Label>
                <Input
                  id="cnic"
                  type="text"
                  name="cnic"
                  placeholder="12345-1234567-1"
                  value={formData.cnic}
                  onChange={(e) => {
                    setFormData({ ...formData, cnic: formatCnic(e.target.value) })
                    setErrors((p) => ({ ...p, cnic: "", general: "" }))
                  }}
                  className={`mt-1 ${errors.cnic ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                />
                {errors.cnic && <p className="mt-1.5 text-[11px] leading-4 text-red-600">{errors.cnic}</p>}
              </div>

              <div>
                <Label>CNIC Front Image</Label>
                <input
                  ref={cnicFrontInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleCnicImageUpload(e, "cnicFrontImage", cnicFrontInputRef)}
                />
                {formData.cnicFrontImage ? (
                  <div className="relative mt-2">
                    <img
                      src={formData.cnicFrontImage}
                      alt="CNIC front"
                      className="h-32 w-full rounded-lg border object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => clearCnicImage("cnicFrontImage", cnicFrontInputRef)}
                      className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                      aria-label="Remove CNIC front image"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => cnicFrontInputRef.current?.click()}
                    className={`mt-2 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-sm text-gray-600 transition-colors hover:border-orange hover:text-navy ${
                      errors.cnicFrontImage ? "border-red-500" : "border-gray-300"
                    }`}
                  >
                    <Upload size={16} />
                    Upload CNIC front side
                  </button>
                )}
                {errors.cnicFrontImage && (
                  <p className="mt-1.5 text-[11px] leading-4 text-red-600">{errors.cnicFrontImage}</p>
                )}
              </div>

              <div>
                <Label>CNIC Back Image</Label>
                <input
                  ref={cnicBackInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleCnicImageUpload(e, "cnicBackImage", cnicBackInputRef)}
                />
                {formData.cnicBackImage ? (
                  <div className="relative mt-2">
                    <img
                      src={formData.cnicBackImage}
                      alt="CNIC back"
                      className="h-32 w-full rounded-lg border object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => clearCnicImage("cnicBackImage", cnicBackInputRef)}
                      className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                      aria-label="Remove CNIC back image"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => cnicBackInputRef.current?.click()}
                    className={`mt-2 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-sm text-gray-600 transition-colors hover:border-orange hover:text-navy ${
                      errors.cnicBackImage ? "border-red-500" : "border-gray-300"
                    }`}
                  >
                    <Upload size={16} />
                    Upload CNIC back side
                  </button>
                )}
                {errors.cnicBackImage && (
                  <p className="mt-1.5 text-[11px] leading-4 text-red-600">{errors.cnicBackImage}</p>
                )}
              </div>
            </div>
          )}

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
