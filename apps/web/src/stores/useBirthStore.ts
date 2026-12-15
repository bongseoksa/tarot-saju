import { create } from "zustand";
import { persist } from "zustand/middleware";
import { birthDateError, type BirthInput } from "@/lib/saju";

// The birth date stays on this device only (localStorage); it is never sent to the server.
interface BirthState {
  birth: BirthInput | null;
  setBirth: (birth: BirthInput) => void;
  clear: () => void;
}

export const useBirthStore = create<BirthState>()(
  persist(
    (set) => ({
      birth: null,
      setBirth: (birth) => set({ birth }),
      clear: () => set({ birth: null }),
    }),
    {
      name: "tarot-saju-birth",
      // Dates saved before the range check can crash the home and result pages: drop them on load.
      merge: (saved, current) => {
        const birth = (saved as Partial<BirthState> | undefined)?.birth ?? null;
        return { ...current, birth: birth && !birthDateError(birth) ? birth : null };
      },
    },
  ),
);
