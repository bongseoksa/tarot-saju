// Request validation and abuse policy for the interpret Edge Function
// (supabase/functions/_shared/guard.ts, also used by scripts/local-proxy.mjs).
import { describe, it, expect, vi } from "vitest";
import {
  validateReadingRequest,
  parseAllowedOrigins,
  isOriginAllowed,
  corsHeaders,
  parseTimeoutMs,
  fetchWithTimeout,
  maxOutputTokens,
  createRateLimiter,
  clientIp,
  DEFAULT_LLM_TIMEOUT_MS,
} from "../../../../supabase/functions/_shared/guard.ts";
import { THEMES, TAROT_CARDS } from "@tarot-saju/shared";

const known = {
  themeIds: THEMES.map((t) => t.id),
  cardIds: TAROT_CARDS.map((c) => c.id),
};

const goodCards = [
  { cardId: 0, positionIndex: 0, isReversed: false },
  { cardId: 13, positionIndex: 1, isReversed: true },
  { cardId: 21, positionIndex: 2, isReversed: false },
];

describe("validateReadingRequest", () => {
  it("accepts a valid summary request and returns a clean copy", () => {
    const result = validateReadingRequest(
      { themeId: "daily-today", cards: goodCards, mode: "summary", extra: "x" },
      known,
    );
    expect(result).toEqual({
      ok: true,
      value: { themeId: "daily-today", cards: goodCards, mode: "summary" },
    });
  });

  it("defaults a missing mode to full", () => {
    const result = validateReadingRequest({ themeId: "daily-today", cards: goodCards }, known);
    expect(result.ok && result.value.mode).toBe("full");
  });

  it.each([
    ["not an object", null],
    ["unknown theme", { themeId: "nope", cards: goodCards }],
    ["missing theme", { cards: goodCards }],
    ["two cards", { themeId: "daily-today", cards: goodCards.slice(0, 2) }],
    ["four cards", { themeId: "daily-today", cards: [...goodCards, { cardId: 5, positionIndex: 2, isReversed: false }] }],
    ["cards not an array", { themeId: "daily-today", cards: "0,1,2" }],
    ["duplicate card ids", { themeId: "daily-today", cards: [goodCards[0], { ...goodCards[1], cardId: 0 }, goodCards[2]] }],
    ["card id out of range", { themeId: "daily-today", cards: [goodCards[0], goodCards[1], { ...goodCards[2], cardId: 22 }] }],
    ["negative card id", { themeId: "daily-today", cards: [{ ...goodCards[0], cardId: -1 }, goodCards[1], goodCards[2]] }],
    ["non-integer card id", { themeId: "daily-today", cards: [{ ...goodCards[0], cardId: 1.5 }, goodCards[1], goodCards[2]] }],
    ["string orientation", { themeId: "daily-today", cards: [{ ...goodCards[0], isReversed: "true" }, goodCards[1], goodCards[2]] }],
    ["missing orientation", { themeId: "daily-today", cards: [{ cardId: 0, positionIndex: 0 }, goodCards[1], goodCards[2]] }],
    ["repeated position", { themeId: "daily-today", cards: [goodCards[0], { ...goodCards[1], positionIndex: 0 }, goodCards[2]] }],
    ["position out of range", { themeId: "daily-today", cards: [goodCards[0], goodCards[1], { ...goodCards[2], positionIndex: 3 }] }],
    ["unknown mode", { themeId: "daily-today", cards: goodCards, mode: "essay" }],
  ])("rejects %s", (_name, body) => {
    const result = validateReadingRequest(body, known);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/\S/);
  });
});

describe("origin allowlist", () => {
  it("parses a comma list and trims entries", () => {
    expect(parseAllowedOrigins(" https://a.app, https://b.app ,,")).toEqual([
      "https://a.app",
      "https://b.app",
    ]);
    expect(parseAllowedOrigins(undefined)).toEqual([]);
  });

  it("allows only listed origins when the list is set", () => {
    const allowed = ["https://jeomhana.app"];
    expect(isOriginAllowed("https://jeomhana.app", allowed)).toBe(true);
    expect(isOriginAllowed("https://evil.example", allowed)).toBe(false);
    expect(isOriginAllowed("http://localhost:5173", allowed)).toBe(false);
  });

  it("allows only localhost when the list is empty (local development)", () => {
    expect(isOriginAllowed("http://localhost:5182", [])).toBe(true);
    expect(isOriginAllowed("http://127.0.0.1:5173", [])).toBe(true);
    expect(isOriginAllowed("https://evil.example", [])).toBe(false);
    expect(isOriginAllowed("http://localhost.evil.example", [])).toBe(false);
  });

  it("lets requests without an Origin header through (not a browser)", () => {
    expect(isOriginAllowed(null, ["https://jeomhana.app"])).toBe(true);
  });

  it("echoes an allowed origin and never sends a wildcard", () => {
    const allowed = ["https://jeomhana.app"];
    expect(corsHeaders("https://jeomhana.app", allowed)["Access-Control-Allow-Origin"]).toBe(
      "https://jeomhana.app",
    );
    const denied = corsHeaders("https://evil.example", allowed);
    expect(denied["Access-Control-Allow-Origin"]).toBeUndefined();
    expect(denied.Vary).toBe("Origin");
  });
});

