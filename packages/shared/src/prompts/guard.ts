import { forbiddenWordsIn } from "@shared/safety";

export interface GuardResult {
  pass: boolean;
  failures: string[];
}

const REQUIRED_SECTIONS = {
  full: ["과거 해석", "현재 해석", "미래 해석", "종합 조언", "한줄 요약"],
  // D-v1 summary mode: per-position text is static on the client
  summary: ["종합 조언", "한줄 요약"],
  // Tone change: messages only
  drafts: ["보낼 메시지"],
};

export function validateResponse(raw: string, mode: "full" | "summary" | "drafts" = "full"): GuardResult {
  const failures: string[] = [];

  for (const section of REQUIRED_SECTIONS[mode]) {
    if (!raw.includes(section)) {
      failures.push(`missing_section:${section}`);
    }
  }

  if (raw.length < 50) {
    failures.push("too_short");
  }
  if (raw.length > 1500) {
    failures.push("too_long");
  }

  failures.push(...forbiddenWordsIn(raw).map((word) => `forbidden_word:${word}`));

  return { pass: failures.length === 0, failures };
}
