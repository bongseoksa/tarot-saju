import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ReadingResult } from "@tarot-saju/shared";
import { createEncryptedStorage } from "@/utils/storageAdapter";

const MAX_HISTORY = 20;

interface HistoryState {
  results: ReadingResult[];
  addResult: (result: ReadingResult) => void;
  getResult: (id: string) => ReadingResult | undefined;
  setCheckin: (resultId: string, checkin: { status: 'done' | 'failed' | 'skipped'; note: string; updatedAt: string }) => void;
  getPendingCheckin: () => ReadingResult | undefined;
  setAction: (resultId: string, action: string) => void;
  setSentTone: (resultId: string, tone: "light" | "normal" | "honest") => void;
  clear: () => void;
}

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set, get) => ({
      results: [],
      addResult: (result) =>
        set((state) => ({
          results: [result, ...state.results].slice(0, MAX_HISTORY),
        })),
      getResult: (id) => get().results.find((r) => r.id === id),
      setCheckin: (resultId, checkin) => {
        const result = get().results.find((r) => r.id === resultId);
        if (result) {
          set((state) => ({
            results: state.results.map((r) =>
              r.id === resultId ? { ...r, checkin } : r
            ),
          }));
        }
      },
      setAction: (resultId, action) =>
        set((state) => ({ results: state.results.map((r) => (r.id === resultId ? { ...r, action } : r)) })),
      setSentTone: (resultId, tone) =>
        set((state) => ({ results: state.results.map((r) => (r.id === resultId ? { ...r, sentTone: tone } : r)) })),
      getPendingCheckin: () => get().results.find((r) => !!r.action && !r.checkin),
      clear: () => set({ results: [] }),
    }),
    {
      name: "jeomhana-history",
      storage: createEncryptedStorage(),
    },
  ),
);
