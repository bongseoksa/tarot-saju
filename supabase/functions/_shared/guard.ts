/**
 * Request validation and abuse policy for the interpret Edge Function.
 *
 * Pure helpers with no Deno APIs, so the same file is used by
 * supabase/functions/interpret (Deno), scripts/local-proxy.mjs (Node type stripping)
 * and apps/web/src/lib/interpretGuard.test.ts (Vitest).
 * Keep to erasable TypeScript syntax (no enums, namespaces or parameter properties).
 */

export type InterpretMode = "full" | "summary" | "drafts";

export interface ValidCard {
  cardId: number;
  positionIndex: number;
  isReversed: boolean;
}

export interface ValidReadingRequest {
  themeId: string;
  cards: ValidCard[];
  mode: InterpretMode;
  previous?: { action: string; status: "done" | "failed" | "skipped"; note: string; reason?: "fear" | "time" | "effort" | "unsure" };
  concern?: string;
  tone?: "casual" | "polite" | "emoji";
  lastMessage?: string;
  saju?: { dayMaster: string; todayTenGod: string };
  // Loop 15: fixed chip texts only.
  context?: { situation?: string; want?: string; detail?: string };
}

export type ValidationResult =
  | { ok: true; value: ValidReadingRequest }
  | { ok: false; error: string };

export interface KnownIds {
  themeIds: readonly string[];
  cardIds: readonly number[];
}

const CARD_COUNT = 3;
const MODES: readonly InterpretMode[] = ["full", "summary", "drafts"];
const TONES = ["casual", "polite", "emoji"] as const;

import { contextChipsFor, hasContactInfo } from "./contextChips.ts";
import { crisisKind } from "./safety.ts";

const STEMS = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const TEN_GODS = ["비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인"];

