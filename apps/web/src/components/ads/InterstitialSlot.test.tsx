import { describe, it, expect, vi, beforeEach } from "vitest";

// Toggle the ad-content flag per test (the real value is false until an ad SDK exists).
const ad = vi.hoisted(() => ({ ready: true }));
vi.mock("@/lib/adPolicy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adPolicy")>()),
  get HAS_AD_CONTENT() {
    return ad.ready;
  },
}));

import { render, screen, fireEvent } from "@testing-library/react";
import InterstitialSlot from "@/components/ads/InterstitialSlot";

describe("InterstitialSlot", () => {
  beforeEach(() => {
    ad.ready = true;
  });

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

  // QA 27 #16, docs/renewal/2026-12-14/12 section 4: no empty overlay without a real ad.
  it("renders nothing while there is no ad content", () => {
    ad.ready = false;
    const { container } = render(<InterstitialSlot onClose={vi.fn()} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });
});
