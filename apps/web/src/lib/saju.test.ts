import { describe, it, expect } from "vitest";
import { computeSaju, todayTenGod, TEN_GOD_DAILY, SAJU_METHOD_NOTE } from "@/lib/saju";

describe("computeSaju", () => {
  it("computes the four pillars from a solar birth date and time", () => {
    const s = computeSaju({ year: 1995, month: 3, day: 14, hour: 9, minute: 30 });
    expect(s.pillars).toEqual({ year: "을해", month: "기묘", day: "갑진", hour: "기사" });
    expect(s.dayMaster).toBe("갑");
  });

  it("leaves the hour pillar empty when the birth time is unknown", () => {
    const s = computeSaju({ year: 1995, month: 3, day: 14, hour: null });
    expect(s.pillars.hour).toBeNull();
    expect(s.pillars.day).toBe("갑진");
  });

  it("states the method used", () => {
    expect(SAJU_METHOD_NOTE).toContain("자정");
    expect(SAJU_METHOD_NOTE).toContain("진태양시");
  });
});

describe("todayTenGod", () => {
  it("relates today's day stem to my day master", () => {
    // 2026-12-15 is a 계해 day; 계 to a 갑 day master is 정인.
    expect(todayTenGod("갑", new Date(2026, 11, 15, 12))).toBe("정인");
  });

  it("has a one-line daily text for every ten god", () => {
    const gods = ["비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인"];
    for (const g of gods) {
      expect(TEN_GOD_DAILY[g as keyof typeof TEN_GOD_DAILY].length).toBeGreaterThan(5);
      expect(TEN_GOD_DAILY[g as keyof typeof TEN_GOD_DAILY].length).toBeLessThanOrEqual(40);
    }
  });
});
