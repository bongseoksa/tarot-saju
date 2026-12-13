import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import HistoryPage from "@/pages/HistoryPage";
import { useHistoryStore } from "@/stores/useHistoryStore";

function renderHistory() {
  return render(
    <MemoryRouter>
      <HistoryPage />
    </MemoryRouter>,
  );
}

describe("HistoryPage", () => {
  beforeEach(() => {
    localStorage.clear();
    useHistoryStore.setState({ results: [] });
  });

  it("shows the empty state when there are no readings", () => {
    renderHistory();
    expect(screen.getByText("여기는 아직 비어있어요.")).toBeInTheDocument();
  });

  it("hides the empty state when readings exist", () => {
    useHistoryStore.getState().addResult({
      id: "history-one",
      request: { themeId: "daily-today", cards: [{ cardId: 0, positionIndex: 0, isReversed: false }] },
      interpretation: "### 종합 조언\n조언",
      summary: "요약",
      createdAt: new Date().toISOString(),
    });
    renderHistory();
    expect(screen.queryByText("여기는 아직 비어있어요.")).not.toBeInTheDocument();
  });
});
