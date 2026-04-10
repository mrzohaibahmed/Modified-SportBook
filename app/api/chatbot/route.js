import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Ground from "@/models/Ground";
import Booking from "@/models/Booking";
import knowledgeBase from "@/lib/knowledge_base.json";
import { formatPKR } from "@/lib/currency";

// ================== UTILITIES ==================

const STOP_WORDS = new Set([
  "how",
  "are",
  "you",
  "the",
  "is",
  "at",
  "in",
  "on",
  "of",
  "for",
  "about",
  "tell",
  "me",
  "please",
  "can",
  "could",
  "would",
  "do",
  "does",
  "it",
  "its",
  "my",
  "your",
  "with",
  "what",
  "where",
  "when",
  "who",
  "i",
  "was",
  "were",
  "been",
  "be",
  "a",
  "an",
  "and",
  "or",
  "but",
  "so",
  "any",
  "some",
  "every",
  "each",
  "all",
  "hey",
  "hi",
  "hello",
  "yo",
  "thanks",
  "thank",
  "u",
  "dont",
  "get",
  "them",
  "got",
  "should",
  "shall",
  "will",
  "did",
  "has",
  "have",
  "had",
  "been",
  "being",
  "whom",
  "whose",
  "which",
  "why",
  "how"
]);

function getSimilarity(s1, s2) {
  if (!s1 || !s2) return 0;
  let longer = s1.toLowerCase();
  let shorter = s2.toLowerCase();
  if (s1.length < s2.length) {
    longer = s2;
    shorter = s1;
  }
  const shorterLength = shorter.length;
  if (shorterLength === 0) return 1.0;

  const costs = [];
  for (let i = 0; i <= longer.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= shorter.length; j++) {
      if (i === 0) costs[j] = j;
      else {
        if (j > 0) {
          let newValue = costs[j - 1];
          if (longer.charAt(i - 1) !== shorter.charAt(j - 1))
            newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
          costs[j - 1] = lastValue;
          lastValue = newValue;
        }
      }
    }
    if (i > 0) costs[shorter.length] = lastValue;
  }
  return (longer.length - costs[shorter.length]) / parseFloat(longer.length);
}

function cleanTokens(tokens) {
  return tokens.filter((t) => !STOP_WORDS.has(t.toLowerCase()) && t.length > 2);
}

// ================== CONTEXT EXTRACTION ==================

