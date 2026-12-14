export interface ParsedResponse {
  interpretation: string;
  summary: string;
  action: string | null;
}

export function parseResponse(raw: string): ParsedResponse {
  const summaryMatch = raw.match(/###\s*한줄 요약\s*\n(.+)/);
  const summary = summaryMatch ? summaryMatch[1].trim() : "";
  
  const actionMatch = raw.match(/###\s*지금 할 행동\s*\n(.+)/);
  const action = actionMatch ? actionMatch[1].trim() : null;

  const interpretation = raw
    .replace(/###\s*한줄 요약\s*\n.+/, "")
    .replace(/###\s*지금 할 행동\s*\n.+/, "")
    .trim();

  return { interpretation, summary, action };
}
