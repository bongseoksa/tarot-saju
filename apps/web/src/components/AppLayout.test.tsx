import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, Link } from "react-router";
import AppLayout from "@/components/AppLayout";

describe("AppLayout", () => {
  // QA 27 #5, #15: a new screen opened at the previous screen's scroll position.
  it("scrolls to the top when the route changes", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Link to="/next">next</Link>} />
            <Route path="next" element={<p>next page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    scrollTo.mockClear();
    fireEvent.click(screen.getByText("next"));

    expect(screen.getByText("next page")).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
