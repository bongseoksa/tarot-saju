import { describe, it, expect, vi, beforeEach } from "vitest";

// shareService creates a Supabase client at import time and needs these values.
vi.hoisted(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test-anon-key");
});

import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import ResultPage from "@/pages/ResultPage";
import { useReadingStore } from "@/stores/useReadingStore";
import { DISCLOSURE } from "@/lib/disclosure";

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

// Each test uses its own resultId: a finished reading is kept in the history store.
function renderResult(resultId: string) {
  return render(
    <MemoryRouter initialEntries={[`/result/${resultId}`]}>
      <Routes>
        <Route path="/result/:resultId" element={<ResultPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ResultPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useReadingStore.setState({
      themeId: "daily-today",
      cards: [
        { cardId: 0, positionIndex: 0, isReversed: false },
        { cardId: 1, positionIndex: 1, isReversed: true },
        { cardId: 2, positionIndex: 2, isReversed: false },
      ],
    });
  });

  // Regression: hooks after the loading/error early returns crashed the page
  // ("Rendered fewer hooks than expected") once loading finished.
  it("renders the result after loading finishes", async () => {
    const done = JSON.stringify({
      interpretation: "### 종합 조언\n천천히 가도 괜찮은 하루예요.",
      summary: "오늘은 천천히 가도 괜찮아요",
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      sseResponse([
        'data: {"type":"chunk","data":"### 종합 조언\\n"}',
        `data: ${JSON.stringify({ type: "done", data: done })}`,
      ]),
    );

    renderResult("result-success");

    expect(await screen.findByText("오늘은 천천히 가도 괜찮아요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "공유하기" })).toBeInTheDocument();
  });

  // D-v1: a failed LLM call falls back to static text, so the result always shows.
  it("shows the static fallback instead of an error screen when the server fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("fail", { status: 500 }));

    renderResult("result-error");

    expect(await screen.findByText(/의 흐름이에요/)).toBeInTheDocument();
    expect(screen.queryByText("홈으로 돌아가기")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "공유하기" })).toBeInTheDocument();
  });
  it("shows the entertainment and AI disclosure on the result", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("fail", { status: 500 }));

    renderResult("result-disclosure");

    expect(await screen.findByText(DISCLOSURE)).toBeInTheDocument();
  });

  // Loop 10: decision themes show the card-decided verdict above the advice.
  it("shows the card-decided verdict for decision themes, also in the static fallback", async () => {
    useReadingStore.setState({
      themeId: "career-change",
      cards: [
        { cardId: 17, positionIndex: 0, isReversed: true },
        { cardId: 7, positionIndex: 1, isReversed: true },
        { cardId: 13, positionIndex: 2, isReversed: false },
      ],
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("fail", { status: 500 }));

    renderResult("result-verdict");

    expect(await screen.findByTestId("verdict-badge")).toHaveAttribute("data-verdict", "stop");
    expect(await screen.findByText(/^멈추세요\. /)).toBeInTheDocument();
  });

  it("shows no verdict for daily fortune", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("fail", { status: 500 }));
    renderResult("result-no-verdict");
    await screen.findByText(/의 흐름이에요/);
    expect(screen.queryByTestId("verdict-badge")).not.toBeInTheDocument();
  });
});

