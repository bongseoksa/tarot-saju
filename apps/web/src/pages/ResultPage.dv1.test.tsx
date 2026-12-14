import { describe, it, expect, vi, beforeEach } from "vitest";

// shareService creates a Supabase client at import time and needs these values.
vi.hoisted(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key");
});

import { act, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { TAROT_CARDS } from "@tarot-saju/shared";
import ResultPage from "@/pages/ResultPage";
import { useReadingStore } from "@/stores/useReadingStore";
import { useHistoryStore } from "@/stores/useHistoryStore";
import { buildStaticPosition, buildStaticSummary } from "@/lib/staticReading";

const card = (id: number) => TAROT_CARDS.find((c) => c.id === id)!;
const drawn = [
  { cardId: 0, positionIndex: 0, isReversed: false },
  { cardId: 1, positionIndex: 1, isReversed: true },
  { cardId: 2, positionIndex: 2, isReversed: false },
];

function sseResponse(lines: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(lines.join("\n") + "\n"));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

function renderResult(resultId: string) {
  return render(
    <MemoryRouter initialEntries={[`/result/${resultId}`]}>
      <Routes>
        <Route path="/result/:resultId" element={<ResultPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const FALLBACK_NOTE = "지금은 기본 해석을 보여 드려요";
const advice = () => screen.getByRole("region", { name: "종합 조언" });

describe("ResultPage D-v1", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    window.dataLayer = [];
    useReadingStore.setState({ themeId: "daily-today", cards: drawn });
  });

  it("shows the static per-position readings at once and asks the server only for the summary", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise<Response>(() => {}));
    renderResult("dv1-instant");

    expect(screen.getByText("과거 해석")).toBeInTheDocument();
    expect(screen.getByText("현재 해석")).toBeInTheDocument();
    expect(screen.getByText("미래 해석")).toBeInTheDocument();
    expect(screen.getByText(buildStaticPosition(card(0), false, "과거", "daily"))).toBeInTheDocument();
    expect(advice()).toHaveAttribute("aria-live", "polite");

    const body = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
    expect(body).toMatchObject({ themeId: "daily-today", mode: "summary" });
  });

  it("fills the advice from the stream and saves the reading in the old four-section format", async () => {
    const done = JSON.stringify({ interpretation: "### 종합 조언\n오늘은 한 걸음씩 가요.", summary: "한 걸음씩" });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      sseResponse([
        'data: {"type":"chunk","data":"### 종합 조언\\n오늘은"}',
        `data: ${JSON.stringify({ type: "done", data: done })}`,
      ]),
    );
    renderResult("dv1-stream");

    expect(await within(advice()).findByText("오늘은 한 걸음씩 가요.")).toBeInTheDocument();
    expect(screen.getByText("한 걸음씩")).toBeInTheDocument();
    expect(screen.queryByText(FALLBACK_NOTE)).not.toBeInTheDocument();

    // Saving happens in an effect after the advice is shown.
    await waitFor(() => expect(useHistoryStore.getState().getResult("dv1-stream")).toBeDefined());
    const saved = useHistoryStore.getState().getResult("dv1-stream");
    expect(saved?.summary).toBe("한 걸음씩");
    expect(saved?.interpretation).toContain(`### 과거 해석\n${buildStaticPosition(card(0), false, "과거", "daily")}`);
    expect(saved?.interpretation).toContain("### 현재 해석\n");
    expect(saved?.interpretation).toContain("### 미래 해석\n");
    expect(saved?.interpretation).toContain("### 종합 조언\n오늘은 한 걸음씩 가요.");
  });

  it("uses the static summary when the server fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("fail", { status: 500 }));
    renderResult("dv1-fallback");

    const expected = buildStaticSummary(drawn.map((d) => ({ card: card(d.cardId), isReversed: d.isReversed })));
    expect(await within(advice()).findByText(expected)).toBeInTheDocument();
    // QA 27: say plainly that this is the basic reading, and record the fallback.
    expect(within(advice()).getByText(FALLBACK_NOTE)).toBeInTheDocument();
    const ready = (window.dataLayer ?? []).filter((e) => e.event === "summary_ready");
    expect(ready).toHaveLength(1);
    expect(ready[0]).toMatchObject({ source: "fallback" });
    await waitFor(() =>
      expect(useHistoryStore.getState().getResult("dv1-fallback")?.interpretation).toContain(`### 종합 조언\n${expected}`),
    );
  });

  it("opens a saved reading from history without calling the server", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    useHistoryStore.getState().addResult({
      id: "dv1-saved",
      request: { themeId: "daily-today", cards: drawn },
      interpretation: "### 과거 해석\n저장된 과거\n### 현재 해석\n저장된 현재\n### 미래 해석\n저장된 미래\n### 종합 조언\n저장된 조언",
      summary: "저장된 요약",
      createdAt: new Date().toISOString(),
    });
    renderResult("dv1-saved");

    expect(screen.getByText("저장된 과거")).toBeInTheDocument();
    expect(within(advice()).getByText("저장된 조언")).toBeInTheDocument();
    expect(screen.getByText("저장된 요약")).toBeInTheDocument();
    expect(screen.queryByText(FALLBACK_NOTE)).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  // Regression (found in Chrome): ReadingPage resets the reading store when it unmounts,
  // right after navigating here. The result must keep its own copy of the reading.
  it("keeps the reading after the reading store is reset", async () => {
    const done = JSON.stringify({ interpretation: "### 종합 조언\n그대로 남아요.", summary: "남아요" });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      sseResponse([`data: ${JSON.stringify({ type: "done", data: done })}`]),
    );
    renderResult("dv1-reset");
    act(() => useReadingStore.getState().reset());

    expect(screen.getByText(buildStaticPosition(card(0), false, "과거", "daily"))).toBeInTheDocument();
    expect(await within(advice()).findByText("그대로 남아요.")).toBeInTheDocument();
    await waitFor(() => expect(useHistoryStore.getState().getResult("dv1-reset")?.summary).toBe("남아요"));
  });
});
