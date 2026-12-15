export interface ActionOptions {
  easy: string | null;
  more: string | null;
}

export interface ParsedResponse {
  interpretation: string;
  summary: string;
  action: string | null;
  actions: ActionOptions | null;
}

// Actions we never show: watching others, money, health risks.
export const UNSAFE_ACTION_WORDS = ["SNS", "프로필", "몰래", "염탐", "감시", "빌리", "결제", "대출", "술", "굶"];

const isSafeAction = (text: string) => !UNSAFE_ACTION_WORDS.some((word) => text.includes(word));

// Body of the "### 지금 할 행동" section, up to the next heading.
const ACTION_SECTION = /###\s*지금 할 행동\s*\n([\s\S]*?)(?=\n###|$)/;

function lineAfter(rows: string[], label: string): string | null {
  const row = rows.find((r) => r.startsWith(label));
  if (!row) return null;
  const text = row.slice(label.length).trim();
  return text && isSafeAction(text) ? text : null;
}

export function parseResponse(raw: string): ParsedResponse {
  const summaryMatch = raw.match(/###\s*한줄 요약\s*\n(.+)/);
  const summary = summaryMatch ? summaryMatch[1].trim() : "";

  const sectionMatch = raw.match(ACTION_SECTION);
  const rows = sectionMatch ? sectionMatch[1].split("\n").map((r) => r.trim()).filter(Boolean) : [];

  let actions: ActionOptions | null = null;
  let action: string | null = null;
  if (rows.some((r) => r.startsWith("쉬운 것:") || r.startsWith("조금 더:"))) {
    actions = { easy: lineAfter(rows, "쉬운 것:"), more: lineAfter(rows, "조금 더:") };
    action = actions.easy ?? actions.more;
  } else if (rows[0] && isSafeAction(rows[0])) {
    action = rows[0];
  }

  const interpretation = raw
    .replace(/###\s*한줄 요약\s*\n.+/, "")
    .replace(ACTION_SECTION, "")
    .trim();

  return { interpretation, summary, action, actions };
}
