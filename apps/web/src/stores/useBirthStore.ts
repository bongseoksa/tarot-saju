import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BirthInput } from "@/lib/saju";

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
    { name: "tarot-saju-birth" },
  ),
);
