import { describe, it, expect, beforeEach } from "vitest";
import { shouldShowInterstitial, nextReadingIndex } from "@/lib/adPolicy";

describe("adPolicy", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  describe("shouldShowInterstitial", () => {
    it("should return correct values for indices 1 to 8", () => {
      const expected = [false, true, false, false, true, false, false, true];
      for (let i = 1; i <= 8; i++) {
        expect(shouldShowInterstitial(i)).toBe(expected[i - 1]);
      }
    });
  });

  describe("nextReadingIndex", () => {
    it("should increment and return the correct reading index", () => {
      expect(nextReadingIndex()).toBe(1);
      expect(nextReadingIndex()).toBe(2);
      expect(nextReadingIndex()).toBe(3);
    });
  });
});

describe("HAS_AD_CONTENT", () => {
  // No ad SDK is wired yet, so ad slots must stay hidden (QA 27 "빈 자리 없음").
  it("is false until a real ad SDK is added", async () => {
    const { HAS_AD_CONTENT } = await import("@/lib/adPolicy");
    expect(HAS_AD_CONTENT).toBe(false);
  });
});
