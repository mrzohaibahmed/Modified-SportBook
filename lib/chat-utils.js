export const CHAT_ELIGIBLE_STATUSES = ["confirmed", "completed"]

export function canChatForBookingStatus(status) {
  return CHAT_ELIGIBLE_STATUSES.includes(status)
}

export function formatMessageTime(dateInput) {
  if (!dateInput) return ""
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) return ""
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  if (isToday) {
    return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}
