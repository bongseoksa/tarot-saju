import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ActionChoice } from "@/components/ActionChoice";

describe("ActionChoice", () => {
  it("shows both sizes, defaults to easy, and reports a pick", () => {
    const onPick = vi.fn();
    render(<ActionChoice actions={{ easy: "문장 3개 적어 두기", more: "메시지 보내기" }} onPick={onPick} />);
    expect(screen.getByRole("button", { name: /문장 3개 적어 두기/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /메시지 보내기/ }));
    expect(onPick).toHaveBeenCalledWith("메시지 보내기");
    expect(screen.getByRole("button", { name: /메시지 보내기/ })).toHaveAttribute("aria-pressed", "true");
  });
  it("shows the previous result line when given", () => {
    render(<ActionChoice actions={{ easy: "a", more: "b" }} previous={{ action: "메시지 보내기", status: "failed", note: "" }} onPick={vi.fn()} />);
    expect(screen.getByText("지난번: 메시지 보내기 → 안 됐어요")).toBeInTheDocument();
  });
});
