// lib/pricing-client.js (browser)

/**
 * Current prices for many grounds in one request.
 * @returns {Promise<Record<string, {isDynamic: boolean, basePrice: number, pricePerHour: number}>>}
 *          an empty object if pricing can't be loaded (callers keep base prices).
 */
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
