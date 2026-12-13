import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import InterstitialSlot from "@/components/ads/InterstitialSlot";

describe("InterstitialSlot", () => {
  it("renders with role='dialog' and '광고' text", () => {
    const onClose = vi.fn();
    render(<InterstitialSlot onClose={onClose} />);
    
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("광고")).toBeInTheDocument();
  });

  it("calls onClose when '닫기' button is clicked", () => {
    const onClose = vi.fn();
    render(<InterstitialSlot onClose={onClose} />);
    
    const button = screen.getByRole("button", { name: "닫기" });
    fireEvent.click(button);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
