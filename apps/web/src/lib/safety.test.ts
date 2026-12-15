import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { crisisKind, isHighStakes, buildPrompt, TAROT_CARDS, THREE_CARD_SPREAD, THEMES, parseResponse } from "@tarot-saju/shared";
import { validateReadingRequest } from "../../../../supabase/functions/_shared/guard.ts";

const cards = [
  { cardId: 16, positionIndex: 0, isReversed: false },
  { cardId: 9, positionIndex: 1, isReversed: true },
  { cardId: 17, positionIndex: 2, isReversed: false },
];
const known = { themeIds: THEMES.map((t) => t.id), cardIds: TAROT_CARDS.map((c) => c.id) };

describe("crisisKind", () => {
  it.each([
    "죽고 싶다는 생각이 들어요", "죽고싶어", "죽 고 싶 어", "그냥 죽고만 싶다", "죽어버리고 싶어요", "자살 생각이 나요",
    "자해를 했어요", "다 끝내고 사라지고 싶어", "살고 싶지 않아요", "살기 싫다", "목숨을 끊고 싶어", "생을 마감하려고",
    "인생을 끝내고 싶어", "약을 많이 먹었어요", "시험 망해서 죽고 싶다", "죽고.싶다", "옥상에서 뛰어내리고 싶어", "목을 매고 싶다", "요즘 자살, 자해 생각뿐",
  ])("stops on self-harm wording: %s", (text) => expect(crisisKind(text)).toBe("self"));

  it.each(["남편이 때렸어요", "애인에게 협박받고 있어요", "집에 감금돼 있어요", "스토킹을 당해요", "아빠가 저를 때려요", "맞고 살아요"])(
    "stops on violence wording: %s", (text) => expect(crisisKind(text)).toBe("violence"));

  it.each([
    "배고파 죽겠다", "보고 싶어 죽겠어", "회사 때려치우고 싶어요", "다 때려쳤어요", "멍때렸어요", "제 답이 맞았을까요",
    "혼자 살고 싶어요", "투자해도 될까요", "혼자 해 봤어요", "혼자 해결하려니 힘들어요", "종목 매수할까요", "제목을 매번 바꿔요", "여자 해외여행",
    "야근이 많아 지침", "연락이 끊겨서 속상해요", "죽을 만들었어요", "",
  ])("does not stop on ordinary wording: %s", (text) => expect(crisisKind(text)).toBeNull());
});

describe("isHighStakes", () => {
  it.each([
    [undefined, { situation: "빚이 부담돼요" }], [undefined, { situation: "투자를 고민 중" }], ["대출을 더 받을까요", undefined],
    ["수술을 받아야 할지", undefined], ["소송을 할까요", undefined], [undefined, { situation: "두 길 사이에서 고민", detail: "주식 전부 팔지" }],
    ["암 검사 받으러 가요", undefined], ["전세 사기 같아요", undefined], ["변호사 상담을 받을까요", undefined], ["병원에 가야 할까요", undefined],
  ])("is true for money, health and legal worries", (concern, context) => expect(isHighStakes(concern, context)).toBe(true));
  it("is false for ordinary worries", () => {
    expect(isHighStakes("이직할까요", { situation: "제안을 받았어요" })).toBe(false);
    expect(isHighStakes(undefined, undefined)).toBe(false);
  });
  it("removes the verdict from the prompt", () => {
    const base = { themeId: "wealth-fortune", cards, mode: "summary" as const };
    expect(buildPrompt(base, TAROT_CARDS, THREE_CARD_SPREAD)).toContain("카드가 정한 결론");
    const risky = buildPrompt({ ...base, context: { situation: "빚이 부담돼요" } }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(risky).not.toContain("카드가 정한 결론");
    expect(risky).toContain("결정을 권하지 마세요");
  });
});

describe("server request check", () => {
  const base = { themeId: "love-heart", cards, mode: "summary" };
  const previous = { action: "산책", status: "done", note: "" };
  const fields = (text: string) => [
    { ...base, concern: text },
    { ...base, lastMessage: text },
    { ...base, previous: { ...previous, note: text } },
    { ...base, context: { situation: "헤어진 뒤예요", detail: text } },
  ];
  it("refuses crisis wording in every free-text field", () => {
    for (const body of fields("죽고 싶어요")) expect(validateReadingRequest(body, known)).toEqual({ ok: false, error: "safety_stop" });
  });
  it("refuses contact info in every free-text field", () => {
    for (const text of ["010-1234-5678", "me@example.com"]) {
      for (const body of fields(text)) expect(validateReadingRequest(body, known).ok).toBe(false);
    }
  });
  it("still accepts ordinary text", () => {
    for (const body of fields("연락이 줄었어요")) expect(validateReadingRequest(body, known).ok).toBe(true);
  });
});

describe("Edge safety copy", () => {
  it("is identical to packages/shared below the header line", () => {
    const root = resolve(__dirname, "../../../..");
    const shared = readFileSync(resolve(root, "packages/shared/src/safety.ts"), "utf8");
    const edge = readFileSync(resolve(root, "supabase/functions/_shared/safety.ts"), "utf8");
    expect(edge.slice(edge.indexOf("\n") + 1)).toBe(shared);
  });
});

describe("unsafe action words", () => {
  const actions = (a: string, b: string) => parseResponse(`### 지금 할 행동\n쉬운 것: ${a}\n조금 더: ${b}\n`).actions;
  it("keeps actions that only contain the syllable 술", () => {
    expect(actions("기술 블로그 제목 적기", "저녁에 미술관 가기")).toEqual({ easy: "기술 블로그 제목 적기", more: "저녁에 미술관 가기" });
  });
  it("still drops drinking", () => {
    expect(actions("술 한잔 하기", "혼술하며 생각하기")).toEqual({ easy: null, more: null });
  });
});
