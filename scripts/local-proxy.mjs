/**
 * Local proxy server that mimics the interpret Edge Function.
 * Calls local Ollama and streams SSE responses.
 * Usage: node scripts/local-proxy.mjs   (PORT, OLLAMA_URL, LLM_MODEL, ALLOWED_ORIGINS, LLM_TIMEOUT_MS)
 * Request validation and limits come from supabase/functions/_shared/guard.ts
 * (Node 22.18+ strips the TypeScript types on import).
 */
import http from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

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
  RATE_LIMIT,
} from "../supabase/functions/_shared/guard.ts";
import { computeVerdict, verdictApplies, VERDICT_LABELS } from "../supabase/functions/_shared/verdict.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

// Load shared modules (reuse packages/shared)
const { buildPrompt } = await import(join(root, "packages/shared/src/prompts/build-prompt.ts")).catch(() => null) ?? {};

// Since we can't import TS directly, inline the essentials
const cardsJson = JSON.parse(readFileSync(join(root, "supabase/functions/_shared/tarot-cards.json"), "utf-8"));

const THEMES = [
  { id: "daily-today", category: "daily", title: "오늘의 타로", description: "오늘 하루는 어떨까? 카드 한 장에 담긴 오늘의 메시지.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "daily-week", category: "daily", title: "이번 주 타로", description: "이번 주 흐름을 미리 엿보세요.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "love-feeling", category: "love", title: "나의 연애운", description: "그 사람도 나를 생각하고 있을까? 상대방의 마음을 들여다보세요.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "love-heart", category: "love", title: "그 사람의 마음", description: "궁금한 그 사람의 속마음을 타로에게 물어보세요.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "love-new", category: "love", title: "새로운 인연", description: "새로운 만남이 다가오고 있을까요?", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "career-outlook", category: "career", title: "직장에서의 전망", description: "지금 직장에서의 흐름과 앞으로의 방향을 살펴보세요.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "career-change", category: "career", title: "이직 타이밍", description: "지금이 타이밍일까 고민된다면 타로에게 조언을 구해보세요.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "wealth-fortune", category: "wealth", title: "나의 재물운", description: "풍요로운 한 달을 위해 조심해야 할 것과 얻게 될 기회.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "study-exam", category: "study", title: "시험/학업 결과", description: "시험 결과가 걱정된다면 카드의 메시지를 들어보세요.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "general-message", category: "general", title: "지금 필요한 메시지", description: "지금 이 순간, 당신에게 필요한 한마디.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
  { id: "general-choice", category: "general", title: "이 선택이 맞을까", description: "갈림길에 서 있다면 타로의 조언을 들어보세요.", tags: [], spreadType: "three-card", positions: ["과거", "현재", "미래"] },
];

const THREE_CARD_SPREAD = {
  id: "three-card", name: "Three Card", nameKo: "쓰리카드 스프레드", cardCount: 3,
  positions: [
    { index: 0, label: "과거", description: "과거의 흐름을 나타냅니다" },
    { index: 1, label: "현재", description: "현재 상황을 나타냅니다" },
    { index: 2, label: "미래", description: "미래의 가능성을 나타냅니다" },
  ],
};

const SYSTEM_PROMPT = `당신은 사용자와 1:1로 대화하는 타로 리더입니다.
카드를 설명하지 말고, 사용자의 마음과 상황에 대해 직접 이야기하세요.
"이 카드는..."이 아니라 "당신은...", "지금..."으로 시작하세요.

기본 규칙:
- 한국어로 답변합니다
- 반드시 존댓말(~합니다, ~예요, ~거예요, ~이에요, ~겁니다, ~셨을 거예요)만 사용합니다.
- 반말 금지 목록: "너", "~잖아", "~거야", "~해봐", "~할걸", "~인걸", "~같아", "~해봐라", "~다고". 이 표현이 하나라도 포함되면 실패입니다.
- 물음표(?) 사용 금지. 모든 문장을 서술형으로 끝내세요. "~어떨까요?", "~아닌가요?", "~했잖아요?", "~일까요?" 같은 질문은 절대 하지 마세요.
- 카드 이름이나 점술 용어를 언급하지 마세요. 카드는 이미 화면에 보입니다.
- "..."(말줄임표)를 사용하지 마세요. 문장을 끝까지 완성하세요.
- 응답 형식에 명시된 모든 섹션을 빠짐없이 포함해야 합니다. 특히 "### 한줄 요약"은 반드시 마지막에 포함하세요.

말투:
- 따뜻하고 신뢰감 있는 존댓말 톤. 사용자가 혼자 생각에 잠길 수 있게 서술형으로 말하세요.
- 사용자에게 답변을 요구하거나 질문하지 마세요. 읽는 사람이 스스로 자기 상황을 떠올리게 만드세요.
- 나쁜 예: "힘든 일이 있었잖아요?" / "느끼는 게 어떨까요?" / "살아가도록 해봐."
- 좋은 예: "요즘 마음 한쪽이 무거웠을 거예요. 해야 할 것과 하고 싶은 것 사이에서 고민이 있으셨을 겁니다."

심리적 공감 규칙:
- 구체적 사건을 단정하지 마세요. 감정, 상태, 경향을 묘사하여 읽는 사람이 자기 상황을 대입할 여백을 남기세요.
- "~하지만 한편으로는 ~하기도 합니다" 같은 양면 진술을 사용하세요.
- "최근 ~한 적이 있으셨을 겁니다" 같이 과거 경험을 환기하세요.
- 질문 카테고리에서 예상되는 감정을 먼저 이름 붙여 주세요. (예: "설렘 속에 불안이 섞인 마음")
- "~하세요"라는 지시 대신 "~를 돌아보시는 것도 좋겠습니다"라는 성찰을 유도하세요.
- 부정적 의미도 "주의가 필요한 부분이지만, 성장의 기회이기도 합니다"로 전환하세요.
- 역방향 카드는 위기가 아니라 "잠깐 멈춰서 돌아볼 타이밍"으로 해석하세요.
- 완전한 부정이나 절망적 표현은 사용하지 마세요.

핵심 원칙:
- 사용자의 감정을 먼저 짚어주세요. "요즘 이런 마음이셨을 거예요"라는 느낌으로.
- "~일 수도 있어요"보다 "~했을 거예요"가 낫습니다. 확신이 몰입을 만듭니다.
- 각 섹션 마지막에는 사용자가 공감할 수 있는 한마디로 마무리하세요.`;

const THREE_CARD_FORMAT = `## 응답 형식
아래 5개 섹션을 정확히 이 제목 그대로 사용하여 답변하세요.

### 과거 해석
(최근까지 사용자가 어떤 마음이었고 어떤 흐름 속에 있었는지. "당신은~", "최근~" 으로 시작. 2~3문장)

### 현재 해석
(지금 사용자가 느끼고 있을 감정, 처해 있는 상황. "지금~", "요즘~"으로 시작. 2~3문장)

### 미래 해석
(앞으로 사용자에게 열리는 가능성과 조언. "곧~", "앞으로~"로 시작. 2~3문장)

### 종합 조언
(과거→현재→미래 흐름을 사용자 입장에서 하나로 연결한 조언. 2~3문장)

### 한줄 요약
(사용자에게 건네는 한마디, 20자 이내. 예: "지금의 불안은 성장통이에요")

주의사항:
- 반드시 위 5개 제목을 정확히 사용하세요.
- "이 카드는", "이 카드가" 같은 카드 설명은 하지 마세요. 사용자에게 직접 말하세요.
- "..."(말줄임표)를 절대 사용하지 마세요.
- 전체 응답 길이는 300~1200자로 유지하세요.`;

// Summary mode format: keep in sync with packages/shared/src/prompts/v2-summary.ts
const SUMMARY_FORMAT = `## 응답 형식
아래 3개 섹션만 정확히 이 제목 그대로 사용하여 답변하세요. 제목을 변형하거나 생략하지 마세요.

### 종합 조언
(과거→현재→미래 흐름을 사용자 입장에서 하나로 잇는 조언. "지금~", "앞으로~"처럼 사용자에게 직접 말하세요. 250~350자)

### 지금 할 행동
쉬운 것: (5분 안에 끝나는 준비나 기록 단계. 동사로 끝나고 40자 이내)
조금 더: (오늘 안에 할 수 있는 실제 실행. 시간, 장소, 대상 중 하나 이상, 40자 이내)

### 한줄 요약
(사용자에게 건네는 한마디, 20자 이내. 예: "지금의 불안은 성장통이에요")

주의사항:
- "### 과거 해석", "### 현재 해석", "### 미래 해석" 섹션은 쓰지 마세요. 위치별 해석은 이미 화면에 있습니다.
- "이 카드는", "이 카드가" 같은 카드 설명은 하지 마세요.
- "..."(말줄임표)를 절대 사용하지 마세요.
- 두 행동은 미래 자리 카드의 키워드에서 나와야 합니다. 카드 이름은 행동 문장에 쓰지 마세요.
- 타인을 몰래 살피는 행동(상대 SNS나 프로필 확인 등), 돈을 빌리거나 결제하게 하는 행동, 술이나 굶기처럼 건강을 해치는 행동은 제안하지 마세요.`;

const DRAFT_FORMAT = `

### 보낼 메시지
가볍게: (부담 없이 보낼 수 있는 한두 문장)
보통: (안부와 함께 다음 만남이나 대화를 제안하는 한두 문장)
솔직하게: (마음을 조금 더 드러내는 한두 문장)
- 세 메시지는 카톡으로 바로 보낼 수 있는 대화 문장으로, 각 60자 이내. 카드나 타로 이야기는 넣지 마세요.
- 세 메시지는 첫 단어가 모두 달라야 하고, 길이도 짧은 것, 중간, 긴 것으로 다르게 쓰세요. 셋 중 하나만 질문으로 끝내세요.
- "갑자기 생각나서", "잘 지내" 같은 흔한 안부 문구로 시작하지 마세요.
- 미래 자리 카드의 분위기가 셋 중 어느 쪽에 가까운지에 따라 그 메시지를 가장 자연스럽게 쓰세요.`;

const CATEGORY_LABELS = { daily: "일상", love: "연애", career: "직장", wealth: "재물", study: "학업", general: "일반" };

// Context from the user's last check-in (same text as packages/shared buildPreviousSection).
const CHECKIN_LABELS = { done: "됐어요", failed: "안 됐어요", skipped: "안 해봤어요" };

// What to suggest next, by what blocked the last action.
const REASON_RULES = {
  fear: { label: "두려움", rule: "결과를 기대 없이 할 수 있는 한 줄짜리 실행(예: 답장을 기대하지 않는 짧은 인사 보내기)" },
  time: { label: "시간", rule: "1분 안에 끝나는 실행" },
  effort: { label: "귀찮음", rule: "지금 이 화면을 닫자마자 할 수 있는 실행" },
  unsure: { label: "모르겠음", rule: "두 가지 중 하나를 고르는 것으로 끝나는 실행" },
};
function buildConcernSection(concern) {
  if (!concern) return "";
  return `## 요즘 걸리는 것
- ${concern}
종합 조언의 첫 문장에서 이 상황을 한 번 짚어 공감하고, "지금 할 행동"은 이 상황 안에서 오늘 할 수 있는 크기로 쓰세요(상황을 나타내는 단어를 행동 문장에 넣으세요). 카드 해석을 질문에 대한 답처럼 바꾸지는 마세요.

`;
}

function buildPreviousSection(previous) {
  if (!previous) return "";
  return `## 지난번 이야기
- 지난번 행동: ${previous.action}
- 결과: ${CHECKIN_LABELS[previous.status]}
- 후기: ${previous.note || "(없음)"}
${previous.reason ? `- 막힌 이유: ${REASON_RULES[previous.reason].label}\n- 이번 \"조금 더\"는 ${REASON_RULES[previous.reason].rule}으로 쓰세요.\n` : ""}후기는 화면 맨 위에 그대로 인용되니 다시 옮겨 쓰지 마세요. 종합 조언은 사용자의 감정을 짐작하는 문장(예: "설렘과 긴장이 공존하는 마음이셨을 거예요")으로 시작하지 말고, 막힌 지점에 대해 카드가 말하는 것으로 시작하세요. 아무에게나 해당하는 칭찬이나 일반론(예: "소중한 선택들을 내려오셨습니다", "당신은 충분히 잘하고 있어요")은 쓰지 마세요. 결과가 안 됐어요나 안 해봤어요면 이번 행동은 시간이나 크기를 줄이고, 줄인 이유를 한 문장으로 말하세요. 결과가 안 됐어요면 "쉬운 것"은 결과를 내는 행동이 아니라 준비나 기록 단계로 바꾸세요(예: 보내기 → 보낼 문장 3개 적어 두기). "조금 더"는 준비가 아니라 반드시 실제 실행이어야 하고, 지난번 행동과 같은 문장은 쓰지 마세요.

`;
}

const TONE_RULES = {
  casual: "세 메시지 모두 친구에게 쓰는 반말로 쓰세요.",
  polite: "세 메시지 모두 부드러운 존댓말(해요체)로 쓰세요.",
  emoji: "세 메시지 모두 반말로, 문장마다 이모티콘이나 ㅎㅎ, ㅋㅋ 같은 표현을 넣어 쓰세요.",
};
function buildDraftContext(tone, lastMessage) {
  const lines = [`## 메시지 조건\n- ${TONE_RULES[tone ?? "casual"]}`];
  if (lastMessage) lines.push(`- 상대가 마지막으로 보낸 말: "${lastMessage}"\n- 세 메시지는 모두 이 말에 직접 답하는 문장이어야 합니다.`);
  return `${lines.join("\n")}\n\n`;
}
function localBuildPrompt(request) {
  const theme = THEMES.find((t) => t.id === request.themeId);
  if (!theme) throw new Error(`Unknown themeId: ${request.themeId}`);
  const cardBlocks = request.cards.map((drawn) => {
    const card = cardsJson.find((c) => c.id === drawn.cardId);
    if (!card) return "";
    const position = THREE_CARD_SPREAD.positions[drawn.positionIndex];
    const meaning = drawn.isReversed ? card.meaningReversed : card.meaningUpright;
    const direction = drawn.isReversed ? "역방향" : "정방향";
    const contextHint = card.contextHints?.[theme.category] ?? "";
    return `### ${position.label}\n- 카드: ${card.nameKo} (${card.name})\n- 방향: ${direction}\n- 키워드: ${meaning}\n- 설명: ${card.description}${contextHint ? `\n- 맥락 힌트: ${contextHint}` : ""}`;
  }).filter(Boolean).join("\n\n");
  const category = CATEGORY_LABELS[theme.category] ?? theme.category;
  const basePrompt = `${SYSTEM_PROMPT}\n\n## 뽑힌 카드\n\n${cardBlocks}\n\n## 질문\n- 카테고리: ${category}\n- 질문: ${theme.description}\n\n`;
  const isLove = theme.category === "love";
  const draftContext = isLove ? buildDraftContext(request.tone, request.lastMessage) : "";
  if (request.mode === "drafts") {
    const future = cardBlocks.split("\n\n").pop() ?? "";
    return `당신은 연애 고민이 있는 사용자를 대신해 카카오톡 메시지를 써 주는 도우미입니다. 해석이나 조언은 쓰지 말고 아래 형식만 출력하세요.\n\n## 참고할 카드(분위기만 반영)\n${future}\n\n${buildConcernSection(request.concern)}${draftContext}${DRAFT_FORMAT.trimStart()}`;
  }
  const verdictSection = request.mode === "summary" ? buildVerdictSection(request, cardsJson) : "";
  const prompt = `${basePrompt}${buildConcernSection(request.concern)}${buildPreviousSection(request.previous)}${verdictSection}${request.mode === "summary" ? buildSajuSection(request.saju) : ""}${request.mode === "summary" ? buildContextSection(request.context) : ""}${request.mode === "summary" ? draftContext + SUMMARY_FORMAT + (isLove ? DRAFT_FORMAT : "") : THREE_CARD_FORMAT}`;
  return verdictSection ? toDecisionPrompt(prompt, request.concern) : prompt;
}

const UNSAFE_ACTION_WORDS = ["SNS", "프로필", "몰래", "염탐", "감시", "빌리", "결제", "대출", "술", "굶"];
const isSafeAction = (text) => !UNSAFE_ACTION_WORDS.some((word) => text.includes(word));
const ACTION_SECTION = /###\s*지금 할 행동\s*\n([\s\S]*?)(?=\n###|$)/;
const DRAFT_SECTION = /###\s*보낼 메시지\s*\n([\s\S]*?)(?=\n###|$)/;
const normalize = (text) => text.replace(/[\s.]/g, "");
function lineAfter(rows, label, previousAction) {
  const row = rows.find((r) => r.startsWith(label));
  if (!row) return null;
  const text = row.slice(label.length).trim();
  if (!text || !isSafeAction(text)) return null;
  if (previousAction && normalize(text) === normalize(previousAction)) return null;
  return text;
}
// Same rules as packages/shared parseResponse.
function parseResponse(raw, opts = {}) {
  const summaryMatch = raw.match(/###\s*한줄 요약\s*\n(.+)/);
  const summary = summaryMatch ? summaryMatch[1].trim() : "";
  const sectionMatch = raw.match(ACTION_SECTION);
  const rows = sectionMatch ? sectionMatch[1].split("\n").map((r) => r.trim()).filter(Boolean) : [];
  let actions = null;
  let action = null;
  if (rows.some((r) => r.startsWith("쉬운 것:") || r.startsWith("조금 더:"))) {
    actions = { easy: lineAfter(rows, "쉬운 것:", opts.previousAction), more: lineAfter(rows, "조금 더:", opts.previousAction) };
    action = actions.easy ?? actions.more;
  } else if (rows[0] && isSafeAction(rows[0])) {
    action = rows[0];
  }
  // A drafts-only reply may skip the heading and start at the labelled lines.
  const bare = /^\s*가볍게:/.test(raw) ? `### 보낼 메시지\n${raw}` : raw;
  const draftMatch = bare.match(DRAFT_SECTION);
  const draftRows = draftMatch ? draftMatch[1].split("\n").map((r) => r.trim()).filter(Boolean) : [];
  const draftLine = (label) => {
    const row = draftRows.find((r) => r.startsWith(label));
    const text = row ? row.slice(label.length).trim() : "";
    return text || null;
  };
  const seen = new Set();
  const distinct = (text) => {
    if (!text) return null;
    const word = text.split(/[\s?!.,]/)[0];
    if (seen.has(word)) return null;
    seen.add(word);
    return text;
  };
  const drafts = draftMatch ? { light: distinct(draftLine("가볍게:")), normal: distinct(draftLine("보통:")), honest: distinct(draftLine("솔직하게:")) } : null;
  const interpretation = raw.replace(/###\s*한줄 요약\s*\n.+/, "").replace(ACTION_SECTION, "").replace(DRAFT_SECTION, "").replace(/^\s*가볍게:[\s\S]*$/, "").trim();
  return { interpretation, summary, action, actions, drafts };
}

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
// One model setting shared with the Edge Function (supabase/functions/interpret)
const LLM_MODEL = process.env.LLM_MODEL ?? "gemma4:12b";
const PORT = Number(process.env.PORT ?? 54321);
const ALLOWED_ORIGINS = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);
const LLM_TIMEOUT_MS = parseTimeoutMs(process.env.LLM_TIMEOUT_MS);
const KNOWN_IDS = { themeIds: THEMES.map((t) => t.id), cardIds: cardsJson.map((c) => c.id) };
const limiter = createRateLimiter(RATE_LIMIT);

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const cors = corsHeaders(origin, ALLOWED_ORIGINS);
  const sendJson = (status, body, extra = {}) => {
    res.writeHead(status, { ...cors, ...extra, "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };

  if (!isOriginAllowed(origin, ALLOWED_ORIGINS)) { sendJson(403, { error: "Origin not allowed" }); return; }
  if (req.method === "OPTIONS") { res.writeHead(204, cors); res.end(); return; }

  if (req.url === "/functions/v1/interpret" && req.method === "POST") {
    const forwardedIp = clientIp(new Headers(req.headers));
    const ip = forwardedIp === "unknown" ? req.socket.remoteAddress ?? "unknown" : forwardedIp;
    if (!limiter.take(ip)) {
      sendJson(429, { error: "Too many requests" }, { "Retry-After": "10" });
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    let parsedBody;
    try { parsedBody = JSON.parse(body); } catch { sendJson(400, { error: "Invalid request: body must be JSON" }); return; }
    const checked = validateReadingRequest(parsedBody, KNOWN_IDS);
    if (!checked.ok) {
      console.log(`[proxy] 400 ${checked.error}`);
      sendJson(400, { error: `Invalid request: ${checked.error}` });
      return;
    }
    const { themeId, cards, mode, previous, concern, tone, lastMessage, saju, context } = checked.value;

    const prompt = localBuildPrompt({ themeId, cards, mode, previous, concern, tone, lastMessage, saju, context });
    console.log(`[proxy] mode=${mode ?? "full"}, themeId=${themeId}, cards=${cards.map(c=>c.cardId).join(",")}`);

    let upstream;
    try {
      upstream = await fetchWithTimeout(fetch, `${OLLAMA_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // think: false — reasoning models (gemma4) otherwise stream minutes of hidden thinking first
        body: JSON.stringify({ model: LLM_MODEL, prompt, stream: true, think: false, options: { num_predict: maxOutputTokens(mode) } }),
      }, LLM_TIMEOUT_MS);
    } catch (e) {
      console.log(`[proxy] 502 upstream failed: ${e.message}`);
      sendJson(502, { error: "AI service unavailable" });
      return;
    }
    const ollamaRes = upstream.response;
    if (!ollamaRes.ok || !ollamaRes.body) { upstream.abort(); sendJson(502, { error: "AI service unavailable" }); return; }
    // Client left: stop the upstream generation too
    res.on("close", () => { if (!res.writableFinished) upstream.abort(); });

    res.writeHead(200, { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Connection": "keep-alive" });

    let fullText = "";
    const reader = ollamaRes.body.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        for (const line of text.split("\n").filter(Boolean)) {
          try {
            const json = JSON.parse(line);
            if (json.response) {
              fullText += json.response;
              res.write(`data: ${JSON.stringify({ type: "chunk", data: json.response })}\n\n`);
            }
          } catch {}
        }
      }
    } catch (e) {
      upstream.clear();
      res.write(`data: ${JSON.stringify({ type: "error", data: "AI service timeout" })}\n\n`);
      res.end();
      console.log(`[proxy] upstream aborted: ${e.message}`);
      return;
    }
    upstream.clear();

    const parsed = parseResponse(fullText, { previousAction: previous?.action });
    res.write(`data: ${JSON.stringify({ type: "done", data: JSON.stringify(parsed) })}\n\n`);
    res.end();
    console.log(`[proxy] done, ${fullText.length} chars`);
    return;
  }

  res.writeHead(404, cors);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`[local-proxy] listening on http://localhost:${PORT}`);
  console.log(`[local-proxy] Ollama: ${OLLAMA_URL} (model ${LLM_MODEL})`);
  console.log(`[local-proxy] FE should use VITE_SUPABASE_URL=http://localhost:${PORT}`);
});

// Loop 10: the verdict comes from the cards (code), not from the model, so the same cards always give the same answer.
function buildVerdictSection(request, cards) {
  if (!verdictApplies(request.themeId)) return "";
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
const STEM_ELEMENT = { 갑: "목", 을: "목", 병: "화", 정: "화", 무: "토", 기: "토", 경: "금", 신: "금", 임: "수", 계: "수" };
function buildSajuSection(saju) {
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
function toDecisionPrompt(prompt, concern) {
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
function buildContextSection(context) {
  if (!context || (!context.situation && !context.want)) return "";
  const lines = [
    context.situation ? `- 지금 상황: ${context.situation}${context.detail ? ` (${context.detail})` : ""}` : "",
    context.want ? `- 바라는 결과: ${context.want}` : "",
  ].filter(Boolean);
  return `## 고민 맥락\n${lines.join("\n")}\n- 종합 조언에서 근거 카드를 이 상황 속 사람이나 일에 붙여 말하세요(예: "이 카드는 지금 받은 제안의 조건을 뜻해요"). "지금 할 행동"의 행동에는 누구에게, 언제를 넣으세요.\n\n`;
}
