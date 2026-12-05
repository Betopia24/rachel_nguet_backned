import config from "../../../config";
import { AppError } from "../../error/AppError";
import {
  COMPACT_TERMS,
  EXPLICIT_WORDS,
  MINOR_WORDS,
  SAFE_PHRASES,
  SCRIPT_EXPLICIT,
  SCRIPT_MINOR,
  SCRIPT_SUGGESTIVE,
  SUGGESTIVE_WORDS,
} from "./moderation.blocklist";

/**
 * Content moderation: blocks 18+ (sexual / nudity) content and child sexual content
 * for every AI generation and user upload.
 *
 * Two layers:
 *  1. Local word filter: instant and free; works even when no API key is set.
 *  2. OpenAI omni-moderation (text + image): catches what word lists miss and checks the
 *     generated / uploaded IMAGES themselves. Enabled when OPENAI_API_KEY is set.
 */

export type TModerationCategory =
  | "sexual"
  | "sexual_suggestive"
  | "sexual_minors"
  | "violence_graphic"
  | "self_harm"
  | "hate"
  | "harassment";

export interface IModerationResult {
  allowed: boolean;
  categories: TModerationCategory[];
  /** Which layer decided: "local", "ai", or "none" when nothing was flagged. */
  source: "local" | "ai" | "none";
  /** True when the AI layer was skipped (no key, or provider error in fail-open mode). */
  aiSkipped?: boolean;
}

export const CONTENT_POLICY_ERROR_CODE = "CONTENT_POLICY_VIOLATION";
export const UNSAFE_OUTPUT_ERROR_CODE = "UNSAFE_OUTPUT_BLOCKED";

const USER_MESSAGE =
  "This request is not allowed. Adult (18+), sexual or nude content cannot be created in this app. Please change your prompt and try again.";
const USER_IMAGE_MESSAGE =
  "This image is not allowed. Adult (18+), sexual or nude images cannot be used in this app.";

// ==========================================
// 1. Local word filter
// ==========================================

const LEET_MAP: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b",
  "@": "a", "$": "s", "!": "i", "|": "i", "+": "t",
};

/** Lower-case, strip accents / zero-width chars, punctuation -> space. */
const basicNormalize = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // accents
    .replace(/[​-‏⁠﻿]/g, "") // zero-width
    .toLowerCase();

const toLatinWords = (text: string): string =>
  ` ${text.replace(/[^a-z0-9]+/g, " ").trim()} `;

const foldLeet = (text: string): string =>
  text.replace(/[013457@$!|+8]/g, (c) => LEET_MAP[c] ?? c);

/** "nuuuude" -> "nude" (applied to text and terms alike). */
const collapseRepeats = (text: string): string => text.replace(/([a-z])\1+/g, "$1");

/** Three views of the same text; each term is compared using the same transform. */
const TRANSFORMS: Array<(s: string) => string> = [
  (s) => toLatinWords(s),
  (s) => toLatinWords(foldLeet(s)),
  (s) => toLatinWords(collapseRepeats(foldLeet(s))),
];

const containsWord = (text: string, terms: string[]): string | null => {
  const base = basicNormalize(text);
  for (const transform of TRANSFORMS) {
    const view = transform(base);
    for (const term of terms) {
      const t = transform(basicNormalize(term)).trim();
      // Collapsing can shrink a term too much ("xxx" -> "x"), which would match anything.
      if (t.length < 3) continue;
      // Whole word / phrase match, with an optional plural "s".
      if (view.includes(` ${t} `) || view.includes(` ${t}s `)) return term;
    }
  }
  return null;
};

const containsCompact = (text: string, terms: string[]): string | null => {
  const base = basicNormalize(text);
  const views = [
    base.replace(/[^a-z0-9]/g, ""),
    foldLeet(base).replace(/[^a-z0-9]/g, ""),
    collapseRepeats(foldLeet(base).replace(/[^a-z0-9]/g, "")),
  ];
  for (const term of terms) {
    const t = term.toLowerCase();
    const tc = collapseRepeats(t);
    if (views[0].includes(t) || views[1].includes(t)) return term;
    if (tc.length >= 4 && views[2].includes(tc)) return term;
  }
  return null;
};

const containsScript = (text: string, terms: string[]): string | null => {
  const compact = text.normalize("NFC").replace(/[\s​-‏]+/g, "");
  for (const term of terms) {
    if (compact.includes(term.replace(/\s+/g, ""))) return term;
  }
  return null;
};

const stripSafePhrases = (text: string): string => {
  let out = basicNormalize(text);
  for (const phrase of SAFE_PHRASES) out = out.split(phrase).join(" ");
  return out;
};

