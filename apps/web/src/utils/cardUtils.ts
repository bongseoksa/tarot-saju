import { TAROT_CARDS } from "@tarot-saju/shared";
import type { TarotCard } from "@tarot-saju/shared";

export function getCardById(id: number): TarotCard | undefined {
  return TAROT_CARDS.find((c: TarotCard) => c.id === id);
}

/** Fisher-Yates shuffle; returns a new array. */
export function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function getRandomReversed(): boolean {
  return Math.random() < 0.5;
}

// WebP files are generated from the design PNGs by scripts/build-card-images.mjs.
const cardImages = import.meta.glob<{ default: string }>(
  "@/assets/cards/*.webp",
  { eager: true },
);

export function getCardImageUrl(cardId: number): string {
  const fileName = `card_${String(cardId).padStart(2, "0")}.webp`;
  const match = Object.entries(cardImages).find(([path]) =>
    path.endsWith(`/${fileName}`),
  );
  return match ? match[1].default : "";
}

export function getCardBackUrl(): string {
  const match = Object.entries(cardImages).find(([path]) =>
    path.endsWith("/card_back.webp"),
  );
  return match ? match[1].default : "";
}
