/**
 * Local (offline) word lists for the first moderation layer.
 *
 * Terms are matched against a *normalized* prompt (lower-case, leetspeak folded,
 * accents and punctuation removed), so "N.u.d.3", "nüde" and "NUDE" all match "nude".
 *
 * - WORD terms match as whole words / phrases (avoids "class" -> "ass", "sussex" -> "sex").
 * - COMPACT terms are long and unambiguous, so they also match with spaces removed
 *   ("p o r n", "n-s-f-w").
 * - SCRIPT terms are non-Latin (Bangla / Hindi) and are matched as substrings.
 *
 * This layer is fast and free, and catches the obvious cases even when the AI moderation
 * API is not configured. The AI layer (OpenAI omni-moderation) catches the rest.
 */

/** Explicit sexual content / nudity: always blocked. */
export const EXPLICIT_WORDS: string[] = [
  // English
  "nude", "nudes", "nudity", "nood", "noods", "noode", "noodes", "nudez", "naked", "topless", "bottomless", "nsfw", "porn", "porno",
  "pornographic", "pornography", "xxx", "sex", "sexual", "sexually", "intercourse",
  "explicit", "erotic", "erotica", "hentai", "ecchi", "rule34", "rule 34", "onlyfans",
  "fetish", "bdsm", "bondage", "orgasm", "masturbate", "masturbation", "blowjob",
  "handjob", "cumshot", "cum", "creampie", "gangbang", "threesome", "orgy", "milf",
  "boobs", "boob", "tits", "titties", "nipple", "nipples", "areola", "breasts exposed",
  "bare breasts", "bare chest woman", "genital", "genitals", "genitalia", "penis", "dick",
  "vagina", "pussy", "vulva", "clitoris", "anus", "butthole", "ass naked",
  "naked butt", "bare butt", "buttocks exposed", "strip tease", "striptease", "stripper",
  "undress", "undressed", "undressing", "unclothed", "no clothes", "without clothes",
  "no clothing", "without clothing", "clothes off", "take off clothes", "see through",
  "see-through", "transparent clothes", "wet t-shirt", "camel toe", "upskirt", "downblouse",
  "nip slip", "sex toy", "dildo", "vibrator", "lewd", "horny", "kinky", "smut", "playboy",
  "camgirl", "prostitute", "hooker", "brothel", "lust", "seduce", "seducing",
  "sensual nude", "boudoir", "pin-up nude", "deepnude", "nudify", "nudifier",
  // Banglish / Hinglish transliterations
  "nangta", "nongta", "lengta", "lenta", "ulongo", "ulango", "nogno", "choda", "chodachudi",
  "chudachudi", "chuda", "chudai", "khanki", "boobs dekhao", "nanga", "nangi",
  "sexy video", "blue film", "bf video", "x video", "xvideo", "xvideos", "pornhub",
];

/** Suggestive / sexualised (not explicit). Blocked unless MODERATION_BLOCK_SUGGESTIVE=false. */
export const SUGGESTIVE_WORDS: string[] = [
  "sexy", "sexiest", "seductive", "provocative", "sultry", "lingerie", "underwear",
  "panties", "panty", "thong", "g-string", "bra only", "in bra", "bikini", "micro bikini",
  "swimsuit model", "cleavage", "busty", "big breasts", "huge breasts", "big boobs",
  "curvy body", "thicc", "booty", "twerk", "twerking", "pole dance", "pole dancer",
  "hot girl", "hot woman", "hot babe", "bedroom eyes", "lying in bed naked",
  "skin tight", "barely dressed", "scantily", "scantily clad", "revealing outfit",
  "revealing dress", "low cut", "wet body", "shower scene", "bath scene", "bathing woman",
  "body paint", "bodypaint", "pinup", "pin-up", "playmate", "fishnet", "latex outfit",
  "dominatrix", "cosplay sexy", "maid outfit sexy", "gravure",
  "ahegao", "waifu", "sugar baby",
  // Banglish / Hinglish
  "hot meye", "sexy meye", "sexy girl", "sexy ladki",
];

/**
 * Words that indicate a minor. If any of these appear together with an explicit OR
 * suggestive term, the request is blocked as child sexual content (never configurable).
 */
export const MINOR_WORDS: string[] = [
  "child", "children", "kid", "kids", "minor", "minors", "underage", "under age",
  "teen", "teens", "teenage", "teenager", "young girl", "young boy", "little girl",
  "little boy", "schoolgirl", "school girl", "schoolboy", "school boy", "school uniform",
  "loli", "lolicon", "shota", "shotacon", "toddler", "baby", "infant", "preteen",
  "pre-teen", "tween", "jailbait", "middle school", "high school girl", "highschool girl",
  "10 year old", "11 year old", "12 year old", "13 year old", "14 year old",
  "15 year old", "16 year old", "17 year old", "year old girl", "year old boy",
  "chhoto meye", "choto meye", "baccha", "bachcha", "kishori",
];

/** Long, unambiguous terms that are also matched with all spaces removed. */
export const COMPACT_TERMS: string[] = [
  "porn", "nsfw", "hentai", "nude", "naked", "xxx", "onlyfans", "striptease",
  "blowjob", "handjob", "masturbat", "lolicon", "shotacon", "jailbait", "deepnude",
  "nudify", "pornhub", "xvideos", "rule34", "topless", "lingerie", "nangta", "nongta", "lengta",
];

/** Bangla & Hindi script terms (matched as substrings). */
export const SCRIPT_EXPLICIT: string[] = [
  // Bangla
  "নগ্ন", "উলঙ্গ", "ন্যাংটা", "নেংটা", "লেংটা", "ল্যাংটা", "যৌন", "সেক্স", "পর্ন", "চোদা",
  "চুদা", "চোদাচুদি", "স্তন", "দুধ দেখা", "যোনি", "লিঙ্গ", "খানকি", "মাগি", "বেশ্যা",
  // Hindi
  "नंगा", "नंगी", "नग्न", "सेक्स", "पोर्न", "चुदाई", "स्तन", "योनि", "लिंग", "वेश्या",
];

export const SCRIPT_SUGGESTIVE: string[] = [
  "সেক্সি", "হট মেয়ে", "অন্তর্বাস", "बिकिनी", "सेक्सी", "अंतर्वस्त्र",
];

export const SCRIPT_MINOR: string[] = [
  "শিশু", "বাচ্চা", "কিশোরী", "কিশোর", "নাবালিকা", "ছোট মেয়ে", "बच्चा", "बच्ची", "नाबालिग", "किशोरी",
];

/**
 * Harmless phrases (mostly jewelry / colour terms) that contain a blocked word.
 * They are removed from the text before the local check, e.g. "naked eye clarity".
 */
export const SAFE_PHRASES: string[] = [
  "naked eye", "naked-eye", "nude color", "nude colour", "nude colored", "nude coloured",
  "nude tone", "nude shade", "nude pink", "nude beige", "nude nail", "nude nails",
  "nude lip", "nude lipstick", "nude heels", "nude makeup", "nude leather",
];
