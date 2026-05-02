/**
 * lib/chatbot/contextManager.js
 * 
 * Conversation Context Manager
 *
 * What it tracks:
 *  - lastIntent         : what the user wanted last turn
 *  - lastGroundList     : list of grounds shown (for "first one" refs)
 *  - lastGround         : single ground last discussed
 *  - lastBookingList    : bookings shown
 *  - turnCount          : how many turns in this session
 *  - userName           : if we know it
 *
 * How "first one" / "its price" works:
 *  When user says "show cricket grounds", we store the list.
 *  Next message: "what about the first one?"  extractOrdinal()  0
 *   we resolve context.lastGroundList[0]  proceed with ground_detail
 *
 * Context is passed as a plain JSON object in each API request
 * (the frontend keeps it in React state). No server-side sessions needed.
 * 
 */

import { extractOrdinal, isContextualRef } from "./utils.js";

/**
 * Build a fresh empty context object.
 */
export function createContext() {
  return {
    lastIntent:      null,   // string: last detected intent type
    lastGroundList:  [],     // array of ground objects shown to user
    lastGround:      null,   // single ground object last discussed
    lastBookingList: [],     // array of booking objects shown
    turnCount:       0,      // conversation turn counter
    userName:        null,   // player's name if known
    awaitingSlot:    false,  // are we waiting for slot selection?
    lastAttribute:   null,   // last attribute asked about (price, location)
  };
}

/**
 * Update context after a completed turn.
 *
 * @param {object} prevContext   context from previous turn
 * @param {object} intent        detected intent (from intentDetection)
 * @param {object} dbResult      { data, count } from databaseService
 * @param {object} options       { userName }
 * @returns {object} new context
 */
export function updateContext(prevContext, intent, dbResult, options = {}) {
  const ctx = { ...prevContext };
  ctx.turnCount  = (ctx.turnCount || 0) + 1;
  ctx.lastIntent = intent.type;

  if (options.userName) ctx.userName = options.userName;

  // Update ground list when we show a list of grounds
  if (
    (intent.type === "list_grounds" || intent.type === "recommend") &&
    Array.isArray(dbResult.data) &&
    dbResult.data.length > 0
  ) {
    ctx.lastGroundList = dbResult.data;
    ctx.lastGround     = null; // reset single ground
  }

  // Update single ground when we describe one
  if (
    (intent.type === "ground_detail" || intent.type === "booking_flow") &&
    dbResult.data &&
    !Array.isArray(dbResult.data)
  ) {
    ctx.lastGround     = dbResult.data;
    ctx.lastGroundList = []; // list is no longer relevant
  }

  // Context reference resolved  store what we resolved to
  if (intent.type === "context_ref" && dbResult.resolvedGround) {
    ctx.lastGround     = dbResult.resolvedGround;
    ctx.lastGroundList = [];
  }

  // Booking list
  if (intent.type === "my_bookings" && Array.isArray(dbResult.data)) {
    ctx.lastBookingList = dbResult.data;
  }

  // Store last attribute asked about
  if (intent.entities?.attribute) {
    ctx.lastAttribute = intent.entities.attribute;
  }

  return ctx;
}

/**
 * Resolve a context-reference intent into a concrete ground.
 *
 * Cases:
 *  A. Ordinal reference   "first one"  context.lastGroundList[0]
 *  B. Pronoun reference   "its price"  context.lastGround
 *  C. Hybrid              "tell me more about the second one"
 *
 * Returns { ground: Ground|null, attribute: string|null }
 */
export function resolveContextRef(intent, context) {
  const { ordinal, attribute } = intent.entities;

  // Ordinal: "first one", "second one"
  if (ordinal !== null && ordinal !== undefined) {
    const list = context.lastGroundList || [];
    if (list.length > ordinal) {
      return { ground: list[ordinal], attribute };
    }
    // Try lastGround as fallback
    if (context.lastGround) return { ground: context.lastGround, attribute };
    return { ground: null, attribute };
  }

  // Pronoun: "its", "it", "that"
  if (context.lastGround) {
    return { ground: context.lastGround, attribute };
  }

  // If list has only one item, "it" refers to that
  if (context.lastGroundList?.length === 1) {
    return { ground: context.lastGroundList[0], attribute };
  }

  return { ground: null, attribute };
}

/**
 * Serialise context to a plain JSON-safe object for transport.
 * (MongoDB ObjectIds and Date objects need to be strings.)
 */
export function serialiseContext(ctx) {
  return {
    ...ctx,
    lastGroundList: (ctx.lastGroundList || []).map(sanitiseGround),
    lastGround:     ctx.lastGround ? sanitiseGround(ctx.lastGround) : null,
    lastBookingList: (ctx.lastBookingList || []).map((b) => ({
      _id:        String(b._id),
      groundName: b.groundName,
      date:       b.date,
      status:     b.status,
      totalPrice: b.totalPrice,
    })),
  };
}

function sanitiseGround(g) {
  if (!g) return null;
  return {
    _id:          String(g._id),
    name:         g.name,
    sportType:    g.sportType,
    address:      g.address,
    pricePerHour: g.pricePerHour,
    rating:       g.rating,
    numberOfCourts: g.numberOfCourts,
    isActive:     g.isActive,
    latitude:      g.latitude,
    longitude:     g.longitude,
    distanceKm:    g.distanceKm,
  };
}

