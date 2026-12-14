import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { getCardBackUrl, getCardImageUrl } from "@/utils/cardUtils";

const CARDS_DIR = path.resolve(__dirname, "../assets/cards");
// Largest card slot is about 120 CSS px wide; 3x DPR needs ~360 px, which fits well under this.
const MAX_CARD_BYTES = 60 * 1024;

describe("card images", () => {
  const ids = Array.from({ length: 22 }, (_, i) => i);

  it("serves every card face and the back as WebP", () => {
    for (const id of ids) {
      expect(getCardImageUrl(id)).toMatch(/card_\d{2}\.webp$/);
    }
    expect(getCardBackUrl()).toMatch(/card_back\.webp$/);
  });

  it("ships one WebP per card, each small, and no PNG in the bundle folder", () => {
    const files = readdirSync(CARDS_DIR);
    expect(files.filter((f) => f.endsWith(".png"))).toEqual([]);
    const expected = [
      ...ids.map((id) => `card_${String(id).padStart(2, "0")}.webp`),
      "card_back.webp",
    ];
    for (const name of expected) {
      const file = path.join(CARDS_DIR, name);
      expect(existsSync(file), name).toBe(true);
      expect(statSync(file).size, name).toBeLessThan(MAX_CARD_BYTES);
    }
  });
});
