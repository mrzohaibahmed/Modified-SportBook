/**
 * lib/chatbot/databaseService.js
 * ════════════════════════════════════════════════════════════════
 * All MongoDB queries for the chatbot.
 * Never import this on the client — server-only.
 *
 * Each function returns a standard shape:
 *   { data: any, count: number, error: string|null, requiresLogin: boolean }
 * ════════════════════════════════════════════════════════════════
 */

import { connectToDatabase } from "@/lib/mongodb";
import Ground   from "@/models/Ground";
import Booking  from "@/models/Booking";
import User     from "@/models/User";
import { similarity } from "./utils.js";

const EMPTY = { data: null, count: 0, error: null, requiresLogin: false };

// ── Ground queries ────────────────────────────────────────────────

/**
 * Fetch a list of active grounds, optionally filtered by sport.
 * Sorted by rating desc.
 */
export async function fetchGrounds({ sport = null, limit = 5 } = {}) {
  await connectToDatabase();
  try {
    const filter = { isActive: true };
    if (sport) filter.sportType = { $regex: sport, $options: "i" };

    const grounds = await Ground.find(filter)
      .sort({ rating: -1, createdAt: -1 })
      .limit(limit)
      .lean();

    return { ...EMPTY, data: grounds, count: grounds.length };
  } catch (e) {
    console.error("[ChatbotDB] fetchGrounds:", e.message);
    return { ...EMPTY, error: e.message };
  }
}

/**
 * Fetch a single ground by name using multi-strategy matching:
 *  1. Exact match
 *  2. Partial regex (all keywords must appear)
 *  3. Partial regex (any keyword)
 *  4. Fuzzy Levenshtein across all grounds
 */
export async function fetchGroundByName(name) {
  if (!name || name.length < 2) return { ...EMPTY };
  await connectToDatabase();

  try {
    const keywords = name.toLowerCase().split(/\s+/).filter((k) => k.length >= 2);

    // Strategy 1: all keywords present (AND regex)
    const andPattern = keywords.map((k) => `(?=.*${k})`).join("");
    let ground = await Ground.findOne({
      name:     { $regex: andPattern, $options: "i" },
      isActive: true,
    }).lean();
    if (ground) return { ...EMPTY, data: ground, count: 1 };

    // Strategy 2: any keyword present (OR regex)
    if (keywords.length > 1) {
      const orPattern = keywords.join("|");
      const candidates = await Ground.find({
        name:     { $regex: orPattern, $options: "i" },
        isActive: true,
      }).lean();
      if (candidates.length === 1) return { ...EMPTY, data: candidates[0], count: 1 };

      // Strategy 3: highest keyword coverage
      if (candidates.length > 1) {
        let best = null, bestScore = 0;
        for (const g of candidates) {
          const score = keywords.filter((k) => g.name.toLowerCase().includes(k)).length;
          if (score > bestScore) { bestScore = score; best = g; }
        }
        if (best) return { ...EMPTY, data: best, count: 1 };
      }
    }

    // Strategy 4: fuzzy across all grounds
    const all = await Ground.find({ isActive: true })
  .limit(50)
  .lean();
    let bestGround = null, bestSim = 0;
    for (const g of all) {
      const sim = similarity(name.toLowerCase(), g.name.toLowerCase());
      if (sim > bestSim) { bestSim = sim; bestGround = g; }
    }
    if (bestSim >= 0.55 && bestGround) {
      return { ...EMPTY, data: bestGround, count: 1 };
    }

    return { ...EMPTY };
  } catch (e) {
    console.error("[ChatbotDB] fetchGroundByName:", e.message);
    return { ...EMPTY, error: e.message };
  }
}

/**
 * Top-rated grounds (for recommendations).
 * Optionally filtered by sport.
 */
export async function fetchTopGrounds({ sport = null, limit = 5 } = {}) {
  await connectToDatabase();
  try {
    const filter = { isActive: true, rating: { $gt: 0 } };
    if (sport) filter.sportType = { $regex: sport, $options: "i" };

    let grounds = await Ground.find(filter)
      .sort({ rating: -1 })
      .limit(limit)
      .lean();

    // If no rated grounds, fall back to all
    if (grounds.length === 0) {
      grounds = await Ground.find({ isActive: true })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
    }

    return { ...EMPTY, data: grounds, count: grounds.length };
  } catch (e) {
    console.error("[ChatbotDB] fetchTopGrounds:", e.message);
    return { ...EMPTY, error: e.message };
  }
}

// ── Booking queries ───────────────────────────────────────────────

