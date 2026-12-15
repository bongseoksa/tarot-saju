import type { ReadingRequest, TarotCard, Spread, PreviousCheckin, BlockReason, DraftTone } from "@shared/types";
import { THEMES } from "@shared/data/themes";
import { SYSTEM_PROMPT } from "@shared/prompts/system-prompt";
import { THREE_CARD_FORMAT } from "@shared/prompts/v1-three-card";
import { SUMMARY_FORMAT, DRAFT_FORMAT } from "@shared/prompts/v2-summary";
import { computeVerdict, verdictApplies, VERDICT_LABELS } from "@shared/verdict";
import { isHighStakes } from "@shared/safety";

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

// What to suggest next, by what blocked the last action.
const REASON_RULES: Record<BlockReason, { label: string; rule: string }> = {
  fear: { label: "두려움", rule: "결과를 기대 없이 할 수 있는 한 줄짜리 실행(예: 답장을 기대하지 않는 짧은 인사 보내기)" },
  time: { label: "시간", rule: "1분 안에 끝나는 실행" },
  effort: { label: "귀찮음", rule: "지금 이 화면을 닫자마자 할 수 있는 실행" },
  unsure: { label: "모르겠음", rule: "두 가지 중 하나를 고르는 것으로 끝나는 실행" },
};

export function buildConcernSection(concern?: string): string {
  if (!concern) return "";
  return `## 요즘 걸리는 것
- ${concern}
종합 조언의 첫 문장에서 이 상황을 한 번 짚어 공감하고, "지금 할 행동"은 이 상황 안에서 오늘 할 수 있는 크기로 쓰세요(상황을 나타내는 단어를 행동 문장에 넣으세요). 카드 해석을 질문에 대한 답처럼 바꾸지는 마세요.

`;
}

export function buildPreviousSection(previous?: PreviousCheckin): string {
  if (!previous) return "";
  return `## 지난번 이야기
- 지난번 행동: ${previous.action}
- 결과: ${CHECKIN_LABELS[previous.status]}
- 후기: ${previous.note || "(없음)"}
${previous.reason ? `- 막힌 이유: ${REASON_RULES[previous.reason].label}\n- 이번 \"조금 더\"는 ${REASON_RULES[previous.reason].rule}으로 쓰세요.\n` : ""}후기는 화면 맨 위에 그대로 인용되니 다시 옮겨 쓰지 마세요. 종합 조언은 사용자의 감정을 짐작하는 문장(예: "설렘과 긴장이 공존하는 마음이셨을 거예요")으로 시작하지 말고, 막힌 지점에 대해 카드가 말하는 것으로 시작하세요. 아무에게나 해당하는 칭찬이나 일반론(예: "소중한 선택들을 내려오셨습니다", "당신은 충분히 잘하고 있어요")은 쓰지 마세요. 결과가 안 됐어요나 안 해봤어요면 이번 행동은 시간이나 크기를 줄이고, 줄인 이유를 한 문장으로 말하세요. 결과가 안 됐어요면 "쉬운 것"은 결과를 내는 행동이 아니라 준비나 기록 단계로 바꾸세요(예: 보내기 → 보낼 문장 3개 적어 두기). "조금 더"는 준비가 아니라 반드시 실제 실행이어야 하고, 지난번 행동과 같은 문장은 쓰지 마세요.

`;
}


const TONE_RULES: Record<DraftTone, string> = {
  casual: "세 메시지 모두 친구에게 쓰는 반말로 쓰세요.",
  polite: "세 메시지 모두 부드러운 존댓말(해요체)로 쓰세요.",
  emoji: "세 메시지 모두 반말로, 문장마다 이모티콘이나 ㅎㅎ, ㅋㅋ 같은 표현을 넣어 쓰세요.",
};

/** Tone and the other person's last message, for message drafts. */
export function buildDraftContext(tone?: DraftTone, lastMessage?: string): string {
  const lines = [`## 메시지 조건\n- ${TONE_RULES[tone ?? "casual"]}`];
  if (lastMessage) {
    lines.push(`- 상대가 마지막으로 보낸 말: "${lastMessage}"\n- 세 메시지는 모두 이 말에 직접 답하는 문장이어야 합니다.`);
  }
  return `${lines.join("\n")}\n\n`;
}

// Money, health and legal worries get no verdict, and the model must not push a decision either.
const HIGH_STAKES_SECTION = `## 조심할 고민
- 돈, 건강, 법률이 걸린 고민입니다. 하라거나 하지 말라는 결정을 권하지 마세요. 마음을 정리하고 확인할 것을 적어 보는 정도로만 말하고, 결정은 전문가와 상의하라고 한 문장으로 적으세요.

`;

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
  const isLove = theme.category === "love";
  const draftContext = isLove ? buildDraftContext(request.tone, request.lastMessage) : "";
  // "drafts" mode re-asks only the messages (e.g. after a tone change); no advice is regenerated.
  if (request.mode === "drafts") {
    const future = cardBlocks.split("\n\n").pop() ?? "";
    return `당신은 연애 고민이 있는 사용자를 대신해 카카오톡 메시지를 써 주는 도우미입니다. 해석이나 조언은 쓰지 말고 아래 형식만 출력하세요.\n\n## 참고할 카드(분위기만 반영)\n${future}\n\n${buildConcernSection(request.concern)}${draftContext}${DRAFT_FORMAT.trimStart()}`;
  }
  const verdictSection = request.mode === "summary" ? buildVerdictSection(request, cards) : "";
  const stakesSection = isHighStakes(request.concern, request.context) ? HIGH_STAKES_SECTION : "";
  const prompt = `${basePrompt}${buildConcernSection(request.concern)}${buildPreviousSection(request.previous)}${stakesSection}${verdictSection}${request.mode === "summary" ? buildSajuSection(request.saju) : ""}${request.mode === "summary" ? buildContextSection(request.context) : ""}${request.mode === "summary" ? draftContext + SUMMARY_FORMAT + (isLove ? DRAFT_FORMAT : "") : THREE_CARD_FORMAT}`;
  return verdictSection ? toDecisionPrompt(prompt, request.concern) : prompt;
}

