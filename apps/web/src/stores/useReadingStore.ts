import { create } from "zustand";
import type { DrawnCard, PreviousCheckin } from "@tarot-saju/shared";

interface ReadingState {
  themeId: string | null;
  cards: DrawnCard[];
  // Snapshot of the last check-in, sent with the next reading so it can follow up.
  previous: PreviousCheckin | null;
  setPrevious: (previous: PreviousCheckin | null) => void;
  // Optional one-line worry, used only for the opening and the suggested action.
  concern: string;
  setConcern: (concern: string) => void;
  // What the other person last said (love themes, optional).
  lastMessage: string;
  setLastMessage: (lastMessage: string) => void;
  // Loop 15: one-tap context chips (fixed texts).
  context: { situation?: string; want?: string; detail?: string };
  setContext: (context: { situation?: string; want?: string; detail?: string }) => void;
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
  concern: "",
  setConcern: (concern) => set({ concern }),
  lastMessage: "",
  setLastMessage: (lastMessage) => set({ lastMessage }),
  context: {},
  setContext: (context) => set({ context }),
  setTheme: (themeId) => set({ themeId, cards: [], concern: "", lastMessage: "", context: {} }),
  addCard: (card) =>
    set((state) => {
      if (state.cards.length >= 3) return state;
      return { cards: [...state.cards, card] };
    }),
  removeLastCard: () =>
    set((state) => ({ cards: state.cards.slice(0, -1) })),
  reset: () => set({ themeId: null, cards: [], previous: null, concern: "", lastMessage: "", context: {} }),
  clearDraw: () => set({ themeId: null, cards: [] }),
}));
