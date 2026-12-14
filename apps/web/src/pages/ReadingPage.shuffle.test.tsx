import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import ReadingPage from "@/pages/ReadingPage";
import { TAROT_CARDS } from "@tarot-saju/shared";
import { useReadingStore } from "@/stores/useReadingStore";

function renderReading() {
  return render(
    <MemoryRouter initialEntries={["/reading/daily-today"]}>
      <Routes>
        <Route path="/reading/:themeId" element={<ReadingPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const cardButtons = () => screen.getAllByRole("button", { name: /번째 카드/ });

// Pick the first face-down card and return which card id the store recorded.
function pickFirst(): number {
  fireEvent.click(cardButtons()[0]);
  return useReadingStore.getState().cards[0].cardId;
}

describe("ReadingPage card draw", () => {
  beforeEach(() => useReadingStore.getState().reset());
  afterEach(() => vi.restoreAllMocks());

  it("does not reveal card names before they are drawn", () => {
    renderReading();
    for (const card of TAROT_CARDS) {
      expect(screen.queryByRole("button", { name: new RegExp(card.nameKo) })).toBeNull();
    }
    expect(cardButtons()).toHaveLength(TAROT_CARDS.length);
  });

  it("shuffles the deck so the same spot does not always give the same card", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 8; i++) {
      renderReading();
      seen.add(pickFirst());
      cleanup();
      useReadingStore.getState().reset();
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("keeps the shuffled order stable while the page is open", () => {
    renderReading();
    const first = pickFirst();
    fireEvent.click(cardButtons()[1]);
    expect(useReadingStore.getState().cards.map((c) => c.cardId)[0]).toBe(first);
    expect(new Set(useReadingStore.getState().cards.map((c) => c.cardId)).size).toBe(2);
  });
});