export function validateReadingRequest(body: unknown, known: KnownIds): ValidationResult {
  if (typeof body !== "object" || body === null) return { ok: false, error: "body must be an object" };
  const { themeId, cards, mode, previous, concern, tone, lastMessage, saju, context } = body as Record<string, unknown>;

  if (typeof themeId !== "string" || !known.themeIds.includes(themeId)) {
    return { ok: false, error: "unknown themeId" };
  }
  if (mode !== undefined && !MODES.includes(mode as InterpretMode)) {
    return { ok: false, error: "unknown mode" };
  }
  if (!Array.isArray(cards) || cards.length !== CARD_COUNT) {
    return { ok: false, error: `exactly ${CARD_COUNT} cards required` };
  }

  const clean: ValidCard[] = [];
  for (const raw of cards) {
    if (typeof raw !== "object" || raw === null) return { ok: false, error: "invalid card" };
    const { cardId, positionIndex, isReversed } = raw as Record<string, unknown>;
    if (!Number.isInteger(cardId) || !known.cardIds.includes(cardId as number)) {
      return { ok: false, error: "card id out of range" };
    }
    if (!Number.isInteger(positionIndex) || (positionIndex as number) < 0 || (positionIndex as number) >= CARD_COUNT) {
      return { ok: false, error: "position out of range" };
    }
    if (typeof isReversed !== "boolean") return { ok: false, error: "isReversed must be boolean" };
    clean.push({ cardId: cardId as number, positionIndex: positionIndex as number, isReversed });
  }

  if (new Set(clean.map((c) => c.cardId)).size !== CARD_COUNT) {
    return { ok: false, error: "card ids must be unique" };
  }
  if (new Set(clean.map((c) => c.positionIndex)).size !== CARD_COUNT) {
    return { ok: false, error: "positions must be unique" };
  }

  let prev: ValidReadingRequest["previous"];
  if (previous !== undefined) {
    const p = previous as Record<string, unknown> | null;
    const okText = (v: unknown, min: number) => typeof v === "string" && v.length >= min && v.length <= 80;
    if (typeof p !== "object" || p === null || !okText(p.action, 1) || !okText(p.note, 0) ||
        !["done", "failed", "skipped"].includes(p.status as string) ||
        (p.reason !== undefined && !["fear", "time", "effort", "unsure"].includes(p.reason as string))) {
      return { ok: false, error: "invalid previous" };
    }
    prev = {
      action: p.action as string,
      status: p.status as "done" | "failed" | "skipped",
      note: p.note as string,
      ...(p.reason ? { reason: p.reason as "fear" | "time" | "effort" | "unsure" } : {}),
    };
  }

  let cleanConcern: string | undefined;
  if (concern !== undefined) {
    if (typeof concern !== "string") return { ok: false, error: "invalid concern" };
    const trimmed = concern.trim();
    if (trimmed.length > 60) return { ok: false, error: "invalid concern" };
    cleanConcern = trimmed === "" ? undefined : trimmed;
  }
  // Message drafts: tone and the other person's last message
  if (tone !== undefined && !TONES.includes(tone as (typeof TONES)[number])) {
    return { ok: false, error: "invalid tone" };
  }
  let cleanLast: string | undefined;
  if (lastMessage !== undefined) {
    if (typeof lastMessage !== "string") return { ok: false, error: "invalid lastMessage" };
    const trimmed = lastMessage.trim();
    if (trimmed.length > 60) return { ok: false, error: "invalid lastMessage" };
    cleanLast = trimmed === "" ? undefined : trimmed;
  }
  // Loop 11: only a day stem and a ten god name are accepted, so no birth date can reach the server.
  let cleanSaju: { dayMaster: string; todayTenGod: string } | undefined;
  if (saju !== undefined) {
    const s = saju as Record<string, unknown>;
    if (typeof saju !== "object" || saju === null || !STEMS.includes(s.dayMaster as string) || !TEN_GODS.includes(s.todayTenGod as string)) {
      return { ok: false, error: "invalid saju" };
    }
    cleanSaju = { dayMaster: s.dayMaster as string, todayTenGod: s.todayTenGod as string };
  }
  // Loop 15: only the fixed chip texts of this theme's category are accepted.
  let cleanContext: { situation?: string; want?: string; detail?: string } | undefined;
  if (context !== undefined) {
    const chips = contextChipsFor(themeId);
    const c = context as Record<string, unknown>;
    if (!chips || typeof context !== "object" || context === null) return { ok: false, error: "invalid context" };
    if (c.situation !== undefined && !chips.situation.includes(c.situation as string)) return { ok: false, error: "invalid context" };
    if (c.want !== undefined && !chips.want.includes(c.want as string)) return { ok: false, error: "invalid context" };
    // Loop 16: an optional personal fact, only together with a situation chip, never contact info.
    let detail: string | undefined;
    if (c.detail !== undefined) {
      if (typeof c.detail !== "string" || c.situation === undefined) return { ok: false, error: "invalid context" };
      const t = c.detail.trim();
      if (t.length > 40 || hasContactInfo(t)) return { ok: false, error: "invalid context" };
      detail = t === "" ? undefined : t;
    }
    cleanContext = {
      ...(c.situation !== undefined ? { situation: c.situation as string } : {}),
      ...(c.want !== undefined ? { want: c.want as string } : {}),
      ...(detail ? { detail } : {}),
    };
    if (!cleanContext.situation && !cleanContext.want) cleanContext = undefined;
  }

  // The app stops these before sending; this covers direct calls to the server.
  const freeText = [cleanConcern, cleanLast, cleanContext?.detail, prev?.note].filter((t) => t !== undefined);
  if (freeText.some((t) => crisisKind(t))) return { ok: false, error: "safety_stop" };
  if (freeText.some(hasContactInfo)) return { ok: false, error: "contact info not allowed" };

  return {
    ok: true,
    value: {
      themeId,
      cards: clean,
      mode: (mode as InterpretMode | undefined) ?? "full",
      ...(prev ? { previous: prev } : {}),
      ...(cleanConcern ? { concern: cleanConcern } : {}),
      ...(tone ? { tone: tone as (typeof TONES)[number] } : {}),
      ...(cleanLast ? { lastMessage: cleanLast } : {}),
      ...(cleanSaju ? { saju: cleanSaju } : {}),
      ...(cleanContext ? { context: cleanContext } : {}),
    },
  };
}

