/**
 * lib/chatbot/intentDetection.js
 * 
 * Intent Detection Engine
 *
 * How it works:
 * 
 * 1. Preprocess query  tokens + ngrams + synonyms
 * 2. Score each intent using 4 layers:
 *    a) Exact phrase match (highest weight)
 *    b) Ngram match against intent patterns
 *    c) Fuzzy token match (Levenshtein)
 *    d) Structural signals (pronoun refs, ordinals, short queries)
 * 3. Normalise scores  pick winner
 * 4. If confidence too low  fallback intent
 * 5. Extract entities (sport type, ground name, date ref, scope)
 *
 * Intents:
 *  greeting        hi, hello, how are you
 *  farewell        bye, goodbye, thanks
 *  list_grounds    show/find/browse grounds (+ optional sport filter)
 *  ground_detail   details about a specific ground
 *  my_bookings     user's booking history / upcoming bookings
 *  cancel_booking  how to cancel or refund
 *  price_info      price / cost questions
 *  platform_info   what is sportsbook, features, how it works
 *  navigation      how do I get to X page
 *  troubleshoot    problems, errors, issues
 *  recommend       recommend / suggest a ground
 *  availability    is X available / check slots
 *  faq             general FAQ catch-all
 *  context_ref     "it", "first one", "its price" (needs context)
 * 
 */

import { tokenize, rawTokens, ngrams, similarity, tokenPhraseMatch, isContextualRef, extractOrdinal, STOP_WORDS } from "./utils.js";

