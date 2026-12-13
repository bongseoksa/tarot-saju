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
