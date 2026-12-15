import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { DrawnCard } from "@tarot-saju/shared";
import { useSummaryStream } from "@/hooks/useSummaryStream";
import type { UseSummaryStreamParams } from "@/hooks/useSummaryStream";
import { requestInterpretation } from "@/utils/sseClient";

vi.mock("@/utils/sseClient", () => ({ requestInterpretation: vi.fn() }));

type Callbacks = Parameters<typeof requestInterpretation>[1];
const mocked = vi.mocked(requestInterpretation);
let callbacks: Callbacks;

const cards: DrawnCard[] = [{ cardId: 0, positionIndex: 0, isReversed: false }];
const fallback = { advice: "정적 조언", summary: "정적 요약" };
const summaryEvents = () => (window.dataLayer ?? []).filter((e) => e.event === "summary_ready");

// Inline params on purpose: a new cards array and fallback object on every render.
function render(overrides: Partial<UseSummaryStreamParams> = {}) {
  return renderHook(() =>
    useSummaryStream({ themeId: "daily-today", cards: [...cards], enabled: true, fallback: { ...fallback }, ...overrides }),
  );
}

describe("useSummaryStream", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    window.dataLayer = [];
    mocked.mockImplementation(async (_req, cb) => {
      callbacks = cb;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stays idle and sends nothing when disabled", () => {
    const { result } = render({ enabled: false });
    expect(result.current).toEqual({ status: "idle", advice: "", summary: "", source: null, action: null });
    expect(mocked).not.toHaveBeenCalled();
  });

  it("requests the summary mode once, even when params are new objects each render", () => {
    const { result, rerender } = render();
    rerender();
    rerender();
    expect(mocked).toHaveBeenCalledTimes(1);
    expect(mocked.mock.calls[0][0]).toEqual({ themeId: "daily-today", cards, mode: "summary" });
    expect(result.current.status).toBe("connecting");
  });

  it("streams the advice without headings and completes from the done event", () => {
    const { result } = render();
    act(() => callbacks.onChunk("### 종합 조언\n지금은 "));
    expect(result.current).toMatchObject({ status: "streaming", advice: "지금은" });
    act(() => callbacks.onChunk("쉬어 가도 괜찮아요.\n### 한줄 요약\n쉼표"));
    expect(result.current.advice).toBe("지금은 쉬어 가도 괜찮아요.");

    act(() =>
      callbacks.onComplete(
        JSON.stringify({ interpretation: "### 종합 조언\n지금은 쉬어 가도 괜찮아요.", summary: "쉼표가 필요해요" }),
      ),
    );
    expect(result.current).toEqual({
      status: "completed",
      advice: "지금은 쉬어 가도 괜찮아요.",
      summary: "쉼표가 필요해요",
      source: "llm",
      action: null,
    });
    expect(summaryEvents()).toHaveLength(1);
    expect(summaryEvents()[0]).toMatchObject({ source: "llm", latency_ms: expect.any(Number) });
  });

  it("falls back when no chunk arrives in time and ignores the late answer", () => {
    const { result } = render({ timeoutMs: 15000 });
    act(() => vi.advanceTimersByTime(15000));
    expect(result.current).toEqual({ status: "fallback", advice: "정적 조언", summary: "정적 요약", source: "fallback", action: null });

    act(() => callbacks.onChunk("### 종합 조언\n늦은 답"));
    act(() => callbacks.onComplete(JSON.stringify({ interpretation: "### 종합 조언\n늦은 답", summary: "늦음" })));
    expect(result.current.source).toBe("fallback");
    expect(summaryEvents()).toHaveLength(1);
    expect(summaryEvents()[0]).toMatchObject({ source: "fallback", latency_ms: 15000 });
  });

  it("keeps waiting while chunks arrive, then falls back when they stop", () => {
    const { result } = render({ timeoutMs: 15000 });
    const signal = () => mocked.mock.calls[0][3] as AbortSignal;
    act(() => vi.advanceTimersByTime(10000));
    act(() => callbacks.onChunk("### 종합 조언\n도착"));
    act(() => vi.advanceTimersByTime(10000));
    act(() => callbacks.onChunk("했어요."));
    act(() => vi.advanceTimersByTime(10000));
    expect(result.current.status).toBe("streaming");
    expect(signal().aborted).toBe(false);
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current).toMatchObject({ status: "fallback", advice: "정적 조언" });
    expect(signal().aborted).toBe(true);
  });

  it("falls back on error", () => {
    const { result } = render();
    act(() => callbacks.onError(new Error("HTTP 500")));
    expect(result.current.source).toBe("fallback");
    expect(summaryEvents()).toHaveLength(1);
  });

  it("falls back when the done data is not JSON or has no advice", () => {
    const first = render();
    act(() => callbacks.onComplete("not json"));
    expect(first.result.current.source).toBe("fallback");

    const second = render();
    act(() => callbacks.onComplete(JSON.stringify({ interpretation: "### 종합 조언\n", summary: "요약" })));
    expect(second.result.current.source).toBe("fallback");
  });

  it("ignores callbacks after unmount", () => {
    const { unmount } = render();
    unmount();
    act(() => callbacks.onError(new Error("late")));
    act(() => vi.advanceTimersByTime(20000));
    expect(summaryEvents()).toHaveLength(0);
  });
});

describe("previous check-in", () => {
  it("sends the previous snapshot with the summary request", () => {
    const previous = { action: "친구에게 연락하기", status: "failed" as const, note: "" };
    render({ previous });
    expect(mocked.mock.calls[mocked.mock.calls.length - 1][0]).toEqual({ themeId: "daily-today", cards, mode: "summary", previous });
  });

  it("sends only the day master and today's ten god (loop 11)", () => {
    const saju = { dayMaster: "갑", todayTenGod: "정인" };
    render({ saju });
    expect(mocked.mock.calls[mocked.mock.calls.length - 1][0]).toEqual({ themeId: "daily-today", cards, mode: "summary", saju });
  });
});

describe("abandoned request", () => {
  it("aborts the in-flight request on unmount", () => {
    const { unmount } = render();
    const signal = mocked.mock.calls[mocked.mock.calls.length - 1][3] as AbortSignal | undefined;
    expect(signal).toBeDefined();
    expect(signal!.aborted).toBe(false);
    unmount();
    expect(signal!.aborted).toBe(true);
  });
});
