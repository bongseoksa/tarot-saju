import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ContextChips } from "@/components/ContextChips";
import { CONTEXT_CHIPS } from "@tarot-saju/shared";

describe("ContextChips", () => {
  const chips = CONTEXT_CHIPS.career;
  it("shows the situation and wanted-outcome chips", () => {
    render(<ContextChips chips={chips} value={{}} onChange={() => {}} />);
    expect(screen.getByText("지금 상황")).toBeInTheDocument();
    expect(screen.getByText("바라는 결과")).toBeInTheDocument();
    for (const t of [...chips.situation, ...chips.want]) expect(screen.getByRole("button", { name: t })).toBeInTheDocument();
  });
  it("picks one chip per group and toggles it off on a second tap", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ContextChips chips={chips} value={{}} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: chips.situation[0] }));
    expect(onChange).toHaveBeenLastCalledWith({ situation: chips.situation[0] });
    rerender(<ContextChips chips={chips} value={{ situation: chips.situation[0] }} onChange={onChange} />);
    expect(screen.getByRole("button", { name: chips.situation[0] })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: chips.want[1] }));
    expect(onChange).toHaveBeenLastCalledWith({ situation: chips.situation[0], want: chips.want[1] });
    fireEvent.click(screen.getByRole("button", { name: chips.situation[0] }));
    expect(onChange).toHaveBeenLastCalledWith({});
  });
});
