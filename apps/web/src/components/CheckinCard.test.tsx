import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CheckinCard } from "@/components/CheckinCard";

const events = () => (window.dataLayer ?? []).filter((e) => e.event === "checkin_saved");

describe("CheckinCard", () => {
  beforeEach(() => {
    window.dataLayer = [];
  });

  it("saves the chosen status and note, then shows a confirmation", () => {
    const onSave = vi.fn();
    render(<CheckinCard onSave={onSave} />);
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "됐어요" }));
    fireEvent.change(screen.getByPlaceholderText("어땠는지 한 줄로 남겨 주세요"), { target: { value: "먼저 연락했어요" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ status: "done", note: "먼저 연락했어요", updatedAt: expect.any(String) }));
    expect(events()).toHaveLength(1);
    expect(events()[0]).toMatchObject({ status: "done", has_note: true });
    expect(screen.getByText("기록했어요")).toBeInTheDocument();
  });

  it("shows an existing check-in instead of the form", () => {
    render(<CheckinCard initial={{ status: "failed", note: "용기가 안 났어요", updatedAt: "2026-12-15T00:00:00Z" }} onSave={vi.fn()} />);
    expect(screen.getByText("안 됐어요")).toBeInTheDocument();
    expect(screen.getByText("용기가 안 났어요")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "저장" })).toBeNull();
  });
});

describe("CheckinCard follow-up", () => {
  it("offers '이어서 보기' after saving and passes the snapshot", () => {
    const onContinue = vi.fn();
    render(<CheckinCard action="친구에게 연락하기" onSave={vi.fn()} onContinue={onContinue} />);
    expect(screen.queryByRole("button", { name: "이어서 보기" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "안 됐어요" }));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    fireEvent.click(screen.getByRole("button", { name: "이어서 보기" }));
    expect(onContinue).toHaveBeenCalledWith({ action: "친구에게 연락하기", status: "failed", note: "" });
  });
});

describe("CheckinCard blocker reason", () => {
  it("asks what blocked a failed action and saves the reason", () => {
    const onSave = vi.fn();
    render(<CheckinCard onSave={onSave} />);
    expect(screen.queryByText("무엇이 막았나요?")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "안 됐어요" }));
    expect(screen.getByText("무엇이 막았나요?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "두려움" }));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ status: "failed", reason: "fear" }));
  });
});
