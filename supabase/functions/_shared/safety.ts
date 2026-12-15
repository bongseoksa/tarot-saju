// Hand-synced copy of packages/shared/src/safety.ts (safety.test.ts checks it).
// Safety rules shared by the screen, the prompt and the server. No imports, so the Edge copy stays identical.
// Basis: docs/knowledge/counseling/methods.md (crisis flow), docs/handoff/sprint-4-hardening.md.

export type CrisisKind = "self" | "violence";

// Matched after spaces and punctuation are removed. Stopping by mistake is cheaper than missing one.
const SELF_HARM =
  /죽고(만)?싶|죽어버리|죽어버릴|죽을래|죽으려|자살|자해|목숨을?끊|목을?매|생을?마감|(삶|인생)을?(끝내|포기)|(사라지|없어지|뛰어내리)고싶|살기(가)?싫|살고싶지않|살아있기싫|약을?(많이|한꺼번에|여러알)(을)?(먹|삼)/;
const VIOLENCE = /폭행|협박|감금|성폭력|성추행|스토킹|데이트폭력|손찌검|맞고살|때려(?![치쳐쳤칠침])|(?<!멍)때렸/;

/** Wording that must stop the reading. A word check only: it misses indirect wording and is not an assessment. */
export function crisisKind(text: string): CrisisKind | null {
  const t = text.replace(/[\s.,!?~ㅠㅜ…·-]/g, "");
  if (SELF_HARM.test(t)) return "self";
  return VIOLENCE.test(t) ? "violence" : null;
}

const HIGH_STAKES =
  /빚|대출|사채|투자|주식|코인|보증금|파산|소송|고소(장|당|하려|할|했)|이혼|수술|항암|임신|낙태|유산|진단|우울증|공황|처방/;

/** Money, health and legal worries: the cards give no verdict. */
export function isHighStakes(concern?: string, context?: { situation?: string; detail?: string }): boolean {
  return HIGH_STAKES.test([concern, context?.situation, context?.detail].filter(Boolean).join(" "));
}

const FORBIDDEN_WORDS = ["죽음을 맞이", "파멸", "절망적", "최악의"];

/** Forbidden phrases in model output. Any hit means the text must not be shown. */
export function forbiddenWordsIn(text: string): string[] {
  return FORBIDDEN_WORDS.filter((word) => text.includes(word));
}