// Loop 10: the verdict comes from the cards (code), not from the model, so the same cards always give the same answer.
export function buildVerdictSection(request: ReadingRequest, cards: TarotCard[]): string {
  if (!verdictApplies(request.themeId) || isHighStakes(request.concern, request.context)) return "";
  const { verdict, risks, drivers } = computeVerdict(request.cards);
  const label = VERDICT_LABELS[verdict];
  const riskNames = risks
    .map((id) => cards.find((c) => c.id === id)?.nameKo)
    .filter(Boolean)
    .join(", ");
  const driverText = drivers
    .map((id) => {
      const card = cards.find((c) => c.id === id);
      const drawn = request.cards.find((d) => d.cardId === id);
      if (!card || !drawn) return "";
      const keyword = (drawn.isReversed ? card.meaningReversed : card.meaningUpright).split(",")[0].trim();
      return `${card.nameKo}(${drawn.isReversed ? "역방향" : "정방향"}, ${keyword})`;
    })
    .filter(Boolean)
    .join(", ");
  const riskLine = riskNames ? `\n- 위험으로 이름을 불러 말할 카드: ${riskNames}. 이 카드가 무엇을 조심하라는지 종합 조언에서 한 문장으로 짚으세요.` : "";
  return `## 카드가 정한 결론\n- 결론: ${label}\n- 근거 카드: ${driverText}\n- 종합 조언의 첫 문장은 반드시 "${label}."로 시작하세요. 두 번째 문장에서 사용자의 고민을 한 구절로 되돌려 말하세요. 이어서 두 근거 카드의 이름과 키워드를 그대로 넣어 왜 이 결론인지 설명하세요.\n- 결론을 흐리지 마세요. 양쪽을 다 고려하라는 말, "상황에 따라 다르다"는 말, 다른 카드를 들어 결론을 뒤집는 말은 쓰지 마세요.${riskLine}\n\n`;
}

// Loop 11: my day master and today's relation, so the same cards give a reason that fits this person.
const STEM_ELEMENT: Record<string, string> = { 갑: "목", 을: "목", 병: "화", 정: "화", 무: "토", 기: "토", 경: "금", 신: "금", 임: "수", 계: "수" };
export function buildSajuSection(saju?: { dayMaster: string; todayTenGod: string }): string {
  if (!saju) return "";
  return `## 나의 사주(참고)\n- 일간: ${saju.dayMaster}(${STEM_ELEMENT[saju.dayMaster] ?? ""})\n- 오늘 일진과의 관계: ${saju.todayTenGod}\n- 종합 조언에서 이유를 설명할 때 한 문장만 이 사주를 들어 말하세요. 결론은 바꾸지 마세요.\n\n`;
}

// Loop 14: base reading rules (no card names, two-sided, reflective, soften reversed cards) contradict a firm,
// card-named verdict, so decision readings drop them and ask the user's own concern as the question.
const DECISION_DROP_LINES = [
  "카드 이름이나 점술 용어를 언급하지 마세요",
  "양면 진술",
  "성찰을 유도하세요",
  "역방향 카드는 위기가 아니라",
  "완전한 부정이나 절망적 표현",
  "주의가 필요한 부분이지만, 성장의 기회이기도 합니다",
];
export function toDecisionPrompt(prompt: string, concern?: string): string {
  let out = prompt
    .split("\n")
    .filter((line) => !DECISION_DROP_LINES.some((d) => line.includes(d)))
    .join("\n")
    .replace("종합 조언의 첫 문장에서 이 상황을 한 번 짚어 공감하고, ", "")
    .replace(" 카드 해석을 질문에 대한 답처럼 바꾸지는 마세요.", "")
    .replace("기본 규칙:\n", "기본 규칙:\n- 이 고민은 카드가 결론을 정했습니다. 근거 카드의 이름은 말해도 되고, 해야 할 것은 \"~하세요\"로 분명히 말하세요.\n");
  if (concern) out = out.replace(/^- 질문: .*$/m, `- 질문: ${concern}`);
  return out;
}

// Loop 15: the picked chips, so the cards are tied to the people and things in this situation.
export function buildContextSection(context?: { situation?: string; want?: string; detail?: string }): string {
  if (!context || (!context.situation && !context.want)) return "";
  const lines = [
    context.situation ? `- 지금 상황: ${context.situation}${context.detail ? ` (${context.detail})` : ""}` : "",
    context.want ? `- 바라는 결과: ${context.want}` : "",
  ].filter(Boolean);
  return `## 고민 맥락\n${lines.join("\n")}\n- 종합 조언에서 근거 카드를 이 상황 속 사람이나 일에 붙여 말하세요(예: "이 카드는 지금 받은 제안의 조건을 뜻해요"). "지금 할 행동"의 행동에는 누구에게, 언제를 넣으세요.\n\n`;
}
