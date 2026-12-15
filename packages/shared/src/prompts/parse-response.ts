export interface ActionOptions {
  easy: string | null;
  more: string | null;
}

export interface MessageDrafts {
  light: string | null;
  normal: string | null;
  honest: string | null;
}

export interface ParsedResponse {
  interpretation: string;
  summary: string;
  action: string | null;
  actions: ActionOptions | null;
  drafts: MessageDrafts | null;
}

// Actions we never show: watching others, money, health risks.
export const UNSAFE_ACTION_WORDS = ["SNS", "프로필", "몰래", "염탐", "감시", "빌리", "결제", "대출", "음주", "혼술", "굶"];

// "술" only as its own word, so 기술 and 미술관 pass.
const isSafeAction = (text: string) =>
  !UNSAFE_ACTION_WORDS.some((word) => text.includes(word)) && !/(?<![가-힣])술/.test(text);

// Body of the "### 지금 할 행동" section, up to the next heading.
const ACTION_SECTION = /###\s*지금 할 행동\s*\n([\s\S]*?)(?=\n###|$)/;
const DRAFT_SECTION = /###\s*보낼 메시지\s*\n([\s\S]*?)(?=\n###|$)/;

const normalize = (text: string) => text.replace(/[\s.]/g, "");

function lineAfter(rows: string[], label: string, previousAction?: string): string | null {
  const row = rows.find((r) => r.startsWith(label));
  if (!row) return null;
  const text = row.slice(label.length).trim();
  if (!text || !isSafeAction(text)) return null;
  // Never hand back the action that just failed.
  if (previousAction && normalize(text) === normalize(previousAction)) return null;
  return text;
}

export interface ParseOptions {
  previousAction?: string;
}

export function parseResponse(raw: string, opts: ParseOptions = {}): ParsedResponse {
  const summaryMatch = raw.match(/###\s*한줄 요약\s*\n(.+)/);
  const summary = summaryMatch ? summaryMatch[1].trim() : "";

  const sectionMatch = raw.match(ACTION_SECTION);
  const rows = sectionMatch ? sectionMatch[1].split("\n").map((r) => r.trim()).filter(Boolean) : [];

  let actions: ActionOptions | null = null;
  let action: string | null = null;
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
  const draftLine = (label: string) => {
    const row = draftRows.find((r) => r.startsWith(label));
    const text = row ? row.slice(label.length).trim() : "";
    return text || null;
  };
  // Three drafts that open with the same word read as one message; keep the first.
  const firstWord = (text: string | null) => (text ? text.split(/[\s?!.,]/)[0] : "");
  const seen = new Set<string>();
  const distinct = (text: string | null) => {
    if (!text) return null;
    const word = firstWord(text);
    if (seen.has(word)) return null;
    seen.add(word);
    return text;
  };
  const drafts = draftMatch
    ? { light: distinct(draftLine("가볍게:")), normal: distinct(draftLine("보통:")), honest: distinct(draftLine("솔직하게:")) }
    : null;

  const interpretation = raw
    .replace(/###\s*한줄 요약\s*\n.+/, "")
    .replace(ACTION_SECTION, "")
    .replace(DRAFT_SECTION, "").replace(/^\s*가볍게:[\s\S]*$/, "")
    .trim();

  return { interpretation, summary, action, actions, drafts };
}
