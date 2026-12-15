import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BirthCard } from "@/components/BirthCard";
import { useBirthStore } from "@/stores/useBirthStore";

describe("BirthCard", () => {
  beforeEach(() => useBirthStore.getState().clear());

  it("asks for the birth date once and says it stays on this device", () => {
    render(<BirthCard />);
    expect(screen.getByText("내 사주로 오늘 보기")).toBeInTheDocument();
    expect(screen.getByLabelText("생년월일")).toBeInTheDocument();
    expect(screen.getByLabelText("태어난 시각")).toBeInTheDocument();
    expect(screen.getByLabelText("시각 모름")).toBeInTheDocument();
    expect(screen.getByText("생년월일은 이 기기에만 저장돼요")).toBeInTheDocument();
  });

  it("saves the birth date and shows the four pillars and today's line", () => {
    render(<BirthCard />);
    fireEvent.change(screen.getByLabelText("생년월일"), { target: { value: "1995-03-14" } });
    fireEvent.change(screen.getByLabelText("태어난 시각"), { target: { value: "09:30" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(useBirthStore.getState().birth).toEqual({ year: 1995, month: 3, day: 14, hour: 9, minute: 30 });
    expect(screen.getByText("갑진")).toBeInTheDocument();
    expect(screen.getByText("기사")).toBeInTheDocument();
    expect(screen.getByText(/^오늘은 /)).toBeInTheDocument();
  });

  it("stores no hour when the time is unknown and shows the hour pillar as 모름", () => {
    render(<BirthCard />);
    fireEvent.change(screen.getByLabelText("생년월일"), { target: { value: "1995-03-14" } });
    fireEvent.click(screen.getByLabelText("시각 모름"));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(useBirthStore.getState().birth).toEqual({ year: 1995, month: 3, day: 14, hour: null });
    expect(screen.getByText("모름")).toBeInTheDocument();
  });

  it("clears the saved birth date", () => {
    useBirthStore.getState().setBirth({ year: 1995, month: 3, day: 14, hour: null });
    render(<BirthCard />);
    fireEvent.click(screen.getByRole("button", { name: "지우기" }));
    expect(useBirthStore.getState().birth).toBeNull();
    expect(screen.getByText("내 사주로 오늘 보기")).toBeInTheDocument();
  });
});
