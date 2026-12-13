import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import BannerSlot from "@/components/ads/BannerSlot";

describe("BannerSlot", () => {
  it("renders with aria-label='광고'", () => {
    render(<BannerSlot />);
    expect(screen.getByRole("complementary", { name: "광고" })).toBeInTheDocument();
  });
});
