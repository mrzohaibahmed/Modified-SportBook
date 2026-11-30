"use client"

import { useEffect, useState } from "react"
import { authFetch } from "@/lib/api-client"

/**
 * Unread chat count for the signed-in player or owner, polled from the
 * existing /api/conversations endpoint (same call the dashboards make).
 */
export function useUnreadMessages(user, intervalMs = 30000) {
  const [count, setCount] = useState(0)
  const uid = user?.uid
  const role = user?.role

  useEffect(() => {
    if (!uid || (role !== "player" && role !== "owner")) {
      setCount(0)
      return
    }
    let cancelled = false
    const param = role === "player" ? "playerId" : "ownerId"
    const field = role === "player" ? "playerUnreadCount" : "ownerUnreadCount"

    const load = async () => {
      try {
        const res = await authFetch(`/api/conversations?${param}=${encodeURIComponent(uid)}`)
        if (!res.ok || cancelled) return
        const data = await res.json()
        const total = (Array.isArray(data) ? data : []).reduce((sum, c) => sum + (c[field] || 0), 0)
        if (!cancelled) setCount(total)
      } catch {
        // Badge is best-effort.
      }
    }
    load()
    const id = setInterval(load, intervalMs)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [uid, role, intervalMs])

  return count
}
