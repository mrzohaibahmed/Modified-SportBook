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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="bg-navy text-white rounded-t-lg">
          <CardTitle className="text-xl">Edit Profile</CardTitle>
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
              <p className="mt-1 p-3 bg-gray-100 rounded-md text-sm text-gray-700 break-all">
                {user?.email || "—"}
              </p>
              <p className="text-xs text-gray-500 mt-1">Email cannot be changed here.</p>
            </div>

            <div>
              <Label>Account Type</Label>
              <div className="mt-1 p-3 bg-gray-100 rounded-md">
                <span className="capitalize font-medium text-navy">{user?.role}</span>
              </div>
            </div>

            <div className="flex gap-4 pt-4">
              <Button
                type="submit"
                className="flex-1 bg-orange hover:bg-orange/90 text-white"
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
                className="mt-3 w-full border-red-200 bg-white text-red-600 hover:bg-red-50"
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
