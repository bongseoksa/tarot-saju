// Hand-synced copy of packages/shared/src/verdict.ts (edgeSync.test.ts checks it).
interface DrawnCard { cardId: number; positionIndex: number; isReversed: boolean }

export type Verdict = "go" | "wait" | "stop";

export const VERDICT_LABELS: Record<Verdict, string> = {
  go: "해 보세요",
  wait: "지금은 기다리세요",
  stop: "멈추세요",
};

// Leaning of each major arcana card, upright and reversed: +1 pushes forward, -1 holds back.
const UPRIGHT: Record<number, number> = {
  0: 1, 1: 1, 2: 0, 3: 1, 4: 0, 5: 0, 6: 1, 7: 1, 8: 1, 9: 0, 10: 1,
  11: 0, 12: -1, 13: -1, 14: 0, 15: -1, 16: -1, 17: 1, 18: -1, 19: 1, 20: 1, 21: 1,
};
// Reversed meanings are mostly blocked energy; 악마, 달 reversed mean release, 탑 reversed is mixed.
const REVERSED: Record<number, number> = Object.fromEntries(
  Object.keys(UPRIGHT).map((id) => [Number(id), -1]),
);
REVERSED[15] = 1;
REVERSED[16] = 0;
REVERSED[18] = 1;

// The future position (index 2) counts double.
const POSITION_WEIGHT = [1, 1, 2];
const GO_AT = 0;
const STOP_AT = -3;

const NO_VERDICT_THEMES = new Set(["daily-today", "daily-week"]);

export function verdictApplies(themeId: string): boolean {
  return !NO_VERDICT_THEMES.has(themeId);
}

export interface VerdictResult {
  verdict: Verdict;
  score: number;
  // Card ids drawn reversed and leaning backward; the reading must name them as risks.
  risks: number[];
  // Loop 12: the two cards that decided the verdict, used as the stated reason.
  drivers: number[];
}

export function computeVerdict(cards: DrawnCard[]): VerdictResult {
  let score = 0;
  const risks: number[] = [];
  const parts: { id: number; pos: number; value: number }[] = [];
  for (const c of cards) {
    const lean = (c.isReversed ? REVERSED : UPRIGHT)[c.cardId] ?? 0;
    const value = lean * (POSITION_WEIGHT[c.positionIndex] ?? 1);
    score += value;
    parts.push({ id: c.cardId, pos: c.positionIndex, value });
    if (c.isReversed && lean < 0) risks.push(c.cardId);
  }
  const verdict: Verdict = score >= GO_AT ? "go" : score <= STOP_AT ? "stop" : "wait";
  return { verdict, score, risks, drivers: pickDrivers(parts, verdict) };
}

// Ties keep the earlier position first (Array.prototype.sort is stable).
function pickDrivers(parts: { id: number; pos: number; value: number }[], verdict: Verdict): number[] {
  const byPos = [...parts].sort((a, b) => a.pos - b.pos);
  if (verdict === "wait") {
    const push = [...byPos].sort((a, b) => b.value - a.value)[0];
    const pull = [...byPos].sort((a, b) => a.value - b.value)[0];
    return push && pull && push.id !== pull.id ? [push.id, pull.id] : byPos.slice(0, 2).map((p) => p.id);
  }
  const sign = verdict === "go" ? -1 : 1;
  return [...byPos].sort((a, b) => sign * (a.value - b.value)).slice(0, 2).map((p) => p.id);
}
