import { create } from "zustand";
import type { DrawnCard, PreviousCheckin } from "@tarot-saju/shared";

interface ReadingState {
  themeId: string | null;
  cards: DrawnCard[];
  // Snapshot of the last check-in, sent with the next reading so it can follow up.
  previous: PreviousCheckin | null;
  setPrevious: (previous: PreviousCheckin | null) => void;
  setTheme: (themeId: string) => void;
  addCard: (card: DrawnCard) => void;
  removeLastCard: () => void;
  reset: () => void;
  // Clears the current draw but keeps the check-in snapshot for the follow-up reading.
  clearDraw: () => void;
}

export const useReadingStore = create<ReadingState>((set) => ({
  themeId: null,
  cards: [],
  previous: null,
  setPrevious: (previous) => set({ previous }),
  setTheme: (themeId) => set({ themeId, cards: [] }),
  addCard: (card) =>
    set((state) => {
      if (state.cards.length >= 3) return state;
      return { cards: [...state.cards, card] };
    }),
  removeLastCard: () =>
    set((state) => ({ cards: state.cards.slice(0, -1) })),
  reset: () => set({ themeId: null, cards: [], previous: null }),
  clearDraw: () => set({ themeId: null, cards: [] }),
}));