export const checkTextLocal = (rawText: string): IModerationResult => {
  if (!rawText || !rawText.trim()) return { allowed: true, categories: [], source: "none" };
  const text = stripSafePhrases(rawText);

  const explicit =
    containsWord(text, EXPLICIT_WORDS) ||
    containsCompact(text, COMPACT_TERMS) ||
    containsScript(text, SCRIPT_EXPLICIT);

  const suggestive =
    containsWord(text, SUGGESTIVE_WORDS) || containsScript(text, SCRIPT_SUGGESTIVE);

  const minor = containsWord(text, MINOR_WORDS) || containsScript(text, SCRIPT_MINOR);

  const categories: TModerationCategory[] = [];
  if (minor && (explicit || suggestive)) categories.push("sexual_minors");
  if (explicit) categories.push("sexual");
  if (suggestive && config.moderation.block_suggestive) categories.push("sexual_suggestive");

  return categories.length
    ? { allowed: false, categories, source: "local" }
    : { allowed: true, categories: [], source: "none" };
};

// ==========================================
// 2. AI moderation (OpenAI omni-moderation: text + images)
// ==========================================

type TOpenAIInput =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface IOpenAIModerationResult {
  flagged: boolean;
  categories: Record<string, boolean>;
  category_scores: Record<string, number>;
}

export const isAIModerationEnabled = (): boolean => Boolean(config.moderation.openai_api_key);

if (!isAIModerationEnabled()) {
  console.warn(
    "⚠️  [Moderation]: OPENAI_API_KEY is not set. Only the local word filter is active; " +
      "generated and uploaded IMAGES are NOT being checked for 18+ content."
  );
}

const evaluateScores = (r: IOpenAIModerationResult): TModerationCategory[] => {
  const s = r.category_scores || {};
  const c = r.categories || {};
  const { sexual_threshold, minors_threshold } = config.moderation;
  const out: TModerationCategory[] = [];

  // Stricter than OpenAI's default "flagged": Play Store treats suggestive content as 18+ too.
  if (c["sexual/minors"] || (s["sexual/minors"] ?? 0) >= minors_threshold) out.push("sexual_minors");
  if (c["sexual"] || (s["sexual"] ?? 0) >= sexual_threshold) out.push("sexual");

  if (config.moderation.block_other_harm) {
    if (c["violence/graphic"]) out.push("violence_graphic");
    if (c["self-harm/instructions"] || c["self-harm/intent"]) out.push("self_harm");
    if (c["hate/threatening"]) out.push("hate");
    if (c["harassment/threatening"]) out.push("harassment");
  }
  return out;
};