describe("upstream timeout", () => {
  it("parses LLM_TIMEOUT_MS with a 20 s default", () => {
    expect(DEFAULT_LLM_TIMEOUT_MS).toBe(20_000);
    expect(parseTimeoutMs(undefined)).toBe(20_000);
    expect(parseTimeoutMs("5000")).toBe(5000);
    expect(parseTimeoutMs("abc")).toBe(20_000);
    expect(parseTimeoutMs("0")).toBe(20_000);
  });

  it("aborts a fetch that takes longer than the timeout", async () => {
    vi.useFakeTimers();
    const slowFetch = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const pending = fetchWithTimeout(slowFetch as unknown as typeof fetch, "http://x", {}, 1000);
    const assertion = expect(pending).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(1001);
    await assertion;
    vi.useRealTimers();
  });

  it("returns the response and a cancel handle when the fetch is fast", async () => {
    const res = new Response("ok");
    const fastFetch = vi.fn(async () => res);
    const { response, clear } = await fetchWithTimeout(
      fastFetch as unknown as typeof fetch,
      "http://x",
      {},
      1000,
    );
    expect(response).toBe(res);
    clear();
  });
});

describe("output cap", () => {
  it("caps output tokens per mode", () => {
    expect(maxOutputTokens("summary")).toBeLessThan(maxOutputTokens("full"));
    expect(maxOutputTokens("summary")).toBeGreaterThan(0);
    expect(maxOutputTokens("full")).toBeLessThanOrEqual(2048);
  });
});

describe("per-IP token bucket", () => {
  it("allows a burst up to capacity, then refills over time", () => {
    let now = 0;
    const limiter = createRateLimiter({ capacity: 3, refillPerSec: 0.5, now: () => now });
    expect([1, 2, 3].map(() => limiter.take("1.1.1.1"))).toEqual([true, true, true]);
    expect(limiter.take("1.1.1.1")).toBe(false);
    expect(limiter.take("2.2.2.2")).toBe(true);
    now += 2000; // one token back
    expect(limiter.take("1.1.1.1")).toBe(true);
    expect(limiter.take("1.1.1.1")).toBe(false);
  });

  it("does not grow without bound", () => {
    const now = 0;
    const limiter = createRateLimiter({ capacity: 1, refillPerSec: 1, maxKeys: 10, now: () => now });
    for (let i = 0; i < 50; i++) limiter.take(`ip-${i}`);
    expect(limiter.size()).toBeLessThanOrEqual(10);
  });
});

