import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VerdictBadge } from "@/components/VerdictBadge";

describe("VerdictBadge", () => {
  it("shows the card-decided verdict label", () => {
    render(<VerdictBadge verdict="stop" />);
    expect(screen.getByText("멈추세요")).toBeInTheDocument();
    expect(screen.getByText("카드의 결론")).toBeInTheDocument();
  });
  it("marks the verdict for styling", () => {
    render(<VerdictBadge verdict="go" />);
    expect(screen.getByTestId("verdict-badge")).toHaveAttribute("data-verdict", "go");
  });
  it("shows the wait label", () => {
    render(<VerdictBadge verdict="wait" />);
    expect(screen.getByText("지금은 기다리세요")).toBeInTheDocument();
  });

  it("shows the driver cards right away (loop 12)", () => {
    render(<VerdictBadge verdict="stop" reasons={["죽음(정방향)", "별(역방향)"]} />);
    expect(screen.getByText("근거: 죽음(정방향), 별(역방향)")).toBeInTheDocument();
  });
});
