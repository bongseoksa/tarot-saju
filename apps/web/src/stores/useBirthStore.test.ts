import { describe, it, expect, beforeEach } from "vitest";
import { useBirthStore } from "@/stores/useBirthStore";

describe("useBirthStore", () => {
  beforeEach(() => useBirthStore.getState().clear());

  it("keeps the birth date on this device and clears it", () => {
    useBirthStore.getState().setBirth({ year: 1995, month: 3, day: 14, hour: null });
    expect(useBirthStore.getState().birth).toEqual({ year: 1995, month: 3, day: 14, hour: null });
    useBirthStore.getState().clear();
    expect(useBirthStore.getState().birth).toBeNull();
  });
});

describe("a birth date saved before the range check", () => {
  it("is dropped on load, because it would crash every page that uses it", async () => {
    localStorage.setItem("tarot-saju-birth", JSON.stringify({ state: { birth: { year: 199, month: 1, day: 1, hour: null } }, version: 0 }));
    await useBirthStore.persist.rehydrate();
    expect(useBirthStore.getState().birth).toBeNull();
    localStorage.setItem("tarot-saju-birth", JSON.stringify({ state: { birth: { year: 1990, month: 1, day: 1, hour: null } }, version: 0 }));
    await useBirthStore.persist.rehydrate();
    expect(useBirthStore.getState().birth?.year).toBe(1990);
  });
});
