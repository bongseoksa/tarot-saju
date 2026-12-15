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