//  Intent definitions 
// Each intent has:
//   patterns  : phrases that strongly signal this intent
//   keywords  : individual words that weakly signal it
//   weight    : base importance multiplier
const INTENTS = {
  greeting: {
    patterns: ["hi","hello","hey","good morning","good afternoon","good evening","how are you","what's up","sup","howdy","greetings","yo","assalam","salam"],
    keywords: ["hiya","heya","morning","evening","afternoon"],
    weight: 3,
  },
  farewell: {
    patterns: ["bye","goodbye","see you","later","take care","thanks","thank you","thx","cheers","great thanks","that's all","done","all done","no thanks"],
    keywords: ["bye","cya","farewell","quit","exit","close","done"],
    weight: 3,
  },
  list_grounds: {
    patterns: ["show grounds","list grounds","available grounds","find grounds","browse grounds","show courts","all grounds","see grounds","which grounds","what grounds","show me grounds","any grounds","grounds available","show all","list all","find courts","find venues","available courts","indoor grounds","sports grounds","book a ground","want to book","looking to book","need a ground","need a court"],
    keywords: ["ground","grounds","court","courts","venue","venues","arena","field","pitch","facility","facilities","show","list","browse","find","available","search"],
    weight: 2,
  },
  ground_detail: {
    patterns: ["details of","info about","information about","more about","about this ground","about that ground","tell me more about the ground","show details","where is it","what time","when does it open","opening time","closing time","what sport","which sport","how many courts"],
    keywords: ["detail","details","info","information","about","tell","location","address","timing","timings","open","close","sport","courts","court","images","photos","gallery","description","more"],
    weight: 2.5,
  },
  my_bookings: {
    patterns: ["my bookings","my booking","my games","my matches","show my bookings","view my bookings","my upcoming","my past bookings","booking history","previous bookings","recent bookings","i booked","have i booked","did i book","my schedule","when is my","what did i book"],
    keywords: ["my","booking","bookings","history","upcoming","past","schedule","game","match","reserved","reservation"],
    weight: 4,
  },
  cancel_booking: {
    patterns: ["cancel booking","cancel my booking","how to cancel","want to cancel","need to cancel","refund","get refund","money back","cancellation policy","cancel reservation","can i cancel","undo booking","reverse booking","return money"],
    keywords: ["cancel","refund","cancellation","reverse","undo","return","money","back","policy"],
    weight: 3.5,
  },
  price_info: {
    patterns: ["how much","what is the price","what is the cost","price per hour","cost per hour","hourly rate","how much does it cost","fees","charges","rate","pricing","how much to book","how much for","price of","what does it cost","how expensive","affordable","cheap","value"],
    keywords: ["price","cost","fee","charge","rate","amount","expensive","cheap","affordable","hourly","pricing","per hour","money"],
    weight: 3,
  },
  platform_info: {
    patterns: ["what is sportsbook","how does sportsbook work","about sportsbook","tell me about sportsbook","tell me about the system","tell me about this app","tell me about this platform","tell me about this service","tell me about this website","about the system","about this app","about this platform","about this website","about this service","how does it work","what can i do","what do you offer","what is this platform","what is this system","sportsbook features","is it safe","is it secure","how to use","how to use sportsbook","new here","first time","explain the system","explain the platform","explain sportsbook"],
    keywords: ["sportsbook","platform","system","service","safe","secure","feature","work","offer","use","explain","overview"],
    weight: 2.5,
  },
  navigation: {
    patterns: ["how do i go","how do i get to","where is the","where can i find","how do i access","how to reach","how to navigate","go to dashboard","go to profile","find the page","where is login","where to login","how to login","how to register","how to signup","how to sign up","create account","make account","where to book","how to book"],
    keywords: ["dashboard","profile","login","logout","signup","register","page","navigate","go","access","find","section","menu","header","button"],
    weight: 2.5,
  },
  troubleshoot: {
    patterns: ["not working","something wrong","having trouble","problem with","issue with","error","cant book","cannot book","booking failed","payment failed","page not loading","cant login","cannot login","forgot password","reset password","stuck","bug","broken","glitch","help me","something went wrong","i have a problem","issue"],
    keywords: ["problem","issue","error","trouble","wrong","fail","failed","broken","bug","glitch","stuck","fix","help","cant","cannot","doesnt","not working","password","forgot"],
    weight: 3,
  },
  recommend: {
    patterns: ["recommend a ground","suggest a ground","what do you recommend","best ground","top grounds","which ground should i","good ground for","good court for","best for cricket","best for football","best for badminton","popular grounds","most popular","highly rated","top rated","what should i book","where should i play","any suggestions"],
    keywords: ["recommend","suggestion","suggest","best","top","popular","rated","highly rated","good","great","favourite","favorite","perfect"],
    weight: 2.5,
  },
  booking_flow: {
    patterns: [
      "book this ground","book that ground","book the first one","book first one",
      "book the second one","reserve this ground","reserve that ground",
      "reserve the first one","i want to book this","i want to reserve",
      "start booking","make a booking","book now","reserve now",
    ],
    keywords: ["book","reserve","booking","reservation","slot","slots"],
    weight: 4,
  },
  availability: {
    patterns: ["is it available","any slots","check availability","available slots","free slots","open slots","when is it free","is the ground free","when can i book","is there a slot","check if available","slots available","available on","can i book on","open on","free on"],
    keywords: ["available","availability","slot","slots","free","open","when","check","booked","full","occupied"],
    weight: 2.5,
  },
  context_ref: {
    // Handled separately via isContextualRef()  patterns here are backup
    patterns: ["its price","its location","its address","its rating","its timing","its details","the first one","the second one","first one","second one","that one","this one","tell me more about it","more about it","what about it","same ground"],
    keywords: ["its","it","that","this","same","first","second","third","one","above"],
    weight: 2,
  },
  nearest_grounds: {
    patterns: [
      "nearest ground","nearest grounds","near me","close to me","nearby ground","nearby grounds",
      "grounds near me","ground near me","closest ground","show me nearest",
      "find nearest","find nearby","around me","in my area","near my location",
      "nearest sports","nearby sports","ground near my area",
    ],
    keywords: ["nearest","nearby","near","close","around","location","area","distance","my area"],
    weight: 5,
  },
  booking_by_day: {
    patterns: [
      "monday booking","tuesday booking","wednesday booking","thursday booking",
      "friday booking","saturday booking","sunday booking",
      "booking on monday","booking on tuesday","booking on wednesday","booking on thursday",
      "booking on friday","booking on saturday","booking on sunday",
      "my monday","my tuesday","my wednesday","my thursday","my friday","my saturday","my sunday",
      "show my friday","show my monday","friday bookings","saturday bookings",
      "do i have a booking on","any booking on","booking this friday","booking this monday",
    ],
    keywords: ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"],
    weight: 5,
  },
};

// Sport type vocabulary
const SPORT_TYPES = [
  "cricket","football","futsal","badminton","tennis","basketball",
  "table tennis","volleyball","squash","hockey","boxing","swimming",
  "gym","fitness","yoga","snooker","billiards",
];

//  Main intent detector 

/**
 * detectIntent(message, context)
 *
 * @param {string} message    raw user message
 * @param {object} context    current conversation context
 * @returns {object} intent result:
 *   {
 *     type: string,         // winning intent name
 *     confidence: number,   // 0-100
 *     entities: {
 *       sport: string|null,
 *       groundName: string|null,
 *       ordinal: number|null,   // 0-based
 *       scope: 'past'|'future'|'all',
 *       isContextRef: boolean,
 *     },
 *     needsDB: boolean,
 *     allScores: object,    // for debugging
 *   }
 */
