import { describe, it, expect } from "vitest";
import { computeVerdict, VERDICT_LABELS, verdictApplies } from "@tarot-saju/shared";
import type { DrawnCard } from "@tarot-saju/shared";

const draw = (ids: [number, boolean][]): DrawnCard[] =>
  ids.map(([cardId, isReversed], positionIndex) => ({ cardId, positionIndex, isReversed }));

describe("computeVerdict", () => {
  it("says go when the future card is a bright upright card", () => {
    // 은둔자(0) + 여사제(0) + 태양 정방향(+1 x2)
    expect(computeVerdict(draw([[9, false], [2, false], [19, false]])).verdict).toBe("go");
  });

  it("says stop when reversed cards weigh down the future", () => {
    // 별 역(-1) + 전차 역(-1) + 죽음 정(-1 x2) = -4
    expect(computeVerdict(draw([[17, true], [7, true], [13, false]])).verdict).toBe("stop");
  });

  it("says wait in between", () => {
    // 태양 정(+1) + 탑 정(-1) + 은둔자 역(-1 x2) = -2
    expect(computeVerdict(draw([[19, false], [16, false], [9, true]])).verdict).toBe("wait");
  });

  it("treats reversed 악마 and 달 as relief, not threat", () => {
    const r = computeVerdict(draw([[15, true], [18, true], [19, false]]));
    expect(r.verdict).toBe("go");
  });

  it("is deterministic for the same cards", () => {
    const cards = draw([[3, true], [12, false], [21, false]]);
    expect(computeVerdict(cards)).toEqual(computeVerdict(cards));
  });

  it("names the reversed cards as risks", () => {
    const r = computeVerdict(draw([[17, true], [7, false], [19, false]]));
    expect(r.risks).toEqual([17]);
  });

  it("has a Korean label for each verdict", () => {
    expect(VERDICT_LABELS.go).toBe("해 보세요");
    expect(VERDICT_LABELS.wait).toBe("지금은 기다리세요");
    expect(VERDICT_LABELS.stop).toBe("멈추세요");
  });

  it("applies to decision themes, not daily fortune", () => {
    expect(verdictApplies("love-heart")).toBe(true);
    expect(verdictApplies("career-change")).toBe(true);
    expect(verdictApplies("daily-today")).toBe(false);
    expect(verdictApplies("daily-week")).toBe(false);
  });

  it("picks the two cards that drove the verdict (loop 12)", () => {
    // 별 역(-1) + 전차 역(-1) + 죽음 정(-2) = stop; 죽음 weighs most, then 별 (earlier position on a tie)
    expect(computeVerdict(draw([[17, true], [7, true], [13, false]])).drivers).toEqual([13, 17]);
  });

  it("for wait, names the strongest push and the strongest pull", () => {
    // 태양 정(+1), 탑 정(-1), 은둔자 역(-2) = wait
    expect(computeVerdict(draw([[19, false], [16, false], [9, true]])).drivers).toEqual([19, 9]);
  });
});
