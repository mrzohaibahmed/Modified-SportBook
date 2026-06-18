import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getPeakHourScores } from "@/lib/recommendation/slot-recommender";
import Ground from "@/models/Ground";
import User from "@/models/User";

export const dynamic = "force-dynamic";

const WEATHER_API_KEY = process.env.WEATHER_API_KEY;

async function fetchLahoreWeather() {
  if (!WEATHER_API_KEY) {
    console.warn("WEATHER_API_KEY not configured. Using fallback weather.");
    return { temp: 28, main: "Clear" }; // reasonable default for demo
  }

  try {
    // OpenWeatherMap current weather for Lahore, PK (metric units)
    const url = `https://api.openweathermap.org/data/2.5/weather?q=Lahore,PK&units=metric&appid=${WEATHER_API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) {
      console.warn("Weather API error:", await res.text());
      return { temp: 28, main: "Clear" };
    }
    const data = await res.json();
    return {
      temp: data.main?.temp ?? 28,
      main: data.weather?.[0]?.main ?? "Clear",
    };
  } catch (e) {
    console.error("Weather fetch failed:", e);
    return { temp: 28, main: "Clear" };
  }
}


const PEAK_SURGE_MAX = 0.25;

function computeDynamicPrice(basePrice, weather, peakScores, now = new Date()) {
  let multiplier = 1.0;
  const hour = now.getHours();
  const day = now.getDay(); // 0 = Sunday, 6 = Saturday
  const isWeekend = day === 0 || day === 6;
  const isWeekday = !isWeekend;
  const temp = weather.temp;
  const main = (weather.main || "").trim().toLowerCase();

  const factors = [];

  // ——— Price increase rules ———

  // Rule 1: Weekend increase (Sat or Sun)
  if (isWeekend) {
    multiplier += 0.2;
    factors.push("Weekend +20%");
  }

  // Rule 2: Platform-wide peak demand (last 30 days of bookings)
  const peakKey = `${String(hour).padStart(2, "0")}:00`;
  const peakScore = peakScores[peakKey] ?? 0.2;
  if (peakScore >= 0.5) {
    const peakSurge = Math.round(peakScore * PEAK_SURGE_MAX * 100) / 100;
    multiplier += peakSurge;
    factors.push(`Platform peak demand +${Math.round(peakSurge * 100)}%`);
  }

  // Rule 3: Pleasant weather (Clear or Clouds, 18–32°C)
  if (
    (main === "clear" || main === "clouds") &&
    temp >= 18 &&
    temp <= 32
  ) {
    multiplier += 0.1;
    factors.push("Pleasant weather +10%");
  }

  // Rule 4: Cloudy bonus (Clouds, temp < 30°C)
  if (main === "clouds" && temp < 30) {
    multiplier += 0.05;
    factors.push("Cloudy bonus +5%");
  }

  // ——— Price decrease rules ———

  // Rule 5: Extreme heat (≥35°C, 11:00 AM – 5:00 PM)
  if (temp >= 35 && hour >= 11 && hour <= 17) {
    multiplier -= 0.2;
    factors.push("Extreme heat -20%");
  }

  // Rule 6: Very extreme heat (≥40°C, any time)
  if (temp >= 40) {
    multiplier -= 0.3;
    factors.push("Very extreme heat -30%");
  }

  // Rule 7: Rain / Storm
  if (["rain", "drizzle", "thunderstorm"].includes(main)) {
    multiplier -= 0.25;
    factors.push("Rain/Storm -25%");
  }

  // Rule 8: Late night discount (12:00 AM – 6:00 AM, weekdays only)
  if (isWeekday && hour >= 0 && hour < 6) {
    multiplier -= 0.2;
    factors.push("Late night (weekday) -20%");
  }

  // Clamp: min 0.6 (max 40% off), max 1.8 (max 80% increase)
  multiplier = Math.max(0.6, Math.min(1.8, multiplier));

  const dynamicPrice = Math.round(basePrice * multiplier * 100) / 100;

  return { dynamicPrice, multiplier, factors };
}

// GET /api/pricing/ground?groundId=<id>
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const groundId = searchParams.get("groundId");

    if (!groundId) {
      return NextResponse.json(
        { message: "groundId is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const ground = await Ground.findById(groundId).lean();
    if (!ground) {
      return NextResponse.json(
        { message: "Ground not found" },
        { status: 404 }
      );
    }

    const owner = await User.findOne({ uid: ground.ownerId }).lean();
    const basePrice = ground.pricePerHour;

    // If owner has not enabled dynamic pricing, just return base price
    if (!owner || !owner.dynamicPricingEnabled) {
      return NextResponse.json(
        {
          groundId,
          isDynamic: false,
          pricePerHour: basePrice,
        },
        { status: 200 }
      );
    }

    const [weather, peakScores] = await Promise.all([
      fetchLahoreWeather(),
      getPeakHourScores(),
    ]);
    const { dynamicPrice, multiplier, factors } = computeDynamicPrice(
      basePrice,
      weather,
      peakScores
    );

    return NextResponse.json(
      {
        groundId,
        isDynamic: true,
        basePrice,
        pricePerHour: dynamicPrice,
        multiplier,
        weather,
        factors,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error computing dynamic pricing:", error);
    return NextResponse.json(
      { message: "Failed to compute pricing", error: error.message },
      { status: 500 }
    );
  }
}

