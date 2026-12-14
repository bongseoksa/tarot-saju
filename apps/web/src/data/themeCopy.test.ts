import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { THEMES, THREE_CARD_SPREAD } from "@tarot-saju/shared";

// The edge function keeps its own copy of the themes and sends the description to the LLM.
const edgeSource = readFileSync(
  path.resolve(__dirname, "../../../../supabase/functions/_shared/mod.ts"),
  "utf8",
);

describe("theme copy matches the spread", () => {
  it("never promises a single card for a three-card spread", () => {
    for (const theme of THEMES) {
      expect(theme.spreadType).toBe("three-card");
      expect(theme.positions).toHaveLength(THREE_CARD_SPREAD.cardCount);
      expect(theme.description, theme.id).not.toMatch(/한 장|1장|카드 하나/);
    }
  });

  it("keeps the edge function copy of each description in sync", () => {
    for (const theme of THEMES) {
      expect(edgeSource, theme.id).toContain(`description: "${theme.description}"`);
    }
  });
});
