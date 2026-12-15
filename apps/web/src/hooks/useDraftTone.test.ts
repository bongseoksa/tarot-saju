import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

import { requestInterpretation as real } from "@/utils/sseClient";
import { useDraftTone } from "@/hooks/useDraftTone";

vi.mock("@/utils/sseClient", () => ({ requestInterpretation: vi.fn() }));
type Callbacks = Parameters<typeof real>[1];
const requestInterpretation = vi.mocked(real);

const cards = [{ cardId: 1, positionIndex: 0, isReversed: false }];
const initial = { light: "a", normal: "b", honest: "c" };

describe("useDraftTone", () => {
  beforeEach(() => requestInterpretation.mockReset());

  it("re-asks only the drafts in the new tone and replaces them", () => {
    requestInterpretation.mockImplementation(async (...args: unknown[]) => {
      const cb = args[1] as Callbacks | undefined;
      if (!cb) return;
      cb.onComplete(JSON.stringify({ interpretation: "", summary: "", drafts: { light: "안녕하세요", normal: "주말 어때요?", honest: "보고 싶었어요" } }));
    });
    const { result } = renderHook(() => useDraftTone({ themeId: "love-heart", cards, initial, lastMessage: "바빠", apiUrl: "x" }));
    expect(result.current.tone).toBe("casual");
    act(() => result.current.changeTone("polite"));
    const req = requestInterpretation.mock.calls.find((c) => c.length > 0)![0];
    expect(req).toMatchObject({ mode: "drafts", tone: "polite", lastMessage: "바빠", themeId: "love-heart" });
    expect(result.current.drafts).toEqual({ light: "안녕하세요", normal: "주말 어때요?", honest: "보고 싶었어요" });
    expect(result.current.tone).toBe("polite");
    expect(result.current.loading).toBe(false);
  });

  it("keeps the old drafts if the request fails", () => {
    requestInterpretation.mockImplementation(async (...args: unknown[]) => (args[1] as Callbacks | undefined)?.onError(new Error("x")));
    const { result } = renderHook(() => useDraftTone({ themeId: "love-heart", cards, initial, apiUrl: "x" }));
    act(() => result.current.changeTone("emoji"));
    expect(result.current.drafts).toEqual(initial);
    expect(result.current.loading).toBe(false);
  });
});
