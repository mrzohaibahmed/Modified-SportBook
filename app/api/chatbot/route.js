// app/api/chatbot/route.js

import { NextResponse } from "next/server";
import { detectIntent } from "@/lib/chatbot/intentDetection";
import { generateResponse, findFAQ, getSmartSuggestions } from "@/lib/chatbot/responseGenerator";
import {
  createContext,
  updateContext,
  resolveContextRef,
  serialiseContext,
} from "@/lib/chatbot/contextManager";

import {
  fetchGrounds,
  fetchGroundByName,
  fetchTopGrounds,
  fetchUserBookings,
  fetchUserBookingsByDay,
  fetchNearbyGrounds,
  fetchUserProfile,
} from "@/lib/chatbot/databaseService";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getOptionalToken } from "@/lib/auth/server-auth";

export async function POST(req) {
  try {
    const { allowed, retryAfterSeconds } = await checkRateLimit(req, "chatbot", {
      limit: 30,
      windowMs: 60 * 1000, // 30 messages per minute per IP
    });
    if (!allowed) return rateLimitResponse(retryAfterSeconds);

    const body = await req.json();
    let { message, context: rawContext, userLocation } = body;

    // "My bookings" answers come only from the verified caller. A userId in
    // the body is ignored -- trusting it let anyone read any player's
    // bookings by sending their uid.
    const viewer = await getOptionalToken(req);
    const userId = viewer?.uid || null;

    if (typeof message !== "string") {
      message = "";
    }

    if (!message?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Please type a question first. I can help with grounds, prices, bookings, and booking steps.",
          suggestions: ["Show cricket grounds", "How do I book?", "Recommend a ground"],
        },
        { status: 400 }
      );
    }

    if (message.length > 500) {
      return NextResponse.json(
        {
          success: false,
          message: "Your message is a bit too long. Please keep it under 500 characters and try again.",
          suggestions: ["Show available grounds", "View my bookings", "Contact support"],
        },
        { status: 400 }
      );
    }

    //  FIX: validate location
    if (
      userLocation &&
      (typeof userLocation.lat !== "number" ||
        typeof userLocation.lng !== "number")
    ) {
      userLocation = null;
    }

    const context =
      rawContext && typeof rawContext === "object"
        ? rawContext
        : createContext();

    const intent = detectIntent(message, context);

    let userProfile = null;
    if (userId) {
      userProfile = await fetchUserProfile(userId).catch(() => null);
    }

    if (userProfile?.name && !context.userName) {
      context.userName = userProfile.name;
    }

    let dbResult = { data: null, count: 0, requiresLogin: false };

    if (intent.needsDB) {
      dbResult = await executeDBQuery(intent, userId, context, userLocation);
    }

    let reply;

    const FAQ_OVERRIDE_INTENTS = new Set([
      "platform_info",
      "navigation",
      "troubleshoot",
      "faq",
      "cancel_booking",
      "price_info",
      "availability",
    ]);

    //  FIX: lower threshold
    if (FAQ_OVERRIDE_INTENTS.has(intent.type) && intent.confidence < 50) {
      const faqHit = findFAQ(message);
      if (faqHit) reply = faqHit.answer;
    }

    if (!reply) {
      reply = generateResponse(message, intent, dbResult, context);
    }

    const newContext = updateContext(context, intent, dbResult, {
      userName: userProfile?.name,
    });

    return NextResponse.json({
      success: true,
      message: reply,
      context: serialiseContext(newContext),
      suggestions: getSmartSuggestions(intent, dbResult, newContext),
      meta: {
        intent: intent.type,
        confidence: intent.confidence,
        entities: intent.entities,
      },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      {
        success: false,
        message: "Server error",
        context: createContext(),
        suggestions: ["Try again", "Show available grounds", "Contact support"],
      },
      { status: 500 }
    );
  }
}

//  FIXED dispatcher
async function executeDBQuery(intent, userId, context, userLocation) {
  try {
    const { type, entities } = intent;
    const { sport, groundName, ordinal, scope, dayName } = entities;

    if (type === "context_ref") {
      const { ground } = resolveContextRef(intent, context);
      if (ground) return { data: ground, resolvedGround: ground, count: 1 };

      if (context.lastGround?.name) {
        const result = await fetchGroundByName(context.lastGround.name);
        if (result.data) return result;
      }

      return { data: null, count: 0 };
    }

    if (type === "ground_detail") {
      if (ordinal != null) {
        const list = context.lastGroundList || [];
        if (list[ordinal]) return { data: list[ordinal], count: 1 };
      }

      //  FIX: removed sport fallback
      if (entities.isContextRef && context.lastGround) {
        return { data: context.lastGround, count: 1 };
      }

      const searchName = groundName || context.lastGround?.name || "";
      if (searchName) return await fetchGroundByName(searchName);

      return { data: null, count: 0 };
    }

    if (type === "booking_flow") {
      if (ordinal != null) {
        const list = context.lastGroundList || [];
        if (list[ordinal]) return { data: list[ordinal], count: 1 };
      }

      if (context.lastGround) return { data: context.lastGround, count: 1 };

      if (groundName) {
        return await fetchGroundByName(groundName);
      }

      return { data: null, count: 0, needsGroundSelection: true };
    }

    if (type === "list_grounds") {
      return await fetchGrounds({ sport });
    }

    if (type === "recommend") {
      return await fetchTopGrounds({ sport });
    }

    if (type === "my_bookings") {
      if (!userId) return { requiresLogin: true };
      return await fetchUserBookings(userId, scope);
    }

    if (type === "nearest_grounds") {
      //  FIX: correct check
      if (userLocation?.lat == null || userLocation?.lng == null) {
        return { needsLocation: true };
      }

      return await fetchNearbyGrounds({
        lat: userLocation.lat,
        lng: userLocation.lng,
      });
    }

    if (type === "booking_by_day") {
      if (!userId) return { requiresLogin: true };
      if (!dayName) return { data: null };

      return await fetchUserBookingsByDay(userId, dayName);
    }

    return { data: null };
  } catch (e) {
    console.error("DB error:", e);
    return { data: null, error: e.message };
  }
}

