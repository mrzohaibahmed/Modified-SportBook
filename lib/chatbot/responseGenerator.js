/**
 * lib/chatbot/responseGenerator.js
 * 
 * Response Generation System
 *
 * Principles:
 *  1. Response variation   each intent has multiple templates;
 *     one is selected pseudo-randomly so replies never feel robotic
 *  2. Dynamic injection    real DB data is woven into templates
 *  3. Context awareness    responses reference what was said before
 *  4. Suggestions          every response ends with a helpful nudge
 *  5. Confidence fallback  low-confidence  soft clarification ask
 * 
 */

import kb from "@/lib/chatbot/knowledge_base.json";
import { similarity, tokenize } from "./utils.js";

//  Response variation helper 
// Uses turn count as seed so same conversation doesn't repeat
function pick(arr, seed = 0) {
  return arr[seed % arr.length];
}

//  Currency formatter 
function formatPrice(amount) {
  if (!amount && amount !== 0) return "N/A";
  return `Rs. ${Number(amount).toLocaleString("en-PK")}`;
}

//  Ground formatter 
function formatGround(g, { showRating = true, showCourts = true } = {}) {
  const sport    = g.sportType || "Sports";
  const price    = formatPrice(g.pricePerHour);
  const rating   = g.rating > 0 ? `${Number(g.rating).toFixed(1)}/5` : "No ratings yet";
  const courts   = g.numberOfCourts > 1 ? `${g.numberOfCourts} courts` : "1 court";
  const status   = g.isActive ? "Open" : "Temporarily closed";

  return [
    `*${g.name}*`,
    `   Sport: ${sport}`,
    `   Address: ${g.address}`,
    `   Price: ${price}/hour`,
    showRating  ? `   Rating: ${rating}` : null,
    showCourts  ? `   Courts: ${courts}` : null,
    `   Status: ${status}`,
  ]
    .filter(Boolean)
    .join("\n");
}

//  Booking formatter 
function formatBooking(b, index) {
  const slots    = (b.slots || []).length;
  const price    = formatPrice(b.totalPrice);
  return `${index + 1}. *${b.groundName}*\n   Date: ${b.date} | Status: ${b.status}\n   Slots: ${slots} | Total: ${price}`;
}

//  FAQ fuzzy search 
export function findFAQ(query) {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return null;

  let best = null, bestScore = 0;

  for (const faq of kb.faq) {
    // Score against question text + tags
    const qTokens  = tokenize(faq.question);
    const tags     = (faq.tags || []).join(" ");
    const tagTokens = tokenize(tags);
    const combined = [...qTokens, ...tagTokens];

    let score = 0;
    for (const qt of queryTokens) {
      let maxSim = 0;
      for (const ct of combined) {
        const s = similarity(qt, ct);
        if (s > maxSim) maxSim = s;
      }
      score += maxSim;
    }

    // Normalise
    const finalScore = score / Math.max(queryTokens.length, 1);
    if (finalScore > bestScore) {
      bestScore = finalScore;
      best      = faq;
    }
  }

  return bestScore >= 0.60 ? best : null;
}

// 
// MAIN: generateResponse
// 
/**
 * @param {string}  query       raw user message
 * @param {object}  intent      from detectIntent()
 * @param {object}  dbResult    from databaseService / resolveContextRef
 * @param {object}  context     conversation context
 * @returns {string}            formatted response (supports *bold* markdown)
 */