// ─── Origin allowlist ───────────────────────────────────────────────

/** Parses ALLOWED_ORIGINS ("https://a.app,https://b.app"). */
export function parseAllowedOrigins(value: string | undefined | null): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * An empty allowlist means local development: only localhost origins pass.
 * A missing Origin header is not a browser request; CORS cannot apply, so it passes
 * here and is limited by the rate limiter instead.
 */
export function isOriginAllowed(origin: string | null | undefined, allowed: readonly string[]): boolean {
  if (!origin) return true;
  if (allowed.length === 0) return LOCALHOST_ORIGIN.test(origin);
  return allowed.includes(origin);
}

export function corsHeaders(origin: string | null | undefined, allowed: readonly string[]): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
    Vary: "Origin",
  };
  if (origin && isOriginAllowed(origin, allowed)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

// ─── Upstream timeout and output cap ────────────────────────────────

export const DEFAULT_LLM_TIMEOUT_MS = 20_000;

/** Parses LLM_TIMEOUT_MS; invalid or non-positive values fall back to the default. */
export function parseTimeoutMs(value: string | undefined | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_LLM_TIMEOUT_MS;
}

/**
 * Starts a fetch that is aborted after `ms`. The deadline also covers reading the
 * streamed body; call `clear()` when the stream ends, or `abort()` when the client leaves.
 */
export async function fetchWithTimeout(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  ms: number,
): Promise<{ response: Response; clear: () => void; abort: () => void }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`upstream timeout after ${ms} ms`)), ms);
  const clear = () => clearTimeout(timer);
  const abort = () => {
    clear();
    controller.abort();
  };
  try {
    const response = await fetchFn(url, { ...init, signal: controller.signal });
    return { response, clear, abort };
  } catch (err) {
    clear();
    throw err;
  }
}

// Korean text runs about 1 token per 1-2 characters. Summary asks for 250-350 chars,
// full for 300-1200 chars; the caps leave headroom for headings without allowing runaways.
const MAX_OUTPUT_TOKENS: Record<InterpretMode, number> = { summary: 600, full: 1600, drafts: 300 };

export function maxOutputTokens(mode: InterpretMode): number {
  return MAX_OUTPUT_TOKENS[mode];
}

// ─── Per-IP token bucket ────────────────────────────────────────────

export interface RateLimiterOptions {
  capacity: number;
  refillPerSec: number;
  /** Oldest keys are dropped beyond this many, so memory stays bounded. */
  maxKeys?: number;
  now?: () => number;
}

/**
 * In-memory token bucket keyed by client IP.
 * Per instance only: each Edge Function isolate (and each restart) has its own buckets,
 * so this is a first line against bursts, not a global quota. A global limit needs a
 * shared store (Postgres counter, Redis) or an edge rule (docs/renewal/2026-12-14/08-infra-costs.md).
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const { capacity, refillPerSec, maxKeys = 10_000, now = Date.now } = options;
  const buckets = new Map<string, { tokens: number; at: number }>();

  return {
    take(key: string): boolean {
      const t = now();
      const prev = buckets.get(key);
      let tokens = capacity;
      if (prev) {
        tokens = Math.min(capacity, prev.tokens + ((t - prev.at) / 1000) * refillPerSec);
        buckets.delete(key); // re-insert to keep Map order = least recently used first
      }
      const allowed = tokens >= 1;
      buckets.set(key, { tokens: allowed ? tokens - 1 : tokens, at: t });
      while (buckets.size > maxKeys) {
        const oldest = buckets.keys().next().value as string;
        buckets.delete(oldest);
      }
      return allowed;
    },
    size(): number {
      return buckets.size;
    },
  };
}

// One reading makes one summary request; 3 per 10 s matches the edge rule proposed in
// docs/renewal/2026-12-14/08-infra-costs.md section 6.
export const RATE_LIMIT = { capacity: 3, refillPerSec: 0.3 };

// Cloudflare sets cf-connecting-ip itself; the first x-forwarded-for entry can be written by the client.
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return headers.get("cf-connecting-ip") || forwarded || headers.get("x-real-ip") || "unknown";
}