/**
 * Fetch bookings for a specific player.
 *
 * @param {string} playerId  — Firebase UID
 * @param {string} scope     — "past" | "future" | "all"
 */
export async function fetchUserBookings(playerId, scope = "all") {
  if (!playerId) return { ...EMPTY, requiresLogin: true };
  await connectToDatabase();

  try {
    const today  = new Date().toISOString().split("T")[0];
    const filter = { playerId, status: { $nin: ["cancelled"] } };

    if (scope === "past")   filter.date = { $lt: today };
    if (scope === "future") filter.date = { $gte: today };

    const bookings = await Booking.find(filter)
      .sort({ date: scope === "past" ? -1 : 1 })
      .limit(8)
      .lean();

    return { ...EMPTY, data: bookings, count: bookings.length };
  } catch (e) {
    console.error("[ChatbotDB] fetchUserBookings:", e.message);
    return { ...EMPTY, error: e.message };
  }
}

/**
 * Fetch grounds near a given lat/lng coordinate.
 * Uses Haversine formula to calculate distances.
 *
 * @param {number} lat       — user latitude
 * @param {number} lng       — user longitude
 * @param {number} radiusKm  — search radius in km (default 20)
 * @param {number} limit     — max results
 */
export async function fetchNearbyGrounds({ lat, lng, radiusKm = 20, limit = 5 } = {}) {
  if (!lat || !lng) return { ...EMPTY, error: "Location not provided" };
  await connectToDatabase();

  try {
    // Fetch all active grounds that have coordinates
    const grounds = await Ground.find({
      isActive: true,
      latitude:  { $exists: true, $ne: null },
      longitude: { $exists: true, $ne: null },
    }).lean();

    if (grounds.length === 0) return { ...EMPTY };

    // Haversine distance calculation
    function haversineKm(lat1, lon1, lat2, lon2) {
      const R = 6371;
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) ** 2;
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    // Attach distance and filter by radius
    const withDistance = grounds
      .map((g) => ({
        ...g,
        distanceKm: haversineKm(lat, lng, g.latitude, g.longitude),
      }))
      .filter((g) => g.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit);

    return { ...EMPTY, data: withDistance, count: withDistance.length };
  } catch (e) {
    console.error("[ChatbotDB] fetchNearbyGrounds:", e.message);
    return { ...EMPTY, error: e.message };
  }
}

/**
 * Fetch user bookings for a specific day of the week.
 *
 * @param {string} playerId   — Firebase UID
 * @param {string} dayName    — "friday", "monday", etc.
 */
export async function fetchUserBookingsByDay(playerId, dayName) {
  if (!playerId) return { ...EMPTY, requiresLogin: true };
  if (!dayName)  return { ...EMPTY };
  await connectToDatabase();

  try {
    // Build list of upcoming dates (next 60 days) that match dayName
    const DAY_NAMES = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
    const targetIdx = DAY_NAMES.indexOf(dayName.toLowerCase());
    if (targetIdx === -1) return { ...EMPTY };

    const today = new Date();
    const matchingDates = [];
    for (let i = 0; i < 60; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      if (d.getDay() === targetIdx) {
        matchingDates.push(d.toISOString().split("T")[0]);
      }
    }
    // Also include past occurrences (last 30 days)
    for (let i = 1; i <= 30; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      if (d.getDay() === targetIdx) {
        matchingDates.push(d.toISOString().split("T")[0]);
      }
    }

    const bookings = await Booking.find({
      playerId,
      date:   { $in: matchingDates },
      status: { $nin: ["cancelled"] },
    })
      .sort({ date: 1 })
      .limit(10)
      .lean();

    return { ...EMPTY, data: bookings, count: bookings.length, dayName };
  } catch (e) {
    console.error("[ChatbotDB] fetchUserBookingsByDay:", e.message);
    return { ...EMPTY, error: e.message };
  }
}

/**
 * Count total active grounds (optionally by sport).
 */
export async function countGrounds(sport = null) {
  await connectToDatabase();
  try {
    const filter = { isActive: true };
    if (sport) filter.sportType = { $regex: sport, $options: "i" };
    const count = await Ground.countDocuments(filter);
    return { ...EMPTY, count };
  } catch (e) {
    return { ...EMPTY, error: e.message };
  }
}

/**
 * Fetch user profile for personalisation.
 */
export async function fetchUserProfile(uid) {
  if (!uid) return null;
  await connectToDatabase();
  try {
    return await User.findOne({ uid }).lean();
  } catch {
    return null;
  }
}