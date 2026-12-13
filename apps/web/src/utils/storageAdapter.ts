import { createJSONStorage } from "zustand/middleware";
import { encrypt, decrypt } from "@/utils/storageUtil";

export function createEncryptedStorage() {
  return createJSONStorage(() => ({
    getItem: (name: string) => {
      const raw = localStorage.getItem(name);
      if (!raw) return null;
      try {
        const value = decrypt(raw);
        // Corrupted cipher can decrypt to garbage instead of throwing; treat it as missing.
        JSON.parse(value);
        return value;
      } catch {
        localStorage.removeItem(name);
        return null;
      }
    },
    setItem: (name: string, value: string) => {
      localStorage.setItem(name, encrypt(value));
    },
    removeItem: (name: string) => {
      localStorage.removeItem(name);
    },
  }));
}
