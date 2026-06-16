/** Title-case a person's name for dashboard heading (e.g. "faizan mustafa" → "Faizan Mustafa") */
export function formatDashboardDisplayName(name) {
  if (!name || !String(name).trim()) return "User"
  return String(name)
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}
