import { describe, it, expect } from "vitest";
import {
  buildPrompt,
  SYSTEM_PROMPT,
  THEMES,
  TAROT_CARDS,
  THREE_CARD_SPREAD,
  CONTEXT_CHIPS,
} from "@tarot-saju/shared";
import type { DrawnCard } from "@tarot-saju/shared";

const sampleCards: DrawnCard[] = [
  { cardId: 0, positionIndex: 0, isReversed: false },
  { cardId: 1, positionIndex: 1, isReversed: true },
  { cardId: 2, positionIndex: 2, isReversed: false },
];

describe("SYSTEM_PROMPT", () => {
  it("should be a non-empty string", () => {
    expect(SYSTEM_PROMPT).toBeDefined();
    expect(typeof SYSTEM_PROMPT).toBe("string");
    expect(SYSTEM_PROMPT.length).toBeGreaterThan(100);
  });

  it("should contain key instructions in Korean", () => {
    expect(SYSTEM_PROMPT).toContain("타로 리더");
    expect(SYSTEM_PROMPT).toContain("한국어");
  });
});

describe("buildPrompt", () => {
  it("should generate a non-empty prompt for each theme", () => {
    for (const theme of THEMES) {
      const prompt = buildPrompt(
        { themeId: theme.id, cards: sampleCards },
        TAROT_CARDS,
        THREE_CARD_SPREAD,
      );
      expect(prompt.length).toBeGreaterThan(0);
    }
  });

  it("should include card names in the prompt", () => {
    const prompt = buildPrompt(
      { themeId: "daily-today", cards: sampleCards },
      TAROT_CARDS,
      THREE_CARD_SPREAD,
    );
    expect(prompt).toContain("광대");
    expect(prompt).toContain("The Fool");
    expect(prompt).toContain("마법사");
    expect(prompt).toContain("여사제");
  });

  it("should include card direction (정방향/역방향)", () => {
    const prompt = buildPrompt(
      { themeId: "daily-today", cards: sampleCards },
      TAROT_CARDS,
      THREE_CARD_SPREAD,
    );
    expect(prompt).toContain("정방향");
    expect(prompt).toContain("역방향");
  });

  it("should include card keywords based on direction", () => {
    const prompt = buildPrompt(
      { themeId: "daily-today", cards: sampleCards },
      TAROT_CARDS,
      THREE_CARD_SPREAD,
    );
    // Card 0 upright
    expect(prompt).toContain(TAROT_CARDS[0].meaningUpright);
    // Card 1 reversed
    expect(prompt).toContain(TAROT_CARDS[1].meaningReversed);
  });

  it("should include system prompt at the beginning", () => {
    const prompt = buildPrompt(
      { themeId: "daily-today", cards: sampleCards },
      TAROT_CARDS,
      THREE_CARD_SPREAD,
    );
    expect(prompt.startsWith(SYSTEM_PROMPT)).toBe(true);
  });

  it("should include position labels (과거/현재/미래)", () => {
    const prompt = buildPrompt(
      { themeId: "daily-today", cards: sampleCards },
      TAROT_CARDS,
      THREE_CARD_SPREAD,
    );
    expect(prompt).toContain("### 과거");
    expect(prompt).toContain("### 현재");
    expect(prompt).toContain("### 미래");
  });

  it("should include theme category", () => {
    const prompt = buildPrompt(
      { themeId: "love-feeling", cards: sampleCards },
      TAROT_CARDS,
      THREE_CARD_SPREAD,
    );
    expect(prompt).toContain("카테고리: 연애");
  });

  it("should include context hints when available", () => {
    const prompt = buildPrompt(
      { themeId: "love-feeling", cards: sampleCards },
      TAROT_CARDS,
      THREE_CARD_SPREAD,
    );
    const card0LoveHint = TAROT_CARDS[0].contextHints?.love;
    if (card0LoveHint) {
      expect(prompt).toContain(card0LoveHint);
    }
  });

  it("should include output format instructions", () => {
    const prompt = buildPrompt(
      { themeId: "daily-today", cards: sampleCards },
      TAROT_CARDS,
      THREE_CARD_SPREAD,
    );
    expect(prompt).toContain("## 응답 형식");
    expect(prompt).toContain("### 과거 해석");
    expect(prompt).toContain("### 현재 해석");
    expect(prompt).toContain("### 미래 해석");
    expect(prompt).toContain("### 종합 조언");
    expect(prompt).toContain("### 한줄 요약");
  });
});

