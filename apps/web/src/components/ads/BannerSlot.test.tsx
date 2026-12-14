import { describe, it, expect, vi, beforeEach } from "vitest";

const ad = vi.hoisted(() => ({ ready: true }));
vi.mock("@/lib/adPolicy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adPolicy")>()),
  get HAS_AD_CONTENT() {
    return ad.ready;
  },
}));

import { render, screen } from "@testing-library/react";
import BannerSlot from "@/components/ads/BannerSlot";

describe("BannerSlot", () => {
  beforeEach(() => {
    ad.ready = true;
  });

  it("renders with aria-label='광고'", () => {
    render(<BannerSlot />);
    expect(screen.getByRole("complementary", { name: "광고" })).toBeInTheDocument();
  });

  it("renders nothing while there is no ad content", () => {
    ad.ready = false;
    const { container } = render(<BannerSlot />);
    expect(container).toBeEmptyDOMElement();
  });
});
