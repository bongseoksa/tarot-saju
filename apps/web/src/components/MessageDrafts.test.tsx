import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MessageDrafts } from "@/components/MessageDrafts";

const drafts = { light: "요즘 잘 지내?", normal: "이번 주에 커피 어때?", honest: "연락하고 싶었어" };
const sent = () => (window.dataLayer ?? []).filter((e) => e.event === "draft_sent");

describe("MessageDrafts", () => {
  beforeEach(() => {
    window.dataLayer = [];
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
  });

  it("copies a draft and records which one was sent", () => {
    const onSent = vi.fn();
    render(<MessageDrafts drafts={drafts} onSent={onSent} />);
    expect(screen.getByText("보낼 메시지")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "복사" })[1]);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("이번 주에 커피 어때?");
    fireEvent.click(screen.getByRole("button", { name: "보냈어요" }));
    expect(onSent).toHaveBeenCalledWith("normal");
    expect(sent()[0]).toMatchObject({ tone: "normal" });
    expect(screen.getByText("보냈다고 기록했어요")).toBeInTheDocument();
  });

  it("disables '보냈어요' until a draft is copied", () => {
    render(<MessageDrafts drafts={drafts} onSent={vi.fn()} />);
    expect(screen.getByRole("button", { name: "보냈어요" })).toBeDisabled();
  });
});

describe("MessageDrafts tone chips", () => {
  it("asks for drafts in another tone", () => {
    const onTone = vi.fn();
    render(<MessageDrafts drafts={drafts} onSent={vi.fn()} tone="casual" onTone={onTone} />);
    expect(screen.getByRole("button", { name: "반말" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "존댓말" }));
    expect(onTone).toHaveBeenCalledWith("polite");
  });
  it("shows a loading line while new drafts arrive", () => {
    render(<MessageDrafts drafts={drafts} onSent={vi.fn()} tone="polite" onTone={vi.fn()} loading />);
    expect(screen.getByText("말투를 바꾸는 중이에요")).toBeInTheDocument();
  });
});
