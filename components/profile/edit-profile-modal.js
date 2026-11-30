"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/contexts/auth-context"
import { showError, showSuccess } from "@/lib/toast"
import { authFetch } from "@/lib/api-client"
import { useRouter } from "next/navigation"

export function EditProfileModal({ user, onClose }) {
  const { updateUserName, logout } = useAuth()
  const router = useRouter()
  const [formData, setFormData] = useState({ name: user?.name || "" })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleDeleteAccount = async () => {
    const answer = window.prompt(
      "This permanently deletes your account and personal data. Booking and payment records are kept anonymised.\n\nType DELETE to confirm:"
    )
    if (answer !== "DELETE") return
    setDeleting(true)
    try {
      const res = await authFetch(`/api/users/${user.uid}`, { method: "DELETE" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showError(data.message || "Could not delete your account.")
        return
      }
      showSuccess(data.message || "Your account has been deleted.")
      await logout()
      router.push("/")
    } catch (err) {
      showError(err?.message || "Could not delete your account.")
    } finally {
      setDeleting(false)
    }
  }

  useEffect(() => {
    setFormData({ name: user?.name || "" })
  }, [user?.name, user?.uid])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateUserName(formData.name)
      onClose()
    } catch (err) {
      showError(err?.message || "Could not update profile.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <Card className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border-0 shadow-lift" role="dialog" aria-modal="true">
        <CardHeader className="px-6 pt-2">
          <CardTitle className="text-2xl font-bold tracking-tight">Edit Profile</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ name: e.target.value })}
                required
                minLength={2}
                maxLength={60}
                className="mt-1"
                autoComplete="name"
              />
            </div>

            <div>
              <Label>Email</Label>
              <p className="mt-1 break-all rounded-xl bg-secondary p-3 text-sm text-muted-foreground">
                {user?.email || "—"}
              </p>
              <p className="text-xs text-gray-500 mt-1">Email cannot be changed here.</p>
            </div>

            <div>
              <Label>Account Type</Label>
              <div className="mt-1 rounded-xl bg-secondary p-3">
                <span className="capitalize font-medium text-navy">{user?.role}</span>
              </div>
            </div>

            <div className="flex gap-4 pt-4">
              <Button
                type="submit"
                className="flex-1"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save Changes"}
              </Button>
              <Button type="button" variant="outline" onClick={onClose} className="flex-1 bg-transparent" disabled={saving}>
                Cancel
              </Button>
            </div>
          </form>

          {user?.role !== "admin" && (
            <div className="mt-6 border-t border-gray-200 pt-4">
              <p className="text-sm font-medium text-gray-700">Delete account</p>
              <p className="mt-1 text-xs text-gray-500">
                Permanently removes your account and personal data. You must cancel upcoming bookings first.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleDeleteAccount}
                disabled={deleting || saving}
                className="mt-3 w-full text-red-600 hover:bg-red-500/10 dark:text-red-400"
              >
                {deleting ? "Deleting…" : "Delete my account"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
