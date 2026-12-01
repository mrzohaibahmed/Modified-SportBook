import Booking from "@/models/Booking";
import Ground from "@/models/Ground";
import Reservation from "@/models/Reservation";
import TimeBlock from "@/models/TimeBlock";
import RecommendationWeight from "@/models/RecommendationWeight";
import { getFirstBookableHourForDate, getLocalDateString, addDaysToYMD } from "@/lib/booking-datetime";
import { createWeatherFetcher } from "@/lib/weather-fetch";

const WEATHER_API_KEY = process.env.WEATHER_API_KEY;
const WEATHER_CITY = process.env.WEATHER_CITY || "Lahore,PK";
// The 5-day forecast is the same for every ground and date, so it is fetched
// once per 10 minutes and shared, with a 2.5s timeout and a 60s memory of
// failures (see lib/weather-fetch.js). It used to be fetched with no timeout
// on every recommendation request.
const forecastWeather = createWeatherFetcher({ label: "Forecast" });

const DEFAULT_WEIGHTS = {
  history: 0.45,
  peak: 0.25,
  weather: 0.2,
  availability: 0.1,
};

const DEFAULT_PEAK_HOURS = {
  "18:00": 1,
  "19:00": 0.95,
  "20:00": 0.9,
  "21:00": 0.8,
  "17:00": 0.7,
  "22:00": 0.6,
};

function normalizeWeights(weights = DEFAULT_WEIGHTS) {
  const safe = {
    history: Number(weights.history) || 0,
    peak: Number(weights.peak) || 0,
    weather: Number(weights.weather) || 0,
    availability: Number(weights.availability) || 0,
  };

  const total = safe.history + safe.peak + safe.weather + safe.availability;
  if (total <= 0) return { ...DEFAULT_WEIGHTS };

  return {
    history: safe.history / total,
    peak: safe.peak / total,
    weather: safe.weather / total,
    availability: safe.availability / total,
  };
}

function toHour(startTime = "") {
  const [hourRaw] = String(startTime).split(":");
  const hour = Number.parseInt(hourRaw, 10);
  return Number.isFinite(hour) ? hour : 0;
}

function clamp(num, min, max) {
  return Math.min(max, Math.max(min, num));
}

function keyFor(startTime, court) {
  return `${startTime}-${court}`;
}


