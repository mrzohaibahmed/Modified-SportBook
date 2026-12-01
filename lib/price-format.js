// lib/price-format.js
//
// Display-only price formatting for the redesigned UI ("PKR 3,500").
// lib/currency.js#formatPKR is left untouched because the server also uses
// it (booking emails, API responses).

export function formatPrice(amount) {
  const n = Math.round(Number(amount) || 0)
  return `PKR ${n.toLocaleString("en-US")}`
}

/** Compact form for tight spaces: 3500 -> "3.5k", 900 -> "900". */
export function formatPriceShort(amount) {
  const n = Number(amount) || 0
  if (n >= 1000) {
    const k = n / 1000
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`
  }
  return String(Math.round(n))
}

/** "7pm", "12am" */
export function formatHourShort(hour) {
  const h = ((Number(hour) % 24) + 24) % 24
  return `${h % 12 || 12}${h < 12 ? "am" : "pm"}`
}