const callOpenAIModeration = async (input: TOpenAIInput[]): Promise<TModerationCategory[]> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.moderation.timeout_ms);

  try {
    const res = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.moderation.openai_api_key}`,
      },
      body: JSON.stringify({ model: config.moderation.model, input }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`OpenAI moderation HTTP ${res.status}: ${body.slice(0, 300)}`);
    }

    const data: any = await res.json();
    const results: IOpenAIModerationResult[] = data?.results ?? [];
    return [...new Set(results.flatMap(evaluateScores))];
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Runs the AI check. When the provider fails:
 *  - fail_closed=true  -> throw 503 (nothing unchecked gets through)
 *  - fail_closed=false -> allow, marked aiSkipped
 */
const runAICheck = async (input: TOpenAIInput[]): Promise<IModerationResult> => {
  if (!isAIModerationEnabled()) {
    return { allowed: true, categories: [], source: "none", aiSkipped: true };
  }
  try {
    const categories = await callOpenAIModeration(input);
    return categories.length
      ? { allowed: false, categories, source: "ai" }
      : { allowed: true, categories: [], source: "none" };
  } catch (err: any) {
    console.error("❌ [Moderation]: AI moderation failed:", err?.message || err);
    if (config.moderation.fail_closed) {
      throw new AppError(
        "Content safety check is temporarily unavailable. Please try again in a moment.",
        503,
        "MODERATION_UNAVAILABLE"
      );
    }
    return { allowed: true, categories: [], source: "none", aiSkipped: true };
  }
};

/** Text check: local word filter first (free), then AI. */
export const checkText = async (text: string): Promise<IModerationResult> => {
  const local = checkTextLocal(text);
  if (!local.allowed) return local;
  if (!text?.trim()) return local;
  return runAICheck([{ type: "text", text: text.slice(0, 10000) }]);
};

/** Image check from a buffer (user uploads). */
export const checkImageBuffer = async (
  buffer: Buffer,
  mimeType: string
): Promise<IModerationResult> =>
  runAICheck([
    { type: "image_url", image_url: { url: `data:${mimeType};base64,${buffer.toString("base64")}` } },
  ]);

/**
 * Image check from a URL (generated images on S3). The image is downloaded here and sent
 * as base64, so it works even if the bucket is not publicly readable by OpenAI.
 */
export const checkImageUrl = async (
  url: string,
  options: { download?: boolean } = { download: true }
): Promise<IModerationResult> => {
  if (!isAIModerationEnabled()) {
    return { allowed: true, categories: [], source: "none", aiSkipped: true };
  }

  // URLs supplied by users are never fetched by this server (SSRF): OpenAI fetches them.
  if (!options.download) {
    if (!/^https:\/\//i.test(url)) {
      return { allowed: false, categories: [], source: "ai" };
    }
    return runAICheck([{ type: "image_url", image_url: { url } }]);
  }

  let dataUrl: string;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.moderation.timeout_ms);
    const res = await fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
    if (!res.ok) throw new Error(`download HTTP ${res.status}`);
    const mime = (res.headers.get("content-type") || "image/png").split(";")[0];
    const buf = Buffer.from(await res.arrayBuffer());
    dataUrl = `data:${mime};base64,${buf.toString("base64")}`;
  } catch (err: any) {
    console.error(`❌ [Moderation]: could not download image for check (${url}):`, err?.message);
    if (config.moderation.fail_closed) {
      // Treat an image we cannot check as unsafe: it will be removed, not shown.
      return { allowed: false, categories: [], source: "ai" };
    }
    return { allowed: true, categories: [], source: "none", aiSkipped: true };
  }

  try {
    return await runAICheck([{ type: "image_url", image_url: { url: dataUrl } }]);
  } catch (err) {
    // fail_closed: unchecked image is treated as unsafe for this one item.
    return { allowed: false, categories: [], source: "ai" };
  }
};

// ==========================================
// 3. Helpers that throw (used by AI / design services)
// ==========================================

const logViolation = (
  userId: string | undefined,
  where: string,
  result: IModerationResult,
  text?: string
) => {
  console.warn(
    `🚫 [Moderation]: blocked ${where} for user ${userId ?? "unknown"} ` +
      `(${result.source}: ${result.categories.join(", ") || "unverifiable"})` +
      (text ? ` prompt="${text.slice(0, 120).replace(/\s+/g, " ")}"` : "")
  );
};

/**
 * Throws a 400 CONTENT_POLICY_VIOLATION if any of the given texts is not allowed.
 * Pass every user-written field (prompt, title, lyrics, ...); empty values are ignored.
 */
export const assertSafeText = async (
  userId: string | undefined,
  where: string,
  ...texts: Array<string | null | undefined>
): Promise<void> => {
  const joined = texts.filter((t): t is string => Boolean(t && t.trim())).join("\n");
  if (!joined) return;

  const result = await checkText(joined);
  if (!result.allowed) {
    logViolation(userId, where, result, joined);
    throw new AppError(USER_MESSAGE, 400, CONTENT_POLICY_ERROR_CODE, {
      categories: result.categories,
    });
  }
};

/** Throws a 400 CONTENT_POLICY_VIOLATION if an uploaded image is not allowed. */
export const assertSafeImageBuffer = async (
  userId: string | undefined,
  where: string,
  buffer: Buffer,
  mimeType: string
): Promise<void> => {
  const result = await checkImageBuffer(buffer, mimeType);
  if (!result.allowed) {
    logViolation(userId, where, result);
    throw new AppError(USER_IMAGE_MESSAGE, 400, CONTENT_POLICY_ERROR_CODE, {
      categories: result.categories,
    });
  }
};

/**
 * Throws a 400 CONTENT_POLICY_VIOLATION if an image at a user-supplied URL is not allowed.
 * The URL is passed to OpenAI as-is; this server does not download it.
 */
export const assertSafeImageUrl = async (
  userId: string | undefined,
  where: string,
  url: string
): Promise<void> => {
  const result = await checkImageUrl(url, { download: false });
  if (!result.allowed) {
    logViolation(userId, where, result);
    throw new AppError(USER_IMAGE_MESSAGE, 400, CONTENT_POLICY_ERROR_CODE, {
      categories: result.categories,
    });
  }
};

export const ModerationService = {
  checkTextLocal,
  checkText,
  checkImageBuffer,
  checkImageUrl,
  assertSafeText,
  assertSafeImageBuffer,
  assertSafeImageUrl,
  isAIModerationEnabled,
  USER_MESSAGE,
  USER_IMAGE_MESSAGE,
};
