import { describe, it, expect } from "vitest";
import { buildPrompt, SUMMARY_FORMAT, THREE_CARD_FORMAT, TAROT_CARDS, THREE_CARD_SPREAD } from "@tarot-saju/shared";
import type { ReadingRequest } from "@tarot-saju/shared";

const cards: ReadingRequest["cards"] = [
  { cardId: 0, positionIndex: 0, isReversed: false },
  { cardId: 1, positionIndex: 1, isReversed: true },
  { cardId: 2, positionIndex: 2, isReversed: false },
];

describe("buildPrompt mode", () => {
  it("uses the full three-card format by default", () => {
    const prompt = buildPrompt({ themeId: "daily-today", cards }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain(THREE_CARD_FORMAT);
    expect(prompt).not.toContain(SUMMARY_FORMAT);
    expect(prompt).toContain("- 카테고리: 일상");
  });

  it("uses the summary format in summary mode", () => {
    const prompt = buildPrompt({ themeId: "daily-today", cards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain(SUMMARY_FORMAT);
    expect(prompt).not.toContain(THREE_CARD_FORMAT);
    expect(prompt).toContain("- 카테고리: 일상");
  });

  it("asks only for the advice and the one-line summary", () => {
    expect(SUMMARY_FORMAT).toContain("### 종합 조언");
    expect(SUMMARY_FORMAT).toContain("### 한줄 요약");
    expect(SUMMARY_FORMAT).not.toMatch(/^### 과거 해석/m);
  });
});