export function detectIntent(message, context = {}) {
  const lower = message.toLowerCase().trim();
  const raw   = rawTokens(lower);
  const tokens = tokenize(lower);
  const grams  = ngrams(raw, 3);

  if (/\b(contact|support|customer service|complaint|help desk|contact us)\b/.test(lower)) {
    return {
      type: "navigation",
      confidence: 96,
      entities: {
        sport: null,
        groundName: null,
        ordinal: null,
        scope: "all",
        dayName: null,
        isContextRef: false,
        attribute: "support",
      },
      needsDB: false,
      allScores: {},
    };
  }

  //  Layer 0: Contextual reference detection 
  const ordinalRef = extractOrdinal(lower);
  if (ordinalRef !== null && Array.isArray(context.lastGroundList) && context.lastGroundList.length > 0) {
    if (/\b(book|reserve)\b/.test(lower)) {
      return {
        type: "booking_flow",
        confidence: 94,
        entities: {
          sport: null,
          groundName: null,
          ordinal: ordinalRef,
          scope: "all",
          isContextRef: true,
          attribute: "booking",
        },
        needsDB: true,
        allScores: {},
      };
    }

    if (/\b(price|cost|fee|location|address|where|rating|review|time|timing|detail|details|info|about|sport|court)\b/.test(lower)) {
      return {
        type: "context_ref",
        confidence: 92,
        entities: {
          sport: null,
          groundName: null,
          ordinal: ordinalRef,
          scope: "all",
          isContextRef: true,
          attribute: extractContextAttribute(lower),
        },
        needsDB: true,
        allScores: {},
      };
    }
  }

  if (
    context.lastGround &&
    /\b(it|its|this|that|there)\b/.test(lower) &&
    /\b(where|located|location|address|price|cost|fee|rating|review|timing|time|open|close|sport|court|details|info)\b/.test(lower)
  ) {
    return {
      type: "context_ref",
      confidence: 94,
      entities: {
        sport: null,
        groundName: null,
        ordinal: null,
        scope: "all",
        isContextRef: true,
        attribute: extractContextAttribute(lower),
      },
      needsDB: true,
      allScores: {},
    };
  }

  if (isContextualRef(lower) || (raw.length <= 3 && isContextualRef(lower))) {
    return {
      type: "context_ref",
      confidence: 90,
      entities: {
        sport: null,
        groundName: null,
        ordinal: ordinalRef,
        scope: "all",
        isContextRef: true,
        attribute: extractContextAttribute(lower),
      },
      needsDB: true,
      allScores: {},
    };
  }

  //  Score each intent 
  const scores = {};
  for (const [intent, config] of Object.entries(INTENTS)) {
    scores[intent] = 0;

    // Layer 1: Exact phrase match in lower query (strongest signal)
    for (const pattern of config.patterns) {
      if (lower.includes(pattern)) {
        scores[intent] += config.weight * 4;
      }
    }

    // Layer 2: Ngram overlap with patterns
    for (const gram of grams) {
      for (const pattern of config.patterns) {
        const sim = similarity(gram, pattern);
        if (sim > 0.82) {
          scores[intent] += config.weight * 2 * sim;
        }
      }
    }

    // Layer 3: Fuzzy token match against keywords
    for (const token of tokens) {
      for (const kw of config.keywords) {
        const sim = similarity(token, kw);
        if (sim > 0.80) {
          scores[intent] += config.weight * sim * 0.8;
        }
      }
    }
  }

  //  Layer 4: Structural signals 

  // Very short query (1-2 content words)  likely ground search or context
  if (tokens.length === 1 && !scores.greeting && !scores.farewell) {
    scores.list_grounds += 2;
    scores.ground_detail += 1.5;
  }

  // "my" keyword heavily signals my_bookings
  if (lower.includes(" my ") || lower.startsWith("my ")) {
    scores.my_bookings += 4;
  }

  // Question words that signal navigation/info
  if (raw[0] && ["how","where","when","why","what","which","can","is","does","do"].includes(raw[0])) {
    scores.navigation    += 0.5;
    scores.platform_info += 0.5;
  }

  // Price signals
  if (/\bhow much\b/.test(lower) || /\bprice\b/.test(lower) || /\bcost\b/.test(lower)) {
    scores.price_info += 3;
  }

  // Cancel/refund signals
  if (/\bcancel\b/.test(lower) || /\brefund\b/.test(lower)) {
    scores.cancel_booking += 4;
  }

  // Direct booking intent. Keep "how do I book?" as navigation/help.
  if (
    /\b(book|reserve)\b/.test(lower) &&
    !/\b(how|where|help|steps|process|guide|can i)\b/.test(lower)
  ) {
    scores.booking_flow += 9;
  }

  // All-stop-words query  greeting
  if (tokens.length === 0 && raw.length > 0) {
    scores.greeting += 6;
  }

  //  Entity extraction 
  const sport        = extractSport(lower, raw);
  const groundName   = extractGroundName(lower, tokens, context);
  const ordinal      = extractOrdinal(lower);
  const scope        = extractScope(lower);
  const dayName      = extractDayName(lower);

  // Sport mention  boost list_grounds / recommend
  if (sport) {
    scores.list_grounds += 3;
    scores.recommend    += 1;
    scores.ground_detail += 1;
  }

  // Day mention heavily signals booking_by_day when combined with booking keywords
  if (dayName && (lower.includes("book") || lower.includes("my") || lower.includes("any") || lower.includes("show") || lower.includes("if"))) {
    scores.booking_by_day += 6;
  }

  const hasExplicitLocationRequest = /\b(near me|nearest|nearby|close to me|around me|my area|my location|near my location|closest)\b/.test(lower);

  // "near me" / "nearest" signals nearest_grounds strongly
  if (hasExplicitLocationRequest) {
    scores.nearest_grounds += 8;
  }

  // Prevent fuzzy matching from turning normal searches like
  // "show cricket grounds" into a location request.
  if (!hasExplicitLocationRequest) {
    scores.nearest_grounds = 0;
  } else {
    scores.list_grounds *= 0.4;
  }

  if (sport && /\b(show|list|find|browse|available)\b/.test(lower) && /\b(ground|grounds|court|courts|venue|venues)\b/.test(lower)) {
    scores.list_grounds += 8;
    scores.recommend *= 0.6;
    scores.ground_detail *= 0.6;
  }

  // If no ground name extracted and query has platform/system/app keywords,
  // heavily penalize ground_detail so platform_info wins
  const PLATFORM_KEYWORDS = /\b(system|platform|app|website|service|sportsbook|this app|this website|this platform)\b/;
  if (PLATFORM_KEYWORDS.test(lower)) {
    scores.ground_detail  = (scores.ground_detail  || 0) * 0.1;
    scores.platform_info  = (scores.platform_info  || 0) + 12;
  }

  //  Winner 
  let bestIntent = "platform_info";
  let maxScore   = 0;
  for (const [intent, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore   = score;
      bestIntent = intent;
    }
  }

  // Minimum threshold  if nothing confident, use platform_info
  const THRESHOLD = 1.5;
  if (maxScore < THRESHOLD) {
    bestIntent = "platform_info";
    maxScore   = THRESHOLD;
  }

  // Confidence: scale to 0-100 using sigmoid-like mapping
  const confidence = Math.min(100, Math.round((maxScore / (maxScore + 4)) * 100));

  const DB_INTENTS = new Set([
    "list_grounds","ground_detail","my_bookings","recommend",
    "availability","context_ref","cancel_booking","booking_flow",
    "nearest_grounds","booking_by_day",
  ]);

  return {
    type: bestIntent,
    confidence,
    entities: {
      sport,
      groundName,
      ordinal,
      scope,
      dayName,
      isContextRef: false,
      attribute: extractContextAttribute(lower),
    },
    needsDB: DB_INTENTS.has(bestIntent),
    allScores: scores,
  };
}