// Remembers the last ground the assistant talked about
function extractContext(history) {
  if (!history || history.length === 0) return null;
  for (let i = history.length - 1; i >= 0; i--) {
    const msg = history[i];
    if (msg.role === "assistant" && msg.content) {
      const groundMatch = msg.content.match(/\*\*([^*]+)\*\*/);
      if (groundMatch) return { groundName: groundMatch[1].trim() };
      const listMatch = msg.content.match(/• ([^(\n]+)/);
      if (listMatch) return { groundName: listMatch[1].trim() };
    }
  }
  return null;
}

// ================== INTENT DETECTION ==================

function detectIntent(query) {
  const lowerQuery = query.toLowerCase();
  const allTokens = lowerQuery.split(/\s+/).filter((t) => t.length > 0);
  const coreTokens = cleanTokens(allTokens);

  const scores = {
    count_grounds: 0,
    list_grounds: 0,
    my_bookings: 0,
    recommendations: 0,
    navigation: 0,
    troubleshooting: 0,
    platform_info: 0,
    conversational: 0,
    ground_details: 0
  };

  const weights = {
    count_grounds: {
      words: ["how many", "count", "total", "number", "grounds available"],
      weight: 2.5
    },
    list_grounds: {
      words: [
        "show",
        "list",
        "available grounds",
        "grounds",
        "browse",
        "find",
        "nearby",
        "indoor",
        "courts"
      ],
      weight: 2
    },
    my_bookings: {
      words: [
        "my bookings",
        "my games",
        "my matches",
        "show my",
        "view my",
        "i booked",
        "booking history"
      ],
      weight: 4
    },
    recommendations: {
      words: [
        "recommend",
        "suggest",
        "for me",
        "best grounds",
        "popular",
        "top grounds"
      ],
      weight: 2
    },
    navigation: {
      words: [
        "where",
        "how do i find",
        "how to get",
        "access",
        "navigate",
        "go to",
        "page",
        "section",
        "dashboard",
        "profile",
        "login",
        "signin",
        "sign in",
        "logout",
        "signout",
        "sign out"
      ],
      weight: 2.5
    },
    troubleshooting: {
      words: [
        "problem",
        "issue",
        "error",
        "failed",
        "not working",
        "cant",
        "cannot",
        "help",
        "bug",
        "wrong"
      ],
      weight: 2
    },
    platform_info: {
      words: [
        "how does",
        "what is",
        "explain",
        "secure",
        "safety",
        "payments",
        "refund",
        "cancellation",
        "sportsbook"
      ],
      weight: 2.5
    },
    conversational: {
      words: [
        "hi",
        "hello",
        "hey",
        "thanks",
        "thank you",
        "ok",
        "okay",
        "yes",
        "no",
        "cool",
        "great",
        "how are"
      ],
      weight: 3
    },
    ground_details: {
      words: [
        "when is",
        "where is",
        "details of",
        "info about",
        "tell me more",
        "its location",
        "its price",
        "about",
        "details"
      ],
      weight: 4
    }
  };

  // 1. Exact phrase weighting
  for (const [intent, config] of Object.entries(weights)) {
    for (const phrase of config.words) {
      if (lowerQuery.includes(phrase)) scores[intent] += config.weight * 3;
    }
  }

  // 2. Fuzzy token similarity
  for (const token of allTokens) {
    for (const [intent, config] of Object.entries(weights)) {
      let bestTokenScore = 0;
      for (const phrase of config.words) {
        const pTokens = phrase.split(" ");
        for (const pT of pTokens) {
          if (getSimilarity(token, pT) > 0.85) {
            const score = config.weight / pTokens.length;
            if (score > bestTokenScore) bestTokenScore = score;
          }
        }
      }
      scores[intent] += bestTokenScore;
    }
  }

  // 3. Pronoun detection (it/its/that) -> implies ground_details context
  if (
    lowerQuery.match(/\b(it|its|that|there|where)\b/i) &&
    coreTokens.length <= 2
  ) {
    scores.ground_details += 5;
  }

  // 4. Misfire Guard: If query is 100% stop words, it MUST be conversational
  if (coreTokens.length === 0 && allTokens.length > 0) {
    scores.conversational += 10;
  }

  // 5. Sport type detection (categories)
  let detectedCategory = null;
  const categories = knowledgeBase.event_categories || [];
  for (const token of coreTokens) {
    const matchedCat = categories.find(
      (cat) =>
        getSimilarity(token, cat) > 0.8 ||
        cat.toLowerCase().includes(token.toLowerCase())
    );
    if (matchedCat) {
      detectedCategory = matchedCat;
      scores.list_grounds += 5;
      break;
    }
  }

  let bestIntent = "general";
  let maxScore = 0;
  for (const [intent, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      bestIntent = intent;
    }
  }

  // Auto-search logic for a single significant token (e.g., a ground name)
  if (
    maxScore < 2.0 &&
    coreTokens.length === 1 &&
    !detectedCategory &&
    !lowerQuery.includes("login") &&
    !lowerQuery.includes("sign")
  ) {
    bestIntent = "ground_details";
  }

  const today = new Date().toISOString().split("T")[0];

  const result = {
    type: bestIntent,
    score: maxScore,
    needsDB: ["count_grounds", "list_grounds", "my_bookings", "recommendations", "ground_details"].includes(
      bestIntent
    ),
    category: detectedCategory,
    scope: lowerQuery.match(/past|old|previous|history/i) ? "past" : "future",
    // Likely ground name tokens
    targetGround: coreTokens
      .filter(
        (t) =>
          ![
            "book",
            "booking",
            "ground",
            "grounds",
            "sport",
            "sports",
            "price",
            "time",
            "timings",
            "location"
          ].includes(t.toLowerCase())
      )
      .join(" "),
    today
  };

  return result;
}

// ================== DATABASE SEARCH ENGINE ==================

async function executeQuery(intent, userId, context) {
  const result = {
    data: null,
    count: 0,
    requiresLogin: false
  };

  try {
    const filters = { isActive: true };

    switch (intent.type) {
      case "ground_details": {
        const searchName =
          intent.targetGround ||
          context?.groundName ||
          intent.category ||
          "";
        if (searchName && searchName.length > 2) {
          const keywords = searchName
            .split(/\s+/)
            .filter((k) => k.length >= 2);
          const regexStr = keywords.map((k) => `(?=.*${k})`).join("");

          // Priority: AND-style regex over name
          result.data = await Ground.findOne({
            name: { $regex: regexStr, $options: "i" },
            isActive: true
          }).lean();

          if (!result.data && keywords.length > 1) {
            // Try "most keywords" matching
            const allGrounds = await Ground.find({ isActive: true }).lean();
            let best = null;
            let maxScore = 0;
            for (const g of allGrounds) {
              let score = 0;
              for (const k of keywords) {
                if (g.name.toLowerCase().includes(k.toLowerCase())) score++;
              }
              if (score > maxScore) {
                maxScore = score;
                best = g;
              }
            }
            if (maxScore > 0) result.data = best;
          }

          if (!result.data) {
            // Fallback straight regex
            result.data = await Ground.findOne({
              name: { $regex: searchName, $options: "i" },
              isActive: true
            }).lean();
          }

          if (!result.data) {
            // Fuzzy match on name
            const allGrounds = await Ground.find({ isActive: true }).lean();
            let best = null;
            let maxSim = 0;
            for (const g of allGrounds) {
              const sim = getSimilarity(searchName, g.name);
              if (sim > maxSim) {
                maxSim = sim;
                best = g;
              }
            }
            if (maxSim > 0.6) result.data = best;
          }
        }

        result.count = result.data ? 1 : 0;
        break;
      }

      case "my_bookings": {
        if (!userId) {
          result.requiresLogin = true;
          break;
        }
        const today = intent.today;
        const dateFilter =
          intent.scope === "past"
            ? { date: { $lt: today } }
            : { date: { $gte: today } };

        result.data = await Booking.find({
          playerId: userId,
          ...dateFilter,
          status: { $ne: "cancelled" }
        })
          .sort({ date: intent.scope === "past" ? -1 : 1 })
          .limit(10)
          .lean();
        result.count = result.data.length;
        break;
      }

      case "count_grounds": {
        if (intent.category) {
          filters.sportType = { $regex: intent.category, $options: "i" };
        }
        result.count = await Ground.countDocuments(filters);
        break;
      }

      case "list_grounds":
      case "recommendations": {
        if (intent.category) {
          filters.sportType = { $regex: intent.category, $options: "i" };
        }
        result.data = await Ground.find(filters)
          .sort({ rating: -1, createdAt: -1 })
          .limit(5)
          .lean();
        result.count = result.data.length;
        break;
      }
    }
  } catch (e) {
    console.error("Chatbot DB Error:", e);
  }

  return result;
}

// ================== FUZZY FAQ SEARCH ==================

function findFuzzyMatch(query) {
  const lowerQuery = query.toLowerCase();
  const tokens = cleanTokens(lowerQuery.split(/\s+/));
  if (tokens.length === 0) return null;

  let bestMatch = null;
  let highestScore = 0;

  for (const faq of knowledgeBase.faq || []) {
    const qTokens = cleanTokens(faq.question.toLowerCase().split(/\s+/));
    let score = 0;
    let matchCount = 0;
    for (const qT of qTokens) {
      let maxSim = 0;
      for (const t of tokens) {
        const sim = getSimilarity(qT, t);
        if (sim > maxSim) maxSim = sim;
      }
      if (maxSim > 0.7) matchCount++;
      score += maxSim;
    }

    const coverage = matchCount / (tokens.length || 1);
    const finalScore =
      (score / (qTokens.length || 1)) + coverage * 0.2;

    if (finalScore > highestScore) {
      highestScore = finalScore;
      bestMatch = faq;
    }
  }

  return highestScore > 0.65 ? bestMatch : null;
}

// ================== RESPONSE FORMATTER ==================

function generateResponse(query, intent, queryResult) {
  const { type, scope, category } = intent;
  const { data, count, requiresLogin } = queryResult;
  const lowerQuery = query.toLowerCase();

  // FAQ Matching (priority for platform questions)
  const faqMatch = findFuzzyMatch(query);

  if (
    intent.score > 10 &&
    (type === "my_bookings" || type === "ground_details")
  ) {
    // skip FAQ override for strong DB intents
  } else if (
    faqMatch &&
    (intent.score < 15 ||
      type === "platform_info" ||
      type === "navigation" ||
      type === "troubleshooting")
  ) {
    return faqMatch.answer;
  }

  if (requiresLogin)
    return "You need to be logged in to access that. Please sign in from the login page.";

  switch (type) {
    case "ground_details":
      if (data) {
        const status = data.isActive ? "Available" : "Inactive";
        return (
          `Details for **${data.name}**:\n` +
          `🏅 Sport: ${data.sportType}\n` +
          `📍 Address: ${data.address}\n` +
          `💰 Price: ${formatPKR(data.pricePerHour)}/hour\n` +
          (data.rating ? `⭐ Rating: ${data.rating.toFixed(1)}/5\n` : "") +
          `📌 Status: ${status}\n\n` +
          "You can view more photos and book time slots from the ground details page."
        );
      }
      return "I couldn't find a specific ground with that name. Try checking the Browse Grounds page to see all available grounds.";

    case "conversational":
      if (lowerQuery.match(/how are/i))
        return "I'm doing great and ready to help you book grounds on SportsBook. What would you like to do today?";
      if (lowerQuery.match(/hi|hello|hey/i))
        return "Hi! I'm your SportsBook assistant. Ask me anything about grounds, bookings, timings, or prices.";
      return "I'm here to help with your indoor sports bookings. What would you like to know?";

    case "my_bookings":
      if (count > 0) {
        const list = data
          .slice(0, 3)
          .map(
            (b) =>
              `• ${b.groundName} on ${b.date} (${b.slots.length} slot${
                b.slots.length > 1 ? "s" : ""
              })`
          )
          .join("\n");
        return (
          `You have **${count} ${scope === "past" ? "past " : ""}booking${
            count > 1 ? "s" : ""
          }**.\n` +
          `Here are the most recent ones:\n${list}\n\n` +
          "You can view full details and cancel upcoming bookings from your player dashboard."
        );
      }
      if (scope === "past")
        return "I couldn't find any past bookings. Once you complete some games, they'll appear in your booking history.";
      return "You don't have any upcoming bookings yet. Browse grounds and pick a time slot to book your first game!";

    case "count_grounds":
      if (count === 0)
        return `I couldn't find any ${scope === "past" ? "past " : ""}grounds in the system.`;
      return category
        ? `We currently have **${count} active ${category} grounds** on SportsBook.`
        : `We currently have **${count} active grounds** available on SportsBook.`;

    case "list_grounds":
    case "recommendations":
      if (!data || data.length === 0)
        return `No ${category ? category + " " : ""}grounds are available right now. Please check again later or browse all grounds from the main page.`;
      const groundList = data
        .map(
          (g) =>
            `• ${g.name} (${g.sportType}) — ${formatPKR(g.pricePerHour)}/hour at ${g.address}`
        )
        .join("\n");
      return (
        `Here are some ${
          category ? category + " " : ""
        }grounds I found:\n${groundList}\n\n` +
        "Open any of these from the Browse Grounds page to see availability and book."
      );

    case "platform_info":
    case "troubleshooting":
    case "navigation":
      if (lowerQuery.match(/refund|cancel/i)) {
        const faq = knowledgeBase.faq.find((f) =>
          f.question.toLowerCase().includes("cancellation")
        );
        return (
          (faq?.answer ||
            "Cancellation depends on the ground owner. You can usually cancel from your player dashboard before the booking time.") +
          " If you need help with a specific booking, please contact support and share your booking ID."
        );
      }
      if (lowerQuery.match(/price|payment|pay|card|stripe/i)) {
        const faq = knowledgeBase.faq.find((f) =>
          f.question.toLowerCase().includes("price")
        );
        return (
          (faq?.answer ||
            "Prices are shown on each ground as price per hour, and your total depends on how many time slots you book.") +
          " Payments are processed securely, and you receive a confirmation email after successful payment."
        );
      }
      if (lowerQuery.match(/login|sign in|account|register|signup/i)) {
        return "You can create an account or log in from the authentication section in the header. Once logged in, you can access your player dashboard and manage bookings.";
      }
      if (faqMatch) return faqMatch.answer;

      if (type === "troubleshooting") {
        return "I'm sorry you're having trouble. Is your issue related to **payments**, **logging in**, or **booking availability**? Share a bit more detail and I'll guide you.";
      }
      if (type === "navigation") {
        return "Where would you like to go? I can help you find the **Browse Grounds** page, your **Player Dashboard**, or the **Contact/Support** page.";
      }

      return `You're using **${knowledgeBase.platform.name}**, an indoor sports booking platform. ${knowledgeBase.platform.description}`;
  }

  return "I'm not sure I understand. You can ask me about available grounds, your bookings, prices, or how to use SportsBook.";
}

// ================== MAIN API ENDPOINT ==================

export async function POST(req) {
  try {
    const { message, userId, conversationHistory = [] } = await req.json();

    if (!message?.trim()) {
      return NextResponse.json(
        { success: false, message: "Message required" },
        { status: 400 }
      );
    }

    const intent = detectIntent(message);
    const context = extractContext(conversationHistory);

    let queryResult = { data: null, count: 0, requiresLogin: false };

    if (intent.needsDB) {
      await connectToDatabase();
      queryResult = await executeQuery(intent, userId, context);
    }

    const response = generateResponse(message, intent, queryResult);

    return NextResponse.json({
      success: true,
      message: response,
      metadata: {
        intent: intent.type,
        score: Number(intent.score.toFixed(2)),
        groundsFound:
          intent.type === "list_grounds" ||
          intent.type === "recommendations" ||
          intent.type === "count_grounds" ||
          intent.type === "ground_details"
            ? queryResult.count
            : 0,
        bookingsFound: intent.type === "my_bookings" ? queryResult.count : 0
      }
    });
  } catch (err) {
    console.error("Chatbot API Error:", err);
    return NextResponse.json(
      { success: false, message: "Service unavailable." },
      { status: 500 }
    );
  }
}
