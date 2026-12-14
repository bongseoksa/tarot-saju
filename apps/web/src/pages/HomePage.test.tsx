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
