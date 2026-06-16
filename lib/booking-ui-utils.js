export function bookingStatusBadgeClass(status) {
  switch (status) {
    case "confirmed":
      return "bg-emerald-600 text-white hover:bg-emerald-600"
    case "completed":
      return "bg-emerald-600 text-white hover:bg-emerald-600"
    case "cancelled":
      return "bg-red-600 text-white hover:bg-red-600"
    case "pending":
      return "bg-orange text-white hover:bg-orange"
    default:
      return "bg-gray-500 text-white hover:bg-gray-500"
  }
}

export function formatStatusLabel(status) {
  if (!status) return "Unknown"
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function formatBookingDate(dateStr) {
  if (!dateStr) return "—"
  const parsed = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return dateStr
  return parsed.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function formatBookingId(id) {
  if (!id) return "—"
  const str = String(id)
  return str.length > 10 ? `#${str.slice(-8).toUpperCase()}` : `#${str.toUpperCase()}`
}
