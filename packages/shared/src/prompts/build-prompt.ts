import type { ReadingRequest, TarotCard, Spread, PreviousCheckin } from "@shared/types";
import { THEMES } from "@shared/data/themes";
import { SYSTEM_PROMPT } from "@shared/prompts/system-prompt";
import { THREE_CARD_FORMAT } from "@shared/prompts/v1-three-card";
import { SUMMARY_FORMAT } from "@shared/prompts/v2-summary";

const CATEGORY_LABELS: Record<string, string> = {
  daily: "일상",
  love: "연애",
  career: "직장",
  wealth: "재물",
  study: "학업",
  general: "일반",
};

// Context from the user's last check-in, so the advice can pick up where they left off.
const CHECKIN_LABELS = { done: "됐어요", failed: "안 됐어요", skipped: "안 해봤어요" } as const;

export function buildPreviousSection(previous?: PreviousCheckin): string {
  if (!previous) return "";
  return `## 지난번 이야기
- 지난번 행동: ${previous.action}
- 결과: ${CHECKIN_LABELS[previous.status]}
- 후기: ${previous.note || "(없음)"}
종합 조언의 첫 문장은 반드시 지난번 결과를 짚는 말로 시작하세요(예: "지난번엔 ~"). 결과가 안 됐어요나 안 해봤어요면 이번 행동은 더 작고 쉬운 것으로 제안하세요.

`;
}

export function buildPrompt(
  request: ReadingRequest,
  cards: TarotCard[],
  spread: Spread,
): string {
  const theme = THEMES.find((t) => t.id === request.themeId);
  if (!theme) {
    throw new Error(`Unknown themeId: ${request.themeId}`);
  }

  const cardBlocks = request.cards
    .map((drawn) => {
      const card = cards.find((c) => c.id === drawn.cardId);
      if (!card) return "";
      const position = spread.positions[drawn.positionIndex];
      const meaning = drawn.isReversed
        ? card.meaningReversed
        : card.meaningUpright;
      const direction = drawn.isReversed ? "역방향" : "정방향";
      const contextHint =
        card.contextHints?.[theme.category as keyof typeof card.contextHints] ??
        "";

      return `### ${position.label}
- 카드: ${card.nameKo} (${card.name})
- 방향: ${direction}
- 키워드: ${meaning}
- 설명: ${card.description}${contextHint ? `\n- 맥락 힌트: ${contextHint}` : ""}`;
    })
    .filter(Boolean)
    .join("\n\n");

  const category = CATEGORY_LABELS[theme.category] ?? theme.category;
  const question = theme.description;

  const basePrompt = `${SYSTEM_PROMPT}\n\n## 뽑힌 카드\n\n${cardBlocks}\n\n## 질문\n- 카테고리: ${category}\n- 질문: ${question}\n\n`;


  // "summary" mode asks only for the overall advice; per-position text is built statically on the client.
  return `${basePrompt}${buildPreviousSection(request.previous)}${request.mode === "summary" ? SUMMARY_FORMAT : THREE_CARD_FORMAT}`;
}