export function generateResponse(query, intent, dbResult, context = {}) {
  const { type, confidence, entities } = intent;
  const { data, count, requiresLogin, resolvedGround } = dbResult;
  const turn   = context.turnCount || 0;
  const name   = context.userName ? `, ${context.userName.split(" ")[0]}` : "";

  if (dbResult?.error) {
    return "I could not fetch the latest data right now. Please try again in a moment, or browse the Grounds page directly.";
  }

  //  Login wall 
  if (requiresLogin) {
    return pick([
      "You'll need to be logged in to access that. Head to the login page and sign in. It only takes a second!",
      "That feature requires a player account. Please log in first, and I'll be able to help you with your bookings right away.",
      "Looks like you're not logged in yet! Sign in from the top-right corner and then I can pull up your info.",
    ], turn);
  }

  //  Greeting 
  if (type === "greeting") {
    const greets = [
      `Hey there${name}! I'm the SportsBook assistant. I can help you find grounds, check prices, view your bookings, and more. What would you like to do today?`,
      `Hello${name}! Great to see you here. I'm here to help you book the perfect sports facility. Want to browse grounds, check your bookings, or need something else?`,
      `Hi${name}! Welcome to SportsBook. I can help you find and book indoor sports grounds, or answer any questions about the platform. How can I help?`,
      `Hey${name}! I'm your SportsBook assistant. Ask me about available grounds, prices, your booking history, or anything else. I'm here to help!`,
    ];
    return pick(greets, turn);
  }

  //  Farewell 
  if (type === "farewell") {
    const farewells = [
      `You're welcome${name}! Hope you find the perfect ground. Have a great game!`,
      `Take care${name}! If you need anything else, just open the chat again. Happy playing!`,
      `Anytime${name}! Enjoy your game and let me know if you need help next time.`,
      `Glad I could help! See you next time${name}. Play hard, play smart!`,
    ];
    return pick(farewells, turn);
  }

  //  Context reference resolved 
  if (type === "context_ref") {
    const ground = resolvedGround || data;
    if (!ground) {
      return pick([
        "Hmm, I'm not sure which ground you're referring to. Could you tell me the name? I'll pull up the details right away.",
        "I lost track of which ground you mean  could you mention it by name? I'll get the info for you instantly.",
      ], turn);
    }

    const attr = entities?.attribute || "general";
    return generateGroundAttributeResponse(ground, attr, turn);
  }

  //  Ground detail 
  if (type === "ground_detail") {
    if (!data) {
      const tips = entities?.sport
        ? `Try searching by sport  like "show ${entities.sport} grounds"  and I'll list what's available.`
        : "Try browsing the Grounds page to see everything we have, or ask me to show you grounds by sport!";

      return pick([
        `I couldn't find a ground matching that name. ${tips}`,
        `Hmm, I don't see a ground with that name in our system. ${tips}`,
        `That ground doesn't seem to be available right now. ${tips}`,
      ], turn);
    }

    const ground = Array.isArray(data) ? data[0] : data;
    return generateGroundDetailResponse(ground, turn);
  }

  if (type === "booking_flow") {
    const ground = Array.isArray(data) ? data[0] : data;

    if (!ground) {
      return [
        "I can guide you through booking, but I need to know which ground you want first.",
        "",
        "Try one of these:",
        "- Show cricket grounds",
        "- Recommend a ground",
        "- Book the first one",
        "- Book [ground name]",
      ].join("\n");
    }

    const bookingUrl = ground._id ? `/booking/${ground._id}` : "the ground booking page";
    return [
      `Great choice. I can help you book *${ground.name}*.`,
      "",
      "Booking steps:",
      "1. Open the booking page.",
      "2. Select your date.",
      "3. Pick available time slots.",
      "4. Confirm details and complete payment.",
      "",
      `Direct booking page: ${bookingUrl}`,
      "",
      "Tip: ask me about its price, location, or availability before you book.",
    ].join("\n");
  }

  //  FIX: location required
if (dbResult?.needsLocation) {
  return "Please enable location access in your browser so I can find nearby grounds for you.";
}

//  NEW: nearest grounds
if (type === "nearest_grounds") {
  if (!data || data.length === 0) {
    return "I couldn't find nearby grounds with saved map coordinates. You can still browse all available grounds from the Grounds page.";
  }

  const list = data
    .map(
      (g, i) =>
        `${i + 1}. *${g.name}* - ${Number(g.distanceKm).toFixed(1)} km away`
    )
    .join("\n");

  return `Here are the closest grounds:\n\n${list}\n\nAsk "book the first one" or ask for price/location details.`;
}

//  NEW: booking by day
if (type === "booking_by_day") {
  if (!data || data.length === 0) {
    return `You don't have any bookings on ${entities.dayName}. Want me to recommend a ground for a new booking?`;
  }

  const list = data.map((b, i) => formatBooking(b, i)).join("\n\n");

  return `Your bookings on ${entities.dayName}:\n\n${list}`;
}

  //  List grounds 
  if (type === "list_grounds" || type === "recommend") {
    if (!data || data.length === 0) {
      const sportMsg = entities?.sport ? `${entities.sport} ` : "";
      return pick([
        `I couldn't find any active ${sportMsg}grounds right now. New grounds are being added regularly  check back soon, or try a different sport!`,
        `No ${sportMsg}grounds are available at the moment. Try browsing the grounds page to see if anything has been added recently.`,
      ], turn);
    }

    const intro = type === "recommend"
      ? pick([
          `Based on ratings and popularity, here are my top picks${entities?.sport ? ` for ${entities.sport}` : ""}${name}:`,
          `Here are the highest-rated grounds${entities?.sport ? ` for ${entities.sport}` : ""} I'd recommend${name}:`,
          `Great choice! Here are the top-rated${entities?.sport ? ` ${entities.sport}` : ""} grounds on SportsBook${name}:`,
        ], turn)
      : pick([
          `Here are the available${entities?.sport ? ` ${entities.sport}` : ""} grounds${name}:`,
          `I found ${count} ground${count > 1 ? "s" : ""}${entities?.sport ? ` for ${entities.sport}` : ""} for you:`,
          `Sure! Here's what we have${entities?.sport ? ` for ${entities.sport}` : ""}:`,
        ], turn);

    const list = data.map((g, i) =>
      `${i + 1}. *${g.name}*  ${g.sportType} | ${formatPrice(g.pricePerHour)}/hr${g.rating > 0 ? ` | ${Number(g.rating).toFixed(1)}` : ""}\n    ${g.address}`
    ).join("\n\n");

    const outro = pick([
      `\nAsk me about any of these  like "tell me about the first one" or "what's the price of the second one"  and I'll give you full details!`,
      `\nWant details on any of these? Just say "first one", "second one", or mention the name  I'll get the full info for you.`,
      `\nYou can ask "book the first one" to jump straight to booking, or ask about any ground's price, location, or timings!`,
    ], turn + 1);

    return `${intro}\n\n${list}${outro}`;
  }

  //  My bookings 
  if (type === "my_bookings") {
    if (!data || data.length === 0) {
      const scope = entities?.scope;
      if (scope === "past") {
        return pick([
          `No past bookings found${name}. Once you complete some games, they'll show up in your history here!`,
          `Your booking history is empty so far. Make your first booking and it'll appear here after the session is done.`,
        ], turn);
      }
      return pick([
        `You don't have any upcoming bookings${name}. Ready to change that? I can help you find a great ground! `,
        `No upcoming bookings yet${name}! Browse available grounds and pick a time slot  it only takes a minute to book.`,
        `Your schedule is clear${name}! Want me to recommend some great grounds for you to book?`,
      ], turn);
    }

    const scope = entities?.scope;
    const label = scope === "past" ? "past " : scope === "future" ? "upcoming " : "";
    const intro = pick([
      `Here are your ${label}bookings${name}:`,
      `I found ${count} ${label}booking${count > 1 ? "s" : ""}${name}:`,
      `Your ${label}booking${count > 1 ? "s" : ""}${name}:`,
    ], turn);

    const list = data.slice(0, 5).map((b, i) => formatBooking(b, i)).join("\n\n");

    const outro = count > 5
      ? `\n\n...and ${count - 5} more. Visit your **Player Dashboard** to see all your bookings, cancel upcoming ones, or download receipts.`
      : `\n\nYou can manage these from your **Player Dashboard**  cancel upcoming bookings or view full receipts there.`;

    return `${intro}\n\n${list}${outro}`;
  }

  //  Price info 
  if (type === "price_info") {
    // If we have a ground in context, show its specific price
    const ground = context.lastGround || (Array.isArray(data) ? data[0] : data);
    if (ground) {
      return pick([
        `*${ground.name}* charges **${formatPrice(ground.pricePerHour)} per hour**. If you book multiple slots, the total is simply the number of hours  hourly rate. Want to go ahead and book?`,
        `The price at *${ground.name}* is **${formatPrice(ground.pricePerHour)}/hour**. Select as many time slots as you need  the total will be calculated automatically at checkout.`,
      ], turn);
    }

    // Generic price explanation
    const faq = kb.faq.find((f) => f.question.includes("price calculated"));
    return (faq?.answer || "Each ground has a per-hour rate set by the owner. Your total depends on how many slots you book. Prices are always shown clearly before payment.") +
      "\n\nWant me to show you grounds within a specific budget?";
  }

  //  Cancel booking 
  if (type === "cancel_booking") {
    const faq = kb.faq.find((f) => f.question.toLowerCase().includes("cancellation"));
    return (faq?.answer || "You can cancel upcoming bookings from your Player Dashboard. Refund policies vary by ground owner.") +
      pick([
        "\n\nIf you're having trouble cancelling, visit the Contact page with your Booking ID and we'll sort it out quickly.",
        "\n\nNeed help with a specific booking? Share your Booking ID via the Contact page and our team will assist you.",
      ], turn);
  }

  //  Availability 
  if (type === "availability") {
    return pick([
      "Slot availability is shown in real-time on the ground's booking page  it updates every 5 seconds so you always see the latest. Head to any ground and select your date to check!",
      "To check availability, go to the ground's booking page and pick your date. Available slots show in green, booked slots in grey, and blocked slots are marked separately.",
      "The best way to check availability is directly on the booking page  select your date and the system will show you live slot availability. Want me to find a specific ground for you?",
    ], turn);
  }

  //  Navigation 
  if (type === "navigation") {
    const lower = query.toLowerCase();
    const nav   = kb.navigation;
    if (/browse|ground|find ground/.test(lower))       return `${nav.browse_grounds} Want me to show you what's available right now?`;
    if (/dashboard|my booking|player/.test(lower))     return `${nav.player_dashboard} From there you can see all your bookings and manage them easily.`;
    if (/owner|my ground|manage ground/.test(lower))   return nav.owner_dashboard;
    if (/login|sign in/.test(lower))                   return `${nav.login} If you've forgotten your password, click "Forgot Password" on the login page.`;
    if (/signup|sign up|register|create account/.test(lower)) return `${nav.signup} It only takes about 30 seconds!`;
    if (/contact|support|customer service|complaint|help desk/.test(lower)) {
      return `${nav.contact} If your issue is about a booking, include your Booking ID, ground name, date, and a short description so the support team can help faster.`;
    }
    if (/book/.test(lower))                            return nav.booking_page;

    return "Where would you like to go? I can help you navigate to the **Browse Grounds** page, your **Player Dashboard**, the **Login** or **Signup** page, or the **Contact/Support** page. Just let me know!";
  }

  //  Troubleshooting 
  if (type === "troubleshoot") {
    const lower   = query.toLowerCase();
    const trouble = kb.troubleshooting;
    if (/login|sign in|password/.test(lower))         return trouble.cant_login;
    if (/payment|pay|card|charge|stripe/.test(lower)) return trouble.payment_failed;
    if (/slot|available|book.*not work/.test(lower))  return trouble.slot_not_available;
    if (/booking.*not show|not appear|missing/.test(lower)) return trouble.booking_not_showing;
    if (/ground.*not found|cant find ground/.test(lower))   return trouble.ground_not_found;

    return pick([
      "I'm sorry you're running into trouble! Is it related to **logging in**, **payment**, **finding slots**, or something else? Tell me a bit more and I'll guide you step by step. ",
      "Let me help you fix that! Is the issue with **bookings**, **payments**, **your account**, or something else? A little more detail and I'll point you in the right direction.",
    ], turn);
  }

  //  Platform info 
  if (type === "platform_info") {
    // Check FAQ first
    const faq = findFAQ(query);
    if (faq) return faq.answer;

    const features = kb.platform.features.slice(0, 4).map((f) => ` ${f}`).join("\n");
    return pick([
      `*${kb.platform.name}*  ${kb.platform.description}\n\nHere's what you can do:\n${features}\n\nWant to get started? I can help you browse grounds or make your first booking!`,
      `${kb.platform.tagline}\n\n${kb.platform.description}\n\nKey features:\n${features}\n\nAsk me anything  finding grounds, prices, booking help  I'm here!`,
    ], turn);
  }

  //  FAQ fallback 
  if (type === "faq") {
    const faq = findFAQ(query);
    if (faq) return faq.answer;
  }

  //  Low confidence fallback 
  if (confidence < 35) {
    return pick([
      `I'm not quite sure I understood that  could you rephrase it? I can help with:\n Finding grounds by sport or location\n Checking prices and ratings\n Viewing your bookings\n Platform questions and navigation`,
      `Hmm, I didn't quite catch that! Try asking me something like:\n "Show me cricket grounds"\n "What's my upcoming booking?"\n "How much does booking cost?"\n "How do I cancel a booking?"`,
      `I'm having a little trouble understanding. Could you be more specific? I'm best at helping with ground searches, booking info, prices, and platform questions. `,
    ], turn);
  }

  //  Generic fallback 
  return pick([
    `I'm here to help! You can ask me about available grounds, prices, your booking history, how to navigate the platform, or anything else about SportsBook. What would you like to know?`,
    `Not sure I have a perfect answer for that, but I'm always here to help with grounds, bookings, and platform questions! Is there something specific I can look up for you?`,
  ], turn);
}

