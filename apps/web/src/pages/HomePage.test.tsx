import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import HomePage from "@/pages/HomePage";

describe("HomePage", () => {
  // QA 27 #3: a grey "광고 영역" box showed with no ad in it.
  it("shows no empty ad placeholder while there is no ad content", () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    expect(screen.queryByText("광고 영역")).not.toBeInTheDocument();
  });

  it("describes 오늘의 타로 as a three-card reading", () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/카드 한 장/)).not.toBeInTheDocument();
  });
});

describe("HomePage pending check-in", () => {
  it("shows the newest action without a check-in and links to that reading", async () => {
    const { useHistoryStore } = await import("@/stores/useHistoryStore");
    useHistoryStore.getState().clear();
    useHistoryStore.getState().addResult({
      id: "r1",
      request: { themeId: "daily-today", cards: [] },
      interpretation: "",
      summary: "",
      action: "오늘 저녁 친구에게 먼저 연락하기",
      createdAt: "2026-12-14T00:00:00Z",
    });
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    expect(screen.getByText("지난번 정한 행동, 해 보셨나요?")).toBeInTheDocument();
    expect(screen.getByText("오늘 저녁 친구에게 먼저 연락하기")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /해 보셨나요/ })).toHaveAttribute("href", "/result/r1");
    useHistoryStore.getState().clear();
  });

  it("shows the saju card on the home page (loop 11)", () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    expect(screen.getByText("내 사주로 오늘 보기")).toBeInTheDocument();
  });
});

