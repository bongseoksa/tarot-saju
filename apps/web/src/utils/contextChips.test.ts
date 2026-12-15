import { describe, it, expect } from "vitest";
import { CONTEXT_CHIPS, contextChipsFor, CHIP_DETAIL, hasContactInfo } from "@tarot-saju/shared";

describe("context chips (loop 15)", () => {
  it("has 4 situation chips and 3 wanted-outcome chips per decision category", () => {
    for (const cat of ["love", "career", "study", "wealth", "general"]) {
      expect(CONTEXT_CHIPS[cat].situation).toHaveLength(4);
      expect(CONTEXT_CHIPS[cat].want).toHaveLength(3);
      for (const t of [...CONTEXT_CHIPS[cat].situation, ...CONTEXT_CHIPS[cat].want]) expect(t.length).toBeLessThanOrEqual(16);
    }
  });
  it("gives chips by theme and none for daily fortune", () => {
    expect(contextChipsFor("career-change")).toBe(CONTEXT_CHIPS.career);
    expect(contextChipsFor("daily-today")).toBeNull();
  });

  it("has a detail question and a fact example for every situation chip (loop 16)", () => {
    for (const set of Object.values(CONTEXT_CHIPS)) {
      for (const chip of set.situation) {
        expect(CHIP_DETAIL[chip]?.question.length).toBeGreaterThan(3);
        expect(CHIP_DETAIL[chip]?.example.length).toBeGreaterThan(3);
      }
    }
  });
  it("spots phone numbers and emails", () => {
    expect(hasContactInfo("010-1234-5678로 연락")).toBe(true);
    expect(hasContactInfo("01012345678")).toBe(true);
    expect(hasContactInfo("me@example.com")).toBe(true);
    expect(hasContactInfo("연봉 15%, 스타트업")).toBe(false);
    expect(hasContactInfo("2주 전, 내가 먼저")).toBe(false);
  });
});