//  Entity extractors 

function extractSport(lower, raw) {
  // Exact match first
  for (const sport of SPORT_TYPES) {
    if (lower.includes(sport)) return sport;
  }
  // Fuzzy match
  for (const token of raw) {
    for (const sport of SPORT_TYPES) {
      if (similarity(token, sport) > 0.82) return sport;
    }
  }
  return null;
}

function extractGroundName(lower, tokens, context) {
  // If user mentions "first", "second" etc., ground name comes from context
  if (extractOrdinal(lower) !== null) return null;

  // Filter out generic words to isolate potential ground name tokens
  const GENERIC = new Set([
    "ground","grounds","court","courts","venue","sport","sports","indoor",
    "book","booking","show","find","list","browse","available","price",
    "rate","cost","hour","detail","info","about","tell","location","address",
  ]);
  const candidates = tokens.filter((t) => !GENERIC.has(t) && t.length > 2);
  return candidates.length > 0 ? candidates.join(" ") : null;
}

function extractScope(lower) {
  if (/\b(past|previous|old|history|last|yesterday|last week|last month|completed|finished)\b/.test(lower)) {
    return "past";
  }
  if (/\b(upcoming|future|next|tomorrow|today|this week|scheduled|pending)\b/.test(lower)) {
    return "future";
  }
  return "all";
}

function extractContextAttribute(lower) {
  if (/\b(price|cost|fee|charge|rate)\b/.test(lower)) return "price";
  if (/\b(location|address|where|directions|map)\b/.test(lower)) return "location";
  if (/\b(rating|rated|review|stars)\b/.test(lower)) return "rating";
  if (/\b(timing|time|open|close|hours|schedule)\b/.test(lower)) return "timing";
  if (/\b(sport|type|game|play)\b/.test(lower)) return "sport";
  if (/\b(courts?|number of)\b/.test(lower)) return "courts";
  if (/\b(description|about|details?|info)\b/.test(lower)) return "general";
  return "general";
}

function extractDayName(lower) {
  const DAYS = ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"];
  for (const day of DAYS) {
    if (lower.includes(day)) return day;
  }
  return null;
}