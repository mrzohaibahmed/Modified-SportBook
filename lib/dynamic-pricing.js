import { getPeakHourScores } from "@/lib/recommendation/slot-recommender";
import {
  getLocalDateString,
  getLocalHour,
  getDayOfWeekForYMD,
  parseSlotStartHour,
} from "@/lib/booking-datetime";

const WEATHER_API_KEY = process.env.WEATHER_API_KEY;
const PEAK_SURGE_MAX = 0.25;

// Weather for "Lahore" is identical no matter which ground is being priced,
// so a page that prices many grounds at once (e.g. the grounds browse page,
// which calls this once per ground) previously fired one live OpenWeatherMap
// request per ground. Caching the successful result briefly turns that into
// one real request per cache window; a failed/unconfigured lookup is never
// cached, so it retries on the next call instead of being stuck on a
// transient error for the whole window.
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
let weatherCache = { data: null, expiresAt: 0 };

export function isSameDayBooking(bookingDate) {
  return String(bookingDate || "").trim() === getLocalDateString();
}

export async function fetchLahoreWeather() {
  if (weatherCache.data && Date.now() < weatherCache.expiresAt) {
    return weatherCache.data;
  }

  if (!WEATHER_API_KEY) {
    console.warn("WEATHER_API_KEY not configured. Using fallback weather.");
    return { temp: 28, main: "Clear" };
  }

  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=Lahore,PK&units=metric&appid=${WEATHER_API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) {
      console.warn("Weather API error:", await res.text());
      return { temp: 28, main: "Clear" };
    }
    const data = await res.json();
    const result = {
      temp: data.main?.temp ?? 28,
      main: data.weather?.[0]?.main ?? "Clear",
    };
    weatherCache = { data: result, expiresAt: Date.now() + WEATHER_CACHE_TTL_MS };
    return result;
  } catch (e) {
    console.error("Weather fetch failed:", e);
    return { temp: 28, main: "Clear" };
  }
}

function getDayOfWeekFromYMD(bookingDate) {
  return getDayOfWeekForYMD(bookingDate);
}

/**
 * Dynamic pricing applies only when the owner has it enabled and the booking is same-day.
 * Future dates always use the flat base rate.
 */
export function computeDynamicPrice(
  basePrice,
  weather,
  peakScores,
  bookingDate,
  startTime,
  dynamicPricingEnabled = false
) {
  if (!dynamicPricingEnabled || !isSameDayBooking(bookingDate)) {
    return { dynamicPrice: basePrice, multiplier: 1, factors: [] };
  }

  const hour = startTime != null ? parseSlotStartHour(startTime) : getLocalHour();
  const day = getDayOfWeekFromYMD(bookingDate);
  const isWeekend = day === 0 || day === 6;
  const isWeekday = !isWeekend;
  const temp = weather.temp;
  const main = (weather.main || "").trim().toLowerCase();

  let multiplier = 1.0;
  const factors = [];

  if (isWeekend) {
    multiplier += 0.2;
    factors.push("Weekend +20%");
  }

  const peakKey = `${String(hour).padStart(2, "0")}:00`;
  const peakScore = peakScores[peakKey] ?? 0.2;
  if (peakScore >= 0.5) {
    const peakSurge = Math.round(peakScore * PEAK_SURGE_MAX * 100) / 100;
    multiplier += peakSurge;
    factors.push(`Platform peak demand +${Math.round(peakSurge * 100)}%`);
  }

  if ((main === "clear" || main === "clouds") && temp >= 18 && temp <= 32) {
    multiplier += 0.1;
    factors.push("Pleasant weather +10%");
  }

  if (main === "clouds" && temp < 30) {
    multiplier += 0.05;
    factors.push("Cloudy bonus +5%");
  }

  if (temp >= 35 && hour >= 11 && hour <= 17) {
    multiplier -= 0.2;
    factors.push("Extreme heat -20%");
  }

  if (temp >= 40) {
    multiplier -= 0.3;
    factors.push("Very extreme heat -30%");
  }

  if (["rain", "drizzle", "thunderstorm"].includes(main)) {
    multiplier -= 0.25;
    factors.push("Rain/Storm -25%");
  }

  if (isWeekday && hour >= 0 && hour < 6) {
    multiplier -= 0.2;
    factors.push("Late night (weekday) -20%");
  }

  multiplier = Math.max(0.6, Math.min(1.8, multiplier));
  const dynamicPrice = Math.round(basePrice * multiplier * 100) / 100;

  return { dynamicPrice, multiplier, factors };
}

export function buildSlotPricesForDate(
  basePrice,
  weather,
  peakScores,
  bookingDate,
  dynamicPricingEnabled = false
) {
  const slotPrices = {};
  for (let hour = 0; hour < 24; hour++) {
    const startTime = `${String(hour).padStart(2, "0")}:00`;
    slotPrices[startTime] = computeDynamicPrice(
      basePrice,
      weather,
      peakScores,
      bookingDate,
      startTime,
      dynamicPricingEnabled
    ).dynamicPrice;
  }
  return slotPrices;
}

function parseClockMinutes(time) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(time || "").trim());
  if (!m) return NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59 || (h === 24 && min !== 0)) return NaN;
  return h * 60 + min;
}

/** Hours between two "HH:MM" times on the same day ("24:00" = end of day). */
export function computeItemHours(startTime, endTime) {
  return (parseClockMinutes(endTime) - parseClockMinutes(startTime)) / 60;
}

export async function resolveBookingItemPrices({ basePrice, dynamicPricingEnabled, date, items }) {
  if (!dynamicPricingEnabled || !isSameDayBooking(date)) {
    return items.map((item) => ({ ...item, pricePerHour: basePrice }));
  }

  const [weather, peakScores] = await Promise.all([fetchLahoreWeather(), getPeakHourScores()]);
  return items.map((item) => {
    const { dynamicPrice } = computeDynamicPrice(
      basePrice,
      weather,
      peakScores,
      date,
      item.startTime,
      dynamicPricingEnabled
    );
    return { ...item, pricePerHour: dynamicPrice };
  });
}

/**
 * Total price for priced items. Throws on any item whose duration or price
 * is not a positive finite number, so a malformed slot can never reduce the
 * total (callers should pass slots from normalizeRequestedSlots()).
 */
export function computeItemsTotalPrice(items) {
  let total = 0;
  for (const item of items) {
    const hours = computeItemHours(item.startTime, item.endTime);
    const price = Number(item.pricePerHour);
    if (!Number.isFinite(hours) || hours <= 0 || !Number.isFinite(price) || price <= 0) {
      throw new Error(`Invalid priced slot: ${item.startTime}-${item.endTime} @ ${item.pricePerHour}`);
    }
    total += hours * price;
  }
  return total;
}
