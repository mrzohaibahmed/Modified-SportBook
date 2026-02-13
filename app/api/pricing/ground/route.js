import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import User from "@/models/User";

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

function computeDynamicPrice(basePrice, weather, now = new Date()) {
  let multiplier = 1;
  const hour = now.getHours();
  const day = now.getDay(); // 0 = Sunday, 6 = Saturday
  const isWeekend = day === 0 || day === 6;
  const temp = weather.temp;
  const main = (weather.main || "").toLowerCase();

  const factors = [];

  // Weekend: higher demand
  if (isWeekend) {
    multiplier += 0.2; // +20%
    factors.push("Weekend +20%");
  }

  // Off-peak hours (late night / very early morning): cheaper
  if (hour >= 0 && hour < 6) {
    multiplier += 0.2; // -20%
    factors.push("Off-peak hours -20%");
  }

  // Good playable weather (mild, clear/cloudy)
  if ((main === "clear" || main === "clouds") && temp >= 18 && temp <= 32) {
    multiplier += 0.1; // +10%
    factors.push("Good weather +10%");
  }

  // Very hot daytime (summer midday): increase
  if (temp >= 35 && hour >= 11 && hour <= 17) {
    multiplier += 0.15; // +15%
    factors.push("Hot daytime +15%");
  }

  // If raining or stormy, slightly cheaper
  if (["rain", "drizzle", "thunderstorm"].includes(main)) {
    multiplier -= 0.1; // -10%
    factors.push("Rainy -10%");
  }

  // Clamp multiplier to reasonable range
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

    const weather = await fetchLahoreWeather();
    const { dynamicPrice, multiplier, factors } = computeDynamicPrice(
      basePrice,
      weather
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