describe("previous check-in context", () => {
  const previous = { action: "오늘 저녁 친구에게 먼저 연락하기", status: "failed" as const, note: "용기가 안 났어요" };
  it("adds the previous action, result and note in summary mode", () => {
    const prompt = buildPrompt({ themeId: THEMES[0].id, cards: sampleCards, mode: "summary", previous }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("## 지난번 이야기");
    expect(prompt).toContain("오늘 저녁 친구에게 먼저 연락하기");
    expect(prompt).toContain("안 됐어요");
    expect(prompt).toContain("용기가 안 났어요");
    expect(prompt).toContain("지난번");
  });
  it("leaves the prompt unchanged without previous", () => {
    const req = { themeId: THEMES[0].id, cards: sampleCards, mode: "summary" as const };
    expect(buildPrompt(req, TAROT_CARDS, THREE_CARD_SPREAD)).not.toContain("## 지난번 이야기");
  });
});

describe("concern line", () => {
  it("uses the concern for the opening and the action only", () => {
    const prompt = buildPrompt({ themeId: THEMES[0].id, cards: sampleCards, mode: "summary", concern: "야근이 많아 지침" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("## 요즘 걸리는 것");
    expect(prompt).toContain("야근이 많아 지침");
    expect(prompt).toContain("지금 할 행동");
  });
  it("forbids generic filler when following up a check-in", () => {
    const previous = { action: "차 마시기", status: "failed" as const, note: "야근 때문에 시간이 없었어요" };
    const prompt = buildPrompt({ themeId: THEMES[0].id, cards: sampleCards, mode: "summary", previous }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("그대로 인용");
    expect(prompt).toContain("아무에게나 해당하는");
  });
});

describe("loop-5 prompt rules", () => {
  it("asks for two action sizes and bans unsafe actions", () => {
    const prompt = buildPrompt({ themeId: THEMES[0].id, cards: sampleCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("쉬운 것:");
    expect(prompt).toContain("조금 더:");
    expect(prompt).toContain("SNS");
  });
  it("switches a failed action to a preparation step", () => {
    const previous = { action: "안부 메시지 보내기", status: "failed" as const, note: "" };
    const prompt = buildPrompt({ themeId: THEMES[0].id, cards: sampleCards, mode: "summary", previous }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("준비나 기록");
  });
});

describe("loop-6 prompt rules", () => {
  it("passes the blocker reason with its rule and bans guessing feelings", () => {
    const previous = { action: "안부 메시지 보내기", status: "failed" as const, note: "답장 없을까 봐", reason: "fear" as const };
    const prompt = buildPrompt({ themeId: THEMES[0].id, cards: sampleCards, mode: "summary", previous }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("막힌 이유: 두려움");
    expect(prompt).toContain("기대 없이");
    expect(prompt).toContain("감정을 짐작");
  });
  it("ties the action to the future card", () => {
    const prompt = buildPrompt({ themeId: THEMES[0].id, cards: sampleCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("미래 자리 카드");
  });
});

describe("message drafts for love themes", () => {
  it("asks love themes for three ready-to-send messages", () => {
    const love = THEMES.find((t) => t.category === "love")!;
    const prompt = buildPrompt({ themeId: love.id, cards: sampleCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("### 보낼 메시지");
    expect(prompt).toContain("가볍게:");
    expect(prompt).toContain("솔직하게:");
  });
  it("does not ask other themes for drafts", () => {
    const daily = THEMES.find((t) => t.category === "daily")!;
    expect(buildPrompt({ themeId: daily.id, cards: sampleCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD)).not.toContain("### 보낼 메시지");
  });
});

describe("loop-8 drafts: tone, last message, distinct drafts", () => {
  const love = () => THEMES.find((t) => t.category === "love")!;
  it("drafts mode asks only for messages, in the chosen tone, answering the last message", () => {
    const prompt = buildPrompt(
      { themeId: love().id, cards: sampleCards, mode: "drafts", tone: "polite", lastMessage: "요즘 좀 바빠서ㅠ" },
      TAROT_CARDS, THREE_CARD_SPREAD,
    );
    expect(prompt).toContain("### 보낼 메시지");
    expect(prompt).not.toContain("### 종합 조언");
    expect(prompt).toContain("존댓말");
    expect(prompt).toContain("요즘 좀 바빠서ㅠ");
  });
  it("requires the three drafts to differ in first word, length and question", () => {
    const prompt = buildPrompt({ themeId: love().id, cards: sampleCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("첫 단어");
    expect(prompt).toContain("반말");
  });
});

describe("drafts-only prompt", () => {
  it("does not carry the reading instructions, only the message task", () => {
    const love = THEMES.find((t) => t.category === "love")!;
    const prompt = buildPrompt({ themeId: love.id, cards: sampleCards, mode: "drafts" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).not.toContain(SYSTEM_PROMPT);
    expect(prompt).toContain("아래 형식만 출력");
  });
});

describe("buildPrompt verdict (loop 10)", () => {
  const decisionCards: DrawnCard[] = [
    { cardId: 17, positionIndex: 0, isReversed: true },
    { cardId: 7, positionIndex: 1, isReversed: true },
    { cardId: 13, positionIndex: 2, isReversed: false },
  ];
  it("puts the code-decided verdict as the required first sentence", () => {
    const prompt = buildPrompt({ themeId: "career-change", cards: decisionCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("## 카드가 정한 결론");
    expect(prompt).toContain("결론: 멈추세요");
    expect(prompt).toContain("종합 조언의 첫 문장은 반드시 \"멈추세요.\"");
    expect(prompt).toContain("양쪽을 다 고려하라는 말");
  });
  it("names reversed cards as risks to mention", () => {
    const prompt = buildPrompt({ themeId: "career-change", cards: decisionCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("위험으로 이름을 불러 말할 카드: 별, 전차");
  });
  it("has no verdict section for daily fortune", () => {
    const prompt = buildPrompt({ themeId: "daily-today", cards: decisionCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).not.toContain("## 카드가 정한 결론");
  });
});

describe("buildPrompt saju (loop 11)", () => {
  it("adds my day master and today's relation as one reason line", () => {
    const prompt = buildPrompt({ themeId: "career-change", cards: sampleCards, mode: "summary", saju: { dayMaster: "갑", todayTenGod: "정인" } }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("## 나의 사주(참고)");
    expect(prompt).toContain("- 일간: 갑(목)");
    expect(prompt).toContain("- 오늘 일진과의 관계: 정인");
    expect(prompt).toContain("이유를 설명할 때 한 문장만");
  });
  it("adds nothing without saju", () => {
    const prompt = buildPrompt({ themeId: "career-change", cards: sampleCards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).not.toContain("## 나의 사주");
  });
});

describe("buildPrompt verdict drivers (loop 12)", () => {
  const cards: DrawnCard[] = [
    { cardId: 17, positionIndex: 0, isReversed: true },
    { cardId: 7, positionIndex: 1, isReversed: true },
    { cardId: 13, positionIndex: 2, isReversed: false },
  ];
  it("names the driver cards with one keyword each as the reason", () => {
    const prompt = buildPrompt({ themeId: "career-change", cards, mode: "summary", concern: "이직 제안을 받았는데 지금 회사도 나쁘지 않다" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(prompt).toContain("- 근거 카드: 죽음(정방향, 끝과 새로운 시작), 별(역방향, 절망)");
    expect(prompt).toContain("두 근거 카드의 이름과 키워드를 그대로 넣어");
    expect(prompt).toContain("다른 카드를 들어 결론을 뒤집는 말");
    expect(prompt).toContain("두 번째 문장에서 사용자의 고민을 한 구절로 되돌려 말하세요");
  });
});

describe("buildPrompt decision rules do not conflict (loop 14)", () => {
  const cards: DrawnCard[] = [
    { cardId: 17, positionIndex: 0, isReversed: true },
    { cardId: 7, positionIndex: 1, isReversed: true },
    { cardId: 13, positionIndex: 2, isReversed: false },
  ];
  const concern = "이직 제안을 받았는데 지금 회사도 나쁘지 않다";
  const decision = () => buildPrompt({ themeId: "career-change", cards, mode: "summary", concern }, TAROT_CARDS, THREE_CARD_SPREAD);
  it("drops the base rules that contradict a firm, card-named verdict", () => {
    const p = decision();
    expect(p).not.toContain("카드 이름이나 점술 용어를 언급하지 마세요");
    expect(p).not.toContain("양면 진술");
    expect(p).not.toContain("성찰을 유도하세요");
    expect(p).not.toContain("역방향 카드는 위기가 아니라");
    expect(p).not.toContain("카드 해석을 질문에 대한 답처럼 바꾸지는 마세요");
    expect(p).not.toContain("종합 조언의 첫 문장에서 이 상황을 한 번 짚어 공감하고");
  });
  it("asks the user's own concern as the question", () => {
    expect(decision()).toContain(`- 질문: ${concern}`);
  });
  it("keeps the base rules for daily fortune", () => {
    const p = buildPrompt({ themeId: "daily-today", cards, mode: "summary" }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(p).toContain("카드 이름이나 점술 용어를 언급하지 마세요");
  });
});

describe("buildPrompt context chips (loop 15)", () => {
  it("adds the picked situation and wanted outcome and asks to tie cards to them", () => {
    const situation = CONTEXT_CHIPS.career.situation[0];
    const want = CONTEXT_CHIPS.career.want[0];
    const p = buildPrompt({ themeId: "career-change", cards: sampleCards, mode: "summary", context: { situation, want } }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(p).toContain("## 고민 맥락");
    expect(p).toContain(`- 지금 상황: ${situation}`);
    expect(p).toContain(`- 바라는 결과: ${want}`);
    expect(p).toContain("근거 카드를 이 상황 속 사람이나 일에 붙여");
    expect(p).toContain("행동에는 누구에게, 언제를 넣으세요");
  });
});

describe("buildPrompt chip detail (loop 16)", () => {
  it("adds the user's detail under the situation", () => {
    const p = buildPrompt({ themeId: "career-change", cards: sampleCards, mode: "summary", context: { situation: "제안을 받았어요", detail: "연봉 15%, 스타트업" } }, TAROT_CARDS, THREE_CARD_SPREAD);
    expect(p).toContain("- 지금 상황: 제안을 받았어요 (연봉 15%, 스타트업)");
  });
});

