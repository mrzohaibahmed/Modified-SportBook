// lib/pricing-client.js (browser)

/**
 * Current prices for many grounds in one request.
 * @returns {Promise<Record<string, {isDynamic: boolean, basePrice: number, pricePerHour: number}>>}
 *          an empty object if pricing can't be loaded (callers keep base prices).
 */
/**
 * Which grounds can be booked online right now (their owner can receive
 * payments), for many grounds in one request.
 * @returns {Promise<Record<string, boolean|null>>} an empty object if it
 *          can't be loaded (callers then show every ground as bookable;
 *          checkout still re-checks).
 */
export async function fetchPaymentStatuses(groundIds) {
  const ids = [...new Set((groundIds || []).map(String).filter(Boolean))];
  if (ids.length === 0) return {};
  try {
    const res = await fetch(`/api/grounds/payment-status?ids=${encodeURIComponent(ids.join(","))}`);
    if (!res.ok) return {};
    const data = await res.json();
    return data?.statuses || {};
  } catch {
    return {};
  }
}

/** Marks grounds whose owner can't receive payments yet (shows a badge on their card). */
export function withPaymentStatuses(grounds, statuses) {
  return grounds.map((g) => (statuses[g.id] === false ? { ...g, acceptsOnlinePayments: false } : g));
}

export async function fetchBrowsePrices(groundIds) {
  const ids = [...new Set((groundIds || []).map(String).filter(Boolean))];
  if (ids.length === 0) return {};
  try {
    const res = await fetch(`/api/pricing/grounds?ids=${encodeURIComponent(ids.join(","))}`);
    if (!res.ok) return {};
    const data = await res.json();
    return data?.prices || {};
  } catch {
    return {};
  }
}
