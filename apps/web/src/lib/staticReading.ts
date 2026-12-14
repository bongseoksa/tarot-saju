import type { TarotCard } from "@tarot-saju/shared";

/**
 * Categories for tarot reading.
 */
export type Category = "daily" | "love" | "career" | "wealth" | "study" | "general";

/**
 * Generates static position-based interpretation.
 * 
 * @param card - Tarot card data
 * @param isReversed - Whether the card is reversed
 * @param position - Position of the card (e.g., Past, Present, Future)
 * @param category - Interpretation category
 * @returns Combined interpretation string
 */
export function buildStaticPosition(
  card: TarotCard,
  isReversed: boolean,
  position: string,
  category: Category
): string {
  const keywordsSource = isReversed ? card.meaningReversed : card.meaningUpright;
  const keywords = keywordsSource
    .split(",")
    .map((k) => k.trim())
    .slice(0, 2)
    .join(", ");

  // Context hints in the card data describe the upright meaning only.
  let hint = "";
  if (!isReversed) {
    const source = card.contextHints?.[category] ?? card.contextHints?.general;
    if (source) hint = firstPhrase(source);
  }

  const base = `${position}의 ${card.nameKo}${isReversed ? "(역방향)" : ""}: ${keywords}.`;
  return hint ? `${base} ${hint}.` : base;
}

/** First comma-separated phrase, ignoring commas inside parentheses. */
function firstPhrase(text: string): string {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) return text.slice(0, i).trim();
  }
  return text.trim();
}

/**
 * Generates static summary of all cards.
 * 
 * @param entries - Array of card information
 * @returns Summary string
 */
export function buildStaticSummary(
  entries: { card: TarotCard; isReversed: boolean }[]
): string {
  if (entries.length === 0) return "";

  const names = entries.map((e) => e.card.nameKo).join(" → ");
  
  // Highlight the second (present) card, or the first card if only one exists
  const target = entries[1] ?? entries[0];
  const source = target.isReversed ? target.card.meaningReversed : target.card.meaningUpright;
  const firstKeyword = source.split(",")[0].trim();

  // A reversed keyword is usually a caution, so do not ask the user to hold on to it.
  return target.isReversed
    ? `${names}의 흐름이에요. 지금은 '${firstKeyword}' 쪽을 조심스럽게 살펴보세요.`
    : `${names}의 흐름이에요. 지금은 '${firstKeyword}'에 마음을 두어 보세요.`;
}

/**
 * Short static one-liner used when the LLM summary is unavailable.
 * Highlights the same card as buildStaticSummary.
 */
export function buildStaticOneLiner(entries: { card: TarotCard; isReversed: boolean }[]): string {
  if (entries.length === 0) return "";
  const target = entries[1] ?? entries[0];
  const source = target.isReversed ? target.card.meaningReversed : target.card.meaningUpright;
  const kw = source.split(",")[0].trim();
  return target.isReversed ? `'${kw}' 쪽을 살펴볼 때예요` : `'${kw}'에 마음을 둘 때예요`;
}
