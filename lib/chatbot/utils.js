/**
 * lib/chatbot/utils.js
 * ════════════════════════════════════════════════════════════════
 * Core NLP utility functions:
 *  - Levenshtein-based similarity
 *  - Tokenizer with stop-word removal
 *  - Stemmer (suffix stripping)
 *  - Synonym expansion
 *  - N-gram generator
 * No external libraries. Pure JavaScript.
 * ════════════════════════════════════════════════════════════════
 */

// ── Stop words ────────────────────────────────────────────────────
export const STOP_WORDS = new Set([
  "a","an","the","is","it","its","in","on","at","of","for","to","be",
  "are","was","were","been","being","have","has","had","do","does","did",
  "will","would","could","should","shall","may","might","must","can",
  "i","me","my","we","our","you","your","he","she","they","them","their",
  "this","that","these","those","what","which","who","whom","whose",
  "when","where","why","how","and","or","but","so","yet","nor","not",
  "no","yes","ok","okay","hi","hey","hello","thanks","thank","please",
  "with","by","from","up","about","into","through","during","before",
  "after","just","any","some","all","each","every","get","got","let",
  "like","know","want","need","make","see","show","tell","give","take",
  "come","go","look","use","find","think","say","also","then","than",
  "there","here","both","few","more","most","other","too","very","well",
  "still","even","back","only","own","same","so","than","too","very",
]);

// ── Synonym map ───────────────────────────────────────────────────
// Each key normalises to a canonical form used in intent matching
export const SYNONYMS = {
  // Booking actions
  "reserve":    "book",
  "schedule":   "book",
  "purchase":   "book",
  "order":      "book",
  "rent":       "book",
  "hire":       "book",
  "slot":       "book",
  "appointment":"book",
  // Ground / facility
  "court":      "ground",
  "field":      "ground",
  "arena":      "ground",
  "facility":   "ground",
  "venue":      "ground",
  "pitch":      "ground",
  "complex":    "ground",
  "centre":     "ground",
  "center":     "ground",
  "hall":       "ground",
  "stadium":    "ground",
  "club":       "ground",
  // Show / list
  "display":    "show",
  "list":       "show",
  "view":       "show",
  "see":        "show",
  "browse":     "show",
  "search":     "show",
  "find":       "show",
  "fetch":      "show",
  // Price
  "cost":       "price",
  "fee":        "price",
  "charge":     "price",
  "rate":       "price",
  "amount":     "price",
  "how much":   "price",
  // Cancel
  "cancel":     "cancel",
  "refund":     "cancel",
  "return":     "cancel",
  // Help
  "assist":     "help",
  "support":    "help",
  "guide":      "help",
  // Location
  "address":    "location",
  "where":      "location",
  "directions": "location",
  "map":        "location",
  // Sport aliases
  "soccer":     "football",
  "futbol":     "football",
  "footy":      "football",
  "ping pong":  "table tennis",
  "squash":     "badminton",
  // Recommendations
  "suggest":    "recommend",
  "best":       "recommend",
  "top":        "recommend",
  "popular":    "recommend",
  "favourite":  "recommend",
  "favorite":   "recommend",
  "good":       "recommend",
};

// ── Simple suffix stemmer ─────────────────────────────────────────
const SUFFIXES = [
  "ing","tion","ations","ness","ment","er","est","ed","ly","ies","es","s"
];

export function stem(word) {
  if (word.length <= 4) return word;
  for (const suffix of SUFFIXES) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
      return word.slice(0, word.length - suffix.length);
    }
  }
  return word;
}

// ── Levenshtein distance ──────────────────────────────────────────
export function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

/**
 * Similarity score 0-1 between two strings.
 * Uses Levenshtein distance normalised by max length.
 */
export function similarity(a, b) {
  if (!a || !b) return 0;
  a = a.toLowerCase().trim();
  b = b.toLowerCase().trim();
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

/**
 * Best similarity between a token and any word in a phrase.
 * e.g. similarity("footbal", "football ground") → ~0.88
 */
export function tokenPhraseMatch(token, phrase) {
  const words = phrase.toLowerCase().split(/\s+/);
  return Math.max(...words.map((w) => similarity(token, w)));
}

// ── Tokenizer ─────────────────────────────────────────────────────
/**
 * Tokenize a raw string into cleaned, stemmed tokens.
 * Steps:
 *  1. Lowercase + strip punctuation
 *  2. Split on whitespace
 *  3. Apply synonym expansion
 *  4. Remove stop words
 *  5. Stem each token
 *  6. Remove tokens < 2 chars
 */
export function tokenize(text, { stem: doStem = true, stopwords: removeStops = true } = {}) {
  if (!text) return [];

  // Expand multi-word synonyms first
  let processed = text.toLowerCase();
  for (const [syn, canonical] of Object.entries(SYNONYMS)) {
    if (syn.includes(" ")) {
      processed = processed.replaceAll(syn, canonical);
    }
  }

  // Strip punctuation except apostrophes
  processed = processed.replace(/[^a-z0-9'\s]/g, " ");

  const tokens = processed
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/'/g, ""))           // remove apostrophes
    .map((t) => SYNONYMS[t] || t)              // single-word synonym expansion
    .filter((t) => !removeStops || !STOP_WORDS.has(t))
    .filter((t) => t.length >= 2)
    .map((t) => (doStem ? stem(t) : t));

  return [...new Set(tokens)]; // deduplicate
}

/**
 * Raw tokens — no stop word removal, no stemming.
 * Used for phrase-level analysis.
 */
export function rawTokens(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
}

// ── N-gram generator ──────────────────────────────────────────────
/**
 * Generate bigrams and trigrams from raw token list.
 * e.g. ["show","cricket","grounds"] → ["show cricket","cricket grounds","show cricket grounds"]
 */
export function ngrams(tokens, maxN = 3) {
  const result = [];
  for (let n = 2; n <= Math.min(maxN, tokens.length); n++) {
    for (let i = 0; i <= tokens.length - n; i++) {
      result.push(tokens.slice(i, i + n).join(" "));
    }
  }
  return result;
}

/**
 * Jaccard similarity between two token sets.
 * Good for comparing sets of keywords.
 */
export function jaccard(setA, setB) {
  const a = new Set(setA);
  const b = new Set(setB);
  const intersection = [...a].filter((x) => b.has(x)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Check if query is a pronoun-only reference (it, its, that, first one, etc.)
 * Used to detect context-dependent follow-ups.
 */
export function isContextualRef(text) {
  const lower = text.toLowerCase().trim();
  return /^(it|its|that|this|there|their|the first|first one|second one|that one|the one|same|above)(\s+.*)?$/.test(lower)
    || /\b(its (price|location|address|rating|timing|detail|info|name|sport))\b/.test(lower);
}

/**
 * Detect ordinal references: "first", "second", "1st", "2nd", "the first one"
 * Returns 0-based index or null.
 */
export function extractOrdinal(text) {
  const lower = text.toLowerCase();
  const map = {
    "first":1,"1st":1,"one":1,"second":2,"2nd":2,"two":2,
    "third":3,"3rd":3,"three":3,"fourth":4,"4th":4,"four":4,
    "fifth":5,"5th":5,"five":5,
  };
  for (const [word, num] of Object.entries(map)) {
    if (lower.includes(word)) return num - 1; // 0-based
  }
  return null;
}