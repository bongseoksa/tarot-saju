import { describe, it, expect, vi, beforeEach } from "vitest";

// shareService creates a Supabase client at import time and needs these values.
vi.hoisted(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key");
});

// These tests cover the wiring once a real ad exists; the last block covers today (no ad).
const ad = vi.hoisted(() => ({ ready: true }));
vi.mock("@/lib/adPolicy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/adPolicy")>()),
  get HAS_AD_CONTENT() {
    return ad.ready;
  },
}));

import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import ResultPage from "@/pages/ResultPage";
import { useReadingStore } from "@/stores/useReadingStore";

type Pushed = Record<string, unknown>;
const events = (name: string) => (window.dataLayer ?? []).filter((e: Pushed) => e.event === name);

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

function mockReading() {
  const done = JSON.stringify({
    interpretation: "### 종합 조언\n천천히 가도 괜찮은 하루예요.",
    summary: "오늘은 천천히 가도 괜찮아요",
  });
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
    sseResponse([
      'data: {"type":"chunk","data":"### 종합 조언\\n"}',
      'data: {"type":"chunk","data":"천천히"}',
      `data: ${JSON.stringify({ type: "done", data: done })}`,
    ]),
  );
}

// Each test uses its own resultId: a finished reading is kept in the history store.
function StateProbe() {
  const location = useLocation();
  return <pre data-testid="state">{JSON.stringify(location.state ?? null)}</pre>;
}

function renderResult(resultId: string, state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: `/result/${resultId}`, state }]}>
      <Routes>
        <Route
          path="/result/:resultId"
          element={
            <>
              <ResultPage />
              <StateProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ResultPage ad wiring", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    window.dataLayer = [];
    ad.ready = true;
    useReadingStore.setState({
      themeId: "daily-today",
      cards: [
        { cardId: 0, positionIndex: 0, isReversed: false },
        { cardId: 1, positionIndex: 1, isReversed: true },
        { cardId: 2, positionIndex: 2, isReversed: false },
      ],
    });
  });

  it("shows the interstitial over the result and closes it", async () => {
    mockReading();
    renderResult("ads-interstitial", { interstitial: true });

    // The ad does not block the reading: the result arrives while the ad is still open.
    expect(await screen.findByText("오늘은 천천히 가도 괜찮아요")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "광고" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog", { name: "광고" })).not.toBeInTheDocument();
  });

  it("shows no interstitial without navigation state", async () => {
    mockReading();
    renderResult("ads-no-state");

    expect(await screen.findByText("오늘은 천천히 가도 괜찮아요")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "광고" })).not.toBeInTheDocument();
  });

  it("renders one banner and records result_view once", async () => {
    mockReading();
    renderResult("ads-banner");

    expect(await screen.findByText("오늘은 천천히 가도 괜찮아요")).toBeInTheDocument();
    expect(screen.getAllByRole("complementary", { name: "광고" })).toHaveLength(1);
    expect(screen.queryByText("Ad Space")).not.toBeInTheDocument();
    expect(events("result_view")).toHaveLength(1);
    expect(events("result_view")[0]).toMatchObject({ theme_id: "daily-today", from_store: false });
  });

  // Reload or back/forward must not show the ad again: the state is consumed once.
  it("clears the interstitial flag from history state after showing it", async () => {
    mockReading();
    renderResult("ads-consume", { interstitial: true });

    expect(await screen.findByText("오늘은 천천히 가도 괜찮아요")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "광고" })).toBeInTheDocument();
    expect(screen.getByTestId("state").textContent).toBe("null");
  });

  it("moves focus to the close button when the ad opens", async () => {
    mockReading();
    renderResult("ads-focus", { interstitial: true });

    expect(await screen.findByText("오늘은 천천히 가도 괜찮아요")).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "닫기" }));
  });

  // QA 27 #16: without ad content the interstitial flag must not open an empty popup.
  it("shows no interstitial or banner box while there is no ad content", async () => {
    ad.ready = false;
    mockReading();
    renderResult("ads-no-content", { interstitial: true });

    expect(await screen.findByText("오늘은 천천히 가도 괜찮아요")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "광고" })).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "광고" })).not.toBeInTheDocument();
    // The one-time flag is still consumed.
    expect(screen.getByTestId("state").textContent).toBe("null");
  });
});