describe("clientIp", () => {
  it("uses the first x-forwarded-for entry", () => {
    const headers = new Headers({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" });
    expect(clientIp(headers)).toBe("9.9.9.9");
  });

  it("prefers the address set by Cloudflare, which a client cannot fake", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1", "cf-connecting-ip": "9.9.9.9" }))).toBe("9.9.9.9");
  });

  it("falls back to a fixed key", () => {
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("previous check-in field", () => {
  const base = { themeId: known.themeIds[0], cards: goodCards, mode: "summary" };
  it("accepts a valid previous snapshot and passes it through", () => {
    const previous = { action: "친구에게 연락하기", status: "done", note: "연락했어요" };
    const r = validateReadingRequest({ ...base, previous }, known);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.previous).toEqual(previous);
  });
  it("rejects an unknown status or an over-long text", () => {
    expect(validateReadingRequest({ ...base, previous: { action: "a", status: "maybe", note: "" } }, known).ok).toBe(false);
    expect(validateReadingRequest({ ...base, previous: { action: "가".repeat(81), status: "done", note: "" } }, known).ok).toBe(false);
  });
});

describe("concern field", () => {
  const base = { themeId: known.themeIds[0], cards: goodCards, mode: "summary" };
  it("accepts a trimmed concern up to 60 chars", () => {
    const r = validateReadingRequest({ ...base, concern: "  야근이 많아 지침  " }, known);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.concern).toBe("야근이 많아 지침");
  });
  it("drops an empty concern and rejects one over 60 chars", () => {
    const r = validateReadingRequest({ ...base, concern: "   " }, known);
    expect(r.ok && r.value.concern).toBeFalsy();
    expect(validateReadingRequest({ ...base, concern: "가".repeat(61) }, known).ok).toBe(false);
  });
});

describe("previous reason", () => {
  const base = { themeId: known.themeIds[0], cards: goodCards, mode: "summary" };
  it("passes a known reason and rejects an unknown one", () => {
    const ok = validateReadingRequest({ ...base, previous: { action: "a", status: "failed", note: "", reason: "fear" } }, known);
    expect(ok.ok && ok.value.previous?.reason).toBe("fear");
    expect(validateReadingRequest({ ...base, previous: { action: "a", status: "failed", note: "", reason: "lazy" } }, known).ok).toBe(false);
  });
});

describe("loop-8 request fields", () => {
  const base = { themeId: "love-heart", cards: goodCards };
  it("accepts drafts mode, a known tone and a short last message", () => {
    const r = validateReadingRequest({ ...base, mode: "drafts", tone: "emoji", lastMessage: " 요즘 바빠 " }, known);
    expect(r.ok && r.value.mode).toBe("drafts");
    expect(r.ok && r.value.tone).toBe("emoji");
    expect(r.ok && r.value.lastMessage).toBe("요즘 바빠");
  });
  it("rejects an unknown tone and a long last message", () => {
    expect(validateReadingRequest({ ...base, mode: "drafts", tone: "rude" }, known).ok).toBe(false);
    expect(validateReadingRequest({ ...base, mode: "summary", lastMessage: "가".repeat(61) }, known).ok).toBe(false);
  });
});

describe("validateReadingRequest saju (loop 11)", () => {
  const known = { themeIds: ["career-change"], cardIds: [0, 1, 2] };
  const base = { themeId: "career-change", cards: [0, 1, 2].map((cardId, positionIndex) => ({ cardId, positionIndex, isReversed: false })), mode: "summary" };
  it("accepts a valid day master and ten god", () => {
    const r = validateReadingRequest({ ...base, saju: { dayMaster: "갑", todayTenGod: "정인" } }, known);
    expect(r.ok && r.value.saju).toEqual({ dayMaster: "갑", todayTenGod: "정인" });
  });
  it("rejects anything else, so no birth date can be sent", () => {
    expect(validateReadingRequest({ ...base, saju: { dayMaster: "1995-03-14", todayTenGod: "정인" } }, known).ok).toBe(false);
    expect(validateReadingRequest({ ...base, saju: { dayMaster: "갑", todayTenGod: "x" } }, known).ok).toBe(false);
  });
});

describe("validateReadingRequest context chips (loop 15)", () => {
  const known = { themeIds: ["career-change"], cardIds: [0, 1, 2] };
  const base = { themeId: "career-change", cards: [0, 1, 2].map((cardId, positionIndex) => ({ cardId, positionIndex, isReversed: false })), mode: "summary" };
  it("accepts only the fixed chip texts of the theme's category", () => {
    const ok = validateReadingRequest({ ...base, context: { situation: "제안을 받았어요", want: "옮길지 정하기" } }, known);
    expect(ok.ok && ok.value.context).toEqual({ situation: "제안을 받았어요", want: "옮길지 정하기" });
    expect(validateReadingRequest({ ...base, context: { situation: "자유 문장 아무거나", want: "옮길지 정하기" } }, known).ok).toBe(false);
  });
  it("allows picking only one of the two", () => {
    const r = validateReadingRequest({ ...base, context: { want: "옮길지 정하기" } }, known);
    expect(r.ok && r.value.context).toEqual({ want: "옮길지 정하기" });
  });
});

describe("validateReadingRequest chip detail (loop 16)", () => {
  const known = { themeIds: ["career-change"], cardIds: [0, 1, 2] };
  const base = { themeId: "career-change", cards: [0, 1, 2].map((cardId, positionIndex) => ({ cardId, positionIndex, isReversed: false })), mode: "summary" };
  it("accepts a short detail with a situation chip", () => {
    const r = validateReadingRequest({ ...base, context: { situation: "제안을 받았어요", detail: " 연봉 15%, 스타트업 " } }, known);
    expect(r.ok && r.value.context).toEqual({ situation: "제안을 받았어요", detail: "연봉 15%, 스타트업" });
  });
  it("rejects a detail without a situation, too long, or with contact info", () => {
    expect(validateReadingRequest({ ...base, context: { detail: "연봉 15%" } }, known).ok).toBe(false);
    expect(validateReadingRequest({ ...base, context: { situation: "제안을 받았어요", detail: "가".repeat(41) } }, known).ok).toBe(false);
    expect(validateReadingRequest({ ...base, context: { situation: "제안을 받았어요", detail: "010-1234-5678" } }, known).ok).toBe(false);
  });
});

