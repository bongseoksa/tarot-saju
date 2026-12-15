// The Edge Function bundles a hand-copied module (supabase/functions/_shared/mod.ts).
// These tests fail when that copy drifts from packages/shared.
import { describe, it, expect } from "vitest";
import {
  buildPrompt,
  validateResponse,
  TAROT_CARDS,
  THREE_CARD_SPREAD,
  THEMES,
} from "@tarot-saju/shared";
import type { DrawnCard } from "@tarot-saju/shared";
import * as edge from "../../../../supabase/functions/_shared/mod.ts";

const cards: DrawnCard[] = [
  { cardId: 0, positionIndex: 0, isReversed: false },
  { cardId: 13, positionIndex: 1, isReversed: true },
  { cardId: 21, positionIndex: 2, isReversed: false },
];

const SUMMARY_TEXT = `### 종합 조언
지금은 서두르기보다 한 가지에 마음을 모을 때예요. 앞으로 작은 시도가 길을 열어 줄 거예요. 흐름은 천천히 바뀌고 있어요.

### 한줄 요약
한 가지에 마음을 모아요`;

describe("Edge Function shared module", () => {
  it.each(["full", "summary"] as const)("builds the same %s prompt as packages/shared", (mode) => {
    for (const theme of THEMES) {
      const request = { themeId: theme.id, cards, mode };
      expect(edge.buildPrompt(request, edge.TAROT_CARDS, edge.THREE_CARD_SPREAD)).toBe(
        buildPrompt(request, TAROT_CARDS, THREE_CARD_SPREAD),
      );
    }
  });

  it("builds the same follow-up prompt with concern and previous check-in", () => {
    const request = {
      themeId: THEMES[0].id,
      cards,
      mode: "summary" as const,
      concern: "야근이 많아 지침",
      previous: { action: "차 마시기", status: "failed" as const, note: "시간이 없었어요" },
    };
    expect(edge.buildPrompt(request, edge.TAROT_CARDS, edge.THREE_CARD_SPREAD)).toBe(
      buildPrompt(request, TAROT_CARDS, THREE_CARD_SPREAD),
    );
  });

  it("guards a summary response the same way as packages/shared", () => {
    expect(edge.validateResponse(SUMMARY_TEXT, "summary")).toEqual(
      validateResponse(SUMMARY_TEXT, "summary"),
    );
  });
});

describe("validateResponse by mode", () => {
  it("passes a summary-format response in summary mode", () => {
    expect(validateResponse(SUMMARY_TEXT, "summary")).toEqual({ pass: true, failures: [] });
  });

  it("still requires every section in full mode (default)", () => {
    expect(validateResponse(SUMMARY_TEXT).failures).toContain("missing_section:과거 해석");
  });

  it("checks forbidden words in summary mode", () => {
    expect(validateResponse(`${SUMMARY_TEXT} 최악의`, "summary").failures).toContain(
      "forbidden_word:최악의",
    );
  });
});

describe("local proxy copy", () => {
  it("embeds the same summary format as packages/shared", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const { SUMMARY_FORMAT } = await import("@shared/prompts/v2-summary");
    const proxy = readFileSync(resolve(__dirname, "../../../../scripts/local-proxy.mjs"), "utf8");
    expect(proxy).toContain(SUMMARY_FORMAT);
  });
});

describe("local proxy previous context", () => {
  it("builds the previous check-in section like packages/shared", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const proxy = readFileSync(resolve(__dirname, "../../../../scripts/local-proxy.mjs"), "utf8");
    expect(proxy).toContain("## 지난번 이야기");
    expect(proxy).toContain("buildPreviousSection(request.previous)");
    expect(proxy).toMatch(/localBuildPrompt\(\{[^}]*previous/);
    expect(proxy).toContain("buildConcernSection(request.concern)");
    expect(proxy).toContain("그대로 인용");
  });
});

import { computeVerdict as sharedVerdict } from "@tarot-saju/shared";

describe("Edge verdict copy", () => {
  it("gives the same verdict as packages/shared for every card and direction", () => {
    for (let a = 0; a < 22; a++) {
      for (const rev of [false, true]) {
        const cards: DrawnCard[] = [
          { cardId: a, positionIndex: 0, isReversed: rev },
          { cardId: (a + 7) % 22, positionIndex: 1, isReversed: !rev },
          { cardId: (a + 13) % 22, positionIndex: 2, isReversed: rev },
        ];
        expect(edge.computeVerdict(cards)).toEqual(sharedVerdict(cards));
      }
    }
  });
});

import { CONTEXT_CHIPS as sharedChips } from "@tarot-saju/shared";
import { CONTEXT_CHIPS as edgeChips } from "../../../../supabase/functions/_shared/contextChips.ts";

describe("Edge context chips copy", () => {
  it("matches packages/shared", () => {
    expect(edgeChips).toEqual(sharedChips);
  });
});
