import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import ReadingPage from "@/pages/ReadingPage";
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

describe("ReadingPage concern input", () => {
  beforeEach(() => useReadingStore.getState().reset());

  it("offers an optional one-line concern with a privacy note", () => {
    renderReading();
    const input = screen.getByPlaceholderText("요즘 걸리는 게 있나요? (선택)");
    expect(input).toHaveAttribute("maxLength", "60");
    expect(screen.getByText(/이름이나 연락처는 적지 마세요/)).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "야근이 많아 지침" } });
    expect(useReadingStore.getState().concern).toBe("야근이 많아 지침");
  });
});

describe("ReadingPage last message (love themes)", () => {
  it("offers the last-message line only on love themes", async () => {
    const { render, screen, fireEvent } = await import("@testing-library/react");
    const { MemoryRouter, Routes, Route } = await import("react-router");
    const { default: Page } = await import("@/pages/ReadingPage");
    const { useReadingStore } = await import("@/stores/useReadingStore");
    render(<MemoryRouter initialEntries={["/reading/love-heart"]}><Routes><Route path="/reading/:themeId" element={<Page />} /></Routes></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText("상대가 마지막으로 보낸 말 (선택)"), { target: { value: "요즘 바빠ㅠ" } });
    expect(useReadingStore.getState().lastMessage).toBe("요즘 바빠ㅠ");
  });
});

describe("ReadingPage context chips (loop 15)", () => {
  it("shows chips on decision themes and stores the pick", async () => {
    const { render, screen, fireEvent } = await import("@testing-library/react");
    const { MemoryRouter, Routes, Route } = await import("react-router");
    const { default: Page } = await import("@/pages/ReadingPage");
    const { useReadingStore } = await import("@/stores/useReadingStore");
    render(<MemoryRouter initialEntries={["/reading/career-change"]}><Routes><Route path="/reading/:themeId" element={<Page />} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "제안을 받았어요" }));
    expect(useReadingStore.getState().context).toEqual({ situation: "제안을 받았어요" });
  });
  it("shows no chips for daily fortune", () => {
    renderReading();
    expect(screen.queryByText("지금 상황")).not.toBeInTheDocument();
  });
});