//  Attribute-specific response for context refs 
function generateGroundAttributeResponse(ground, attribute, turn) {
  switch (attribute) {
    case "price":
      return pick([
        `*${ground.name}* is priced at **${formatPrice(ground.pricePerHour)} per hour**. Select your time slots on the booking page and the total is calculated automatically!`,
        `The hourly rate at *${ground.name}* is **${formatPrice(ground.pricePerHour)}**. You can book multiple slots and pay the combined total at checkout.`,
      ], turn);

    case "location":
      return pick([
        `*${ground.name}* is located at: **${ground.address}**. You can find it on the map in the ground's detail page!`,
        `You'll find *${ground.name}* at **${ground.address}**. The ground's page also has an interactive map to help you navigate there.`,
      ], turn);

    case "rating":
      const rating = ground.rating > 0 ? ` ${Number(ground.rating).toFixed(1)}/5` : "not yet rated";
      return pick([
        `*${ground.name}* is currently ${rating} by players. ${ground.rating >= 4 ? "Players love it!" : ground.rating > 0 ? "A solid choice!" : "Be the first to rate it after your session!"}`,
        `Player rating for *${ground.name}*: ${rating}. ${ground.rating >= 4.5 ? "One of our top-rated facilities!" : "Check out the full reviews on the ground's page."}`,
      ], turn);

    case "sport":
      return `*${ground.name}* is a **${ground.sportType}** facility with ${ground.numberOfCourts || 1} court${ground.numberOfCourts > 1 ? "s" : ""}. Want to book a slot there?`;

    case "courts":
      return `*${ground.name}* has **${ground.numberOfCourts || 1} court${ground.numberOfCourts > 1 ? "s" : ""}** available for booking. Each court can be booked independently per slot.`;

    case "timing":
      return `*${ground.name}* is open for bookings  you can select any available time slot between 6:00 AM and 11:00 PM on the booking page. Check the slot table for real-time availability on your chosen date!`;

    case "general":
    default:
      return generateGroundDetailResponse(ground, turn);
  }
}

