"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/contexts/auth-context"
import { showError } from "@/lib/toast"

export function EditProfileModal({ user, onClose }) {
  const { updateUserName } = useAuth()
  const [formData, setFormData] = useState({ name: user?.name || "" })
  const [saving, setSaving] = useState(false)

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
        </CardContent>
      </Card>
    </div>
  )
}
