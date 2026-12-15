import { describe, it, expect, beforeEach } from "vitest";
import { useReadingStore } from "@/stores/useReadingStore";

describe("useReadingStore", () => {
  beforeEach(() => {
    useReadingStore.getState().reset();
  });

  it("sets theme and clears cards", () => {
    useReadingStore.getState().setTheme("daily-today");
    expect(useReadingStore.getState().themeId).toBe("daily-today");
    expect(useReadingStore.getState().cards).toHaveLength(0);
  });

  it("adds cards up to 3", () => {
    const { addCard } = useReadingStore.getState();
    addCard({ cardId: 0, positionIndex: 0, isReversed: false });
    addCard({ cardId: 1, positionIndex: 1, isReversed: true });
    addCard({ cardId: 2, positionIndex: 2, isReversed: false });
    expect(useReadingStore.getState().cards).toHaveLength(3);
  });

  it("does not add more than 3 cards", () => {
    const { addCard } = useReadingStore.getState();
    addCard({ cardId: 0, positionIndex: 0, isReversed: false });
    addCard({ cardId: 1, positionIndex: 1, isReversed: false });
    addCard({ cardId: 2, positionIndex: 2, isReversed: false });
    addCard({ cardId: 3, positionIndex: 3, isReversed: false });
    expect(useReadingStore.getState().cards).toHaveLength(3);
  });

  it("removes last card", () => {
    const { addCard, removeLastCard } = useReadingStore.getState();
    addCard({ cardId: 0, positionIndex: 0, isReversed: false });
    addCard({ cardId: 1, positionIndex: 1, isReversed: false });
    removeLastCard();
    expect(useReadingStore.getState().cards).toHaveLength(1);
    expect(useReadingStore.getState().cards[0].cardId).toBe(0);
  });

  it("resets all state", () => {
    const state = useReadingStore.getState();
    state.setTheme("love-feeling");
    state.addCard({ cardId: 5, positionIndex: 0, isReversed: false });
    state.reset();
    expect(useReadingStore.getState().themeId).toBeNull();
    expect(useReadingStore.getState().cards).toHaveLength(0);
  });
});

describe("previous check-in snapshot", () => {
  it("keeps previous across setTheme and clears it on reset", () => {
    const previous = { action: "친구에게 연락하기", status: "skipped" as const, note: "" };
    useReadingStore.getState().setPrevious(previous);
    useReadingStore.getState().setTheme("daily-today");
    expect(useReadingStore.getState().previous).toEqual(previous);
    useReadingStore.getState().reset();
    expect(useReadingStore.getState().previous).toBeNull();
  });
});

describe("clearDraw", () => {
  it("clears the draw but keeps the previous snapshot", () => {
    const previous = { action: "친구에게 연락하기", status: "done" as const, note: "" };
    useReadingStore.getState().setPrevious(previous);
    useReadingStore.getState().setTheme("daily-today");
    useReadingStore.getState().clearDraw();
    expect(useReadingStore.getState().themeId).toBeNull();
    expect(useReadingStore.getState().previous).toEqual(previous);
    useReadingStore.getState().reset();
  });
});

describe("concern", () => {
  it("keeps the concern for the reading and clears it on reset", () => {
    useReadingStore.getState().setTheme("daily-today");
    useReadingStore.getState().setConcern("야근이 많아 지침");
    expect(useReadingStore.getState().concern).toBe("야근이 많아 지침");
    useReadingStore.getState().reset();
    expect(useReadingStore.getState().concern).toBe("");
  });
});

describe("last message", () => {
  it("is kept until the theme changes", () => {
    useReadingStore.getState().setTheme("love-heart");
    useReadingStore.getState().setLastMessage("요즘 바빠");
    useReadingStore.getState().clearDraw();
    expect(useReadingStore.getState().lastMessage).toBe("요즘 바빠");
    useReadingStore.getState().setTheme("love-new");
    expect(useReadingStore.getState().lastMessage).toBe("");
  });
});

describe("context chips (loop 15)", () => {
  it("is kept until the theme changes and cleared by reset", () => {
    useReadingStore.getState().setTheme("career-change");
    useReadingStore.getState().setContext({ situation: "제안을 받았어요" });
    useReadingStore.getState().clearDraw();
    expect(useReadingStore.getState().context).toEqual({ situation: "제안을 받았어요" });
    useReadingStore.getState().setTheme("career-outlook");
    expect(useReadingStore.getState().context).toEqual({});
  });
});