function generateGroundDetailResponse(ground, turn) {
  const formatted = formatGround(ground);
  return pick([
    `Here are the details for *${ground.name}*:\n\n${formatted}\n\nWant to book a slot, check availability, or know something specific like the price or location?`,
    `Got it! Here's everything about *${ground.name}*:\n\n${formatted}\n\nReady to book? Head to the ground's page to select your date and time slots!`,
    `Here's the full info on *${ground.name}*:\n\n${formatted}\n\nLet me know if you want to know more, or I can help you book a slot there!`,
  ], turn);
}

export function getSmartSuggestions(intent, dbResult = {}, context = {}) {
  const type = intent?.type || "default";
  const hasGround = Boolean(dbResult?.data && !Array.isArray(dbResult.data)) || Boolean(context.lastGround);
  const hasList = Array.isArray(dbResult?.data) && dbResult.data.length > 0;

  if (dbResult?.requiresLogin) {
    return ["How do I login?", "Show available grounds", "Create account"];
  }

  if (dbResult?.needsLocation) {
    return ["Show all grounds", "Recommend a ground", "How do I book?"];
  }

  if (type === "greeting" || type === "platform_info") {
    return ["Show cricket grounds", "Recommend a ground", "How do I book?", "View my bookings"];
  }

  if (type === "list_grounds" || type === "recommend" || type === "nearest_grounds") {
    return hasList
      ? ["Tell me about the first one", "Book the first one", "What's the price?", "Show football grounds"]
      : ["Show all grounds", "Try cricket grounds", "Recommend a ground"];
  }

  if (type === "ground_detail" || type === "context_ref") {
    return hasGround
      ? ["Book this ground", "What's the price?", "Where is it located?", "Check availability"]
      : ["Show available grounds", "Recommend a ground", "How do I book?"];
  }

  if (type === "booking_flow") {
    return hasGround
      ? ["Check availability", "What's the price?", "View my bookings"]
      : ["Show cricket grounds", "Recommend a ground", "Show all grounds"];
  }

  if (type === "my_bookings" || type === "booking_by_day") {
    return ["Show upcoming bookings", "How do I cancel?", "Recommend a ground", "Show available grounds"];
  }

  if (type === "cancel_booking" || type === "troubleshoot") {
    return ["View my bookings", "Contact support", "Show available grounds"];
  }

  if (type === "navigation" || type === "availability" || type === "price_info") {
    return ["Show available grounds", "Book this ground", "Recommend a ground", "View my bookings"];
  }

  return ["Show available grounds", "How do I book?", "Recommend a ground", "View my bookings"];
}

