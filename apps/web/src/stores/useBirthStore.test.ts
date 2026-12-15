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