function toLocalDateHour(unixSeconds, timezoneOffsetSeconds = 0) {
  const shifted = new Date((Number(unixSeconds) + Number(timezoneOffsetSeconds)) * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  const hour = String(shifted.getUTCHours()).padStart(2, "0");
  return { date: `${year}-${month}-${day}`, hour };
}

function parseWeatherMap(payload, selectedDate) {
  const byHour = {};
  const rows = Array.isArray(payload?.list) ? payload.list : [];
  if (!rows.length) return byHour;

  const timezoneOffset = Number(payload?.city?.timezone) || 0;
  const hourCandidates = new Map();

  rows.forEach((row) => {
    if (!Number.isFinite(Number(row?.dt))) return;
    const { date, hour } = toLocalDateHour(row.dt, timezoneOffset);
    if (date !== selectedDate) return;

    hourCandidates.set(Number(hour), {
      temperature: Number(row?.main?.temp),
      precipitationProbability: Number.isFinite(Number(row?.pop))
        ? Number(row.pop) * 100
        : 0,
    });
  });

  const candidateHours = Array.from(hourCandidates.keys());
  if (!candidateHours.length) return byHour;

  for (let hour = 0; hour < 24; hour += 1) {
    if (hourCandidates.has(hour)) {
      byHour[`${String(hour).padStart(2, "0")}:00`] = hourCandidates.get(hour);
      continue;
    }

    // Forecast API returns 3-hour buckets. For slot-level scoring, use nearest forecast hour.
    let nearestHour = candidateHours[0];
    let nearestDistance = Math.abs(hour - nearestHour);
    for (let i = 1; i < candidateHours.length; i += 1) {
      const candidate = candidateHours[i];
      const distance = Math.abs(hour - candidate);
      if (distance < nearestDistance) {
        nearestHour = candidate;
        nearestDistance = distance;
      }
    }
    byHour[`${String(hour).padStart(2, "0")}:00`] = hourCandidates.get(nearestHour);
  }

  return byHour;
}

function weatherScoreForSlot(weatherPoint) {
  if (!weatherPoint) return 0.6;

  const temp = Number.isFinite(weatherPoint.temperature) ? weatherPoint.temperature : null;
  const rain = Number.isFinite(weatherPoint.precipitationProbability)
    ? weatherPoint.precipitationProbability
    : 0;

  let score = 1;

  if (temp !== null) {
    if (temp >= 40) score -= 0.45;
    else if (temp >= 35) score -= 0.3;
    else if (temp <= 6) score -= 0.25;
  }

  if (rain >= 60) score -= 0.45;
  else if (rain >= 35) score -= 0.25;

  return clamp(score, 0.05, 1);
}

async function loadWeatherMap(selectedDate) {
  if (!WEATHER_API_KEY) return {};

  try {
    const base = "https://api.openweathermap.org/data/2.5/forecast";
    const params = new URLSearchParams({
      q: WEATHER_CITY,
      units: "metric",
      appid: WEATHER_API_KEY,
    });

    const payload = await forecastWeather.get(`${base}?${params.toString()}`);
    if (!payload) return {};
    return parseWeatherMap(payload, selectedDate);
  } catch {
    return {};
  }
}

async function getActiveWeights() {
  const existing = await RecommendationWeight.findOne({ key: "global-slot-recommendation" })
    .sort({ createdAt: -1 })
    .lean();

  if (existing?.weights) {
    return normalizeWeights(existing.weights);
  }

  return normalizeWeights(DEFAULT_WEIGHTS);
}

// This is a platform-wide "last 30 days" signal, identical no matter which
// ground/slot it's being used to price or rank -- callers that loop over
// many grounds in one page load (e.g. GET /api/pricing/ground, called once
// per ground from the grounds browse page) previously re-ran this
// aggregation over the whole Booking collection every single time. A few
// minutes of staleness is fine for a demand signal like this, so the result
// is cached briefly instead.
const PEAK_HOUR_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let peakHourCache = { data: null, expiresAt: 0 };

export async function getPeakHourScores() {
  if (peakHourCache.data && Date.now() < peakHourCache.expiresAt) {
    return peakHourCache.data;
  }

  const last30Date = addDaysToYMD(getLocalDateString(), -30);

  const rows = await Booking.aggregate([
    {
      $match: {
        status: { $in: ["confirmed", "completed"] },
        date: { $gte: last30Date },
      },
    },
    { $unwind: "$slots" },
    { $group: { _id: "$slots.startTime", count: { $sum: 1 } } },
  ]);

  let result;
  if (!rows.length) {
    result = { ...DEFAULT_PEAK_HOURS };
  } else {
    const max = Math.max(...rows.map((r) => r.count), 1);
    const out = {};
    rows.forEach((row) => {
      out[row._id] = clamp(row.count / max, 0.05, 1);
    });

    Object.entries(DEFAULT_PEAK_HOURS).forEach(([h, val]) => {
      if (!Object.prototype.hasOwnProperty.call(out, h)) out[h] = val;
    });
    result = out;
  }

  peakHourCache = { data: result, expiresAt: Date.now() + PEAK_HOUR_CACHE_TTL_MS };
  return result;
}

async function getUserHistoryMap(playerId) {
  if (!playerId) return {};

  const history = await Booking.find({
    playerId,
    status: { $in: ["confirmed", "completed"] },
  })
    .sort({ date: -1, createdAt: -1 })
    .limit(250)
    .select("slots.startTime")
    .lean();

  const counts = {};
  let total = 0;

  history.forEach((b) => {
    (b.slots || []).forEach((s) => {
      counts[s.startTime] = (counts[s.startTime] || 0) + 1;
      total += 1;
    });
  });

  if (!total) return {};

  const max = Math.max(...Object.values(counts), 1);
  const scoreMap = {};
  Object.entries(counts).forEach(([startTime, count]) => {
    scoreMap[startTime] = clamp(count / max, 0.05, 1);
  });

  return scoreMap;
}

export async function recommendSlotsForGroundDate({ groundId, selectedDate, playerId, topN = 2 }) {
  const ground = await Ground.findById(groundId).lean();
  if (!ground) {
    return {
      slots: [],
      recommendedCount: 0,
      topN,
      weights: normalizeWeights(DEFAULT_WEIGHTS),
      generatedAt: new Date().toISOString(),
    };
  }

  const [bookings, timeBlocks, reservations, weights, peakScores, historyScores, weatherMap] = await Promise.all([
    Booking.find({
      groundId,
      date: selectedDate,
      status: { $in: ["confirmed", "pending"] },
    })
      .select("slots")
      .lean(),
    TimeBlock.find({
      groundId,
      date: selectedDate,
      isActive: true,
    })
      .select("startTime court")
      .lean(),
    Reservation.find({
      groundId,
      date: selectedDate,
      expiresAt: { $gt: new Date() },
    })
      .select("startTime court playerId")
      .lean(),
    getActiveWeights(),
    getPeakHourScores(),
    getUserHistoryMap(playerId),
    loadWeatherMap(selectedDate),
  ]);

  const now = new Date();
  const today = getLocalDateString(now);
  const firstBookableHour = getFirstBookableHourForDate(selectedDate, now);
  const isSelectedDateInPast = selectedDate < today;

  const blockedSet = new Set(timeBlocks.map((t) => keyFor(t.startTime, t.court)));

  const bookedSet = new Set();
  bookings.forEach((b) => {
    (b.slots || []).forEach((s) => {
      bookedSet.add(keyFor(s.startTime, s.court));
    });
  });

  const reservedSet = new Set();
  reservations.forEach((r) => {
    if (!playerId || r.playerId !== playerId) {
      reservedSet.add(keyFor(r.startTime, r.court));
    }
  });

  const slotRows = [];
  const availableRows = [];
  const totalCourts = Math.max(1, Number(ground.numberOfCourts) || 1);

  for (let hour = 0; hour < 24; hour += 1) {
    const startTime = `${String(hour).padStart(2, "0")}:00`;
    const endTime = `${String(hour + 1).padStart(2, "0")}:00`;
    const isPast = isSelectedDateInPast || (selectedDate === today && hour < firstBookableHour);
    let availableCourts = 0;
    for (let court = 1; court <= totalCourts; court += 1) {
      const key = keyFor(startTime, court);
      const courtIsAvailable = !isPast && !blockedSet.has(key) && !bookedSet.has(key) && !reservedSet.has(key);
      if (courtIsAvailable) availableCourts += 1;
    }
    const isAvailable = availableCourts > 0;

    const history = historyScores[startTime] || 0.12;
    const peak = peakScores[startTime] || 0.2;
    const weather = weatherScoreForSlot(weatherMap[startTime]);
    const availability = Number((availableCourts / totalCourts).toFixed(4));

    const raw =
      weights.history * history +
      weights.peak * peak +
      weights.weather * weather +
      weights.availability * availability;

    const score = Math.round(clamp(raw * 100, 0, 100));

    const row = {
      startTime,
      endTime,
      isAvailable,
      availableCourts,
      totalCourts,
      isRecommended: false,
      score,
      factors: {
        history: Number(history.toFixed(4)),
        peak: Number(peak.toFixed(4)),
        weather: Number(weather.toFixed(4)),
        availability,
      },
      reason:
        history >= 0.7
          ? "Strongly aligned with your booking habits"
          : peak >= 0.8
          ? "Popular peak-performance time"
          : weather >= 0.75
          ? "Weather-favorable slot"
          : "Balanced slot based on demand and conditions",
    };

    slotRows.push(row);
    if (isAvailable) availableRows.push(row);
  }

  availableRows
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, topN))
    .forEach((slot) => {
      slot.isRecommended = true;
    });

  return {
    slots: slotRows,
    recommendedCount: slotRows.filter((s) => s.isRecommended).length,
    topN,
    weights,
    generatedAt: new Date().toISOString(),
  };
}

export { DEFAULT_WEIGHTS };
