import { describe, it, expect } from "vitest";
import { CONTEXT_CHIPS, contextChipsFor } from "@tarot-saju/shared";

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
});
