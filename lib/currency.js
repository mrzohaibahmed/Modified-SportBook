const PKR_LOCALE = "en-PK";
const PKR_CURRENCY = "PKR";
const DEFAULT_USD_TO_PKR = 278;

export function getUsdToPkrRate() {
  const raw = process.env.NEXT_PUBLIC_USD_TO_PKR_RATE || process.env.USD_TO_PKR_RATE;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_USD_TO_PKR;
}

export function pkrToUsd(amountPkr) {
  const rate = getUsdToPkrRate();
  return Number(amountPkr || 0) / rate;
}

export function usdToPkr(amountUsd) {
  const rate = getUsdToPkrRate();
  return Number(amountUsd || 0) * rate;
}

export function formatPKR(amount) {
  try {
    return `${Number(amount || 0).toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })} PKR`;
  } catch {
    return `${Number(amount || 0)} PKR`;
  }
}

