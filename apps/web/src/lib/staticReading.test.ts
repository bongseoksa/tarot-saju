import { describe, it, expect } from "vitest";
import { TAROT_CARDS } from "@tarot-saju/shared";
import type { TarotCard } from "@tarot-saju/shared";
import { buildStaticOneLiner, buildStaticPosition, buildStaticSummary } from "@/lib/staticReading";

const fool = TAROT_CARDS.find((c) => c.id === 0)!;
const magician = TAROT_CARDS.find((c) => c.id === 1)!;
const first = (s: string) => s.split(",")[0].trim();

describe("buildStaticPosition", () => {
  it("builds the upright sentence from keywords and the category hint", () => {
    expect(buildStaticPosition(fool, false, "과거", "daily")).toBe(
      "과거의 광대: 새로운 시작, 순수함. 예상치 못한 일이 생길 수 있는 하루.",
    );
  });

  it("marks reversed cards and uses reversed keywords", () => {
    const result = buildStaticPosition(fool, true, "현재", "daily");
    expect(result.startsWith("현재의 광대(역방향): 무모함, 무책임.")).toBe(true);
  });

  it("falls back to the general hint when the category hint is missing", () => {
    const card: TarotCard = { ...fool, contextHints: { general: "전반적인 상황, 기타" } };
    expect(buildStaticPosition(card, false, "미래", "career")).toBe(
      "미래의 광대: 새로운 시작, 순수함. 전반적인 상황.",
    );
  });

  it("omits the hint when there are no context hints", () => {
    const card: TarotCard = { ...fool, contextHints: undefined };
    expect(buildStaticPosition(card, false, "과거", "love")).toBe("과거의 광대: 새로운 시작, 순수함.");
  });
});

describe("buildStaticOneLiner", () => {
  it("names the highlighted card's first keyword in a short line", () => {
    const line = buildStaticOneLiner([
      { card: fool, isReversed: false },
      { card: magician, isReversed: false },
    ]);
    expect(line).toBe(`'${first(magician.meaningUpright)}'에 마음을 둘 때예요`);
  });

  it("returns an empty string for no cards", () => {
    expect(buildStaticOneLiner([])).toBe("");
  });
});

describe("buildStaticSummary", () => {
  it("joins card names and highlights the second card's first keyword", () => {
    const result = buildStaticSummary([
      { card: fool, isReversed: false },
      { card: magician, isReversed: false },
      { card: fool, isReversed: true },
    ]);
    expect(result).toBe(
      `광대 → ${magician.nameKo} → 광대의 흐름이에요. 지금은 '${first(magician.meaningUpright)}'에 마음을 두어 보세요.`,
    );
  });

  it("uses the reversed keyword when the highlighted card is reversed", () => {
    const result = buildStaticSummary([
      { card: fool, isReversed: false },
      { card: magician, isReversed: true },
    ]);
    expect(result).toContain(`'${first(magician.meaningReversed)}'`);
  });

  it("uses the first card when there is only one", () => {
    expect(buildStaticSummary([{ card: fool, isReversed: false }])).toContain("'새로운 시작'");
  });

  it("returns an empty string for no cards", () => {
    expect(buildStaticSummary([])).toBe("");
  });
});

// QA audit 2026-12-14 (docs/renewal/2026-12-14/11-qa-quality.md)
describe("static text quality fixes", () => {
  it("does not attach the upright context hint to a reversed card", () => {
    const sun = TAROT_CARDS.find((c) => c.id === 19)!;
    const text = buildStaticPosition(sun, true, "현재", "daily");
    expect(text).toBe(`현재의 태양(역방향): ${sun.meaningReversed.split(",").slice(0, 2).map((k) => k.trim()).join(", ")}.`);
  });

  it("keeps a parenthesised hint whole instead of cutting it at an inner comma", () => {
    const card = { ...TAROT_CARDS[0], contextHints: { love: "전통적 관계(결혼, 약속), 안정" } };
    expect(buildStaticPosition(card, false, "미래", "love")).toContain(" 전통적 관계(결혼, 약속).");
  });

  it("does not tell the user to hold on to a reversed (negative) keyword", () => {
    const entries = [
      { card: TAROT_CARDS[0], isReversed: false },
      { card: TAROT_CARDS[1], isReversed: true },
    ];
    const kw = TAROT_CARDS[1].meaningReversed.split(",")[0].trim();
    expect(buildStaticSummary(entries)).toContain(`지금은 '${kw}' 쪽을 조심스럽게 살펴보세요.`);
    expect(buildStaticOneLiner(entries)).toBe(`'${kw}' 쪽을 살펴볼 때예요`);
  });
});

