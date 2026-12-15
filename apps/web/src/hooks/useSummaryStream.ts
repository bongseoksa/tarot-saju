import { useEffect, useRef, useState } from "react";
import type { DrawnCard, PreviousCheckin } from "@tarot-saju/shared";
import { requestInterpretation } from "@/utils/sseClient";
import { track } from "@/lib/analytics";

/**
 * Streams only the overall advice (D-v1 summary mode) and falls back to static text.
 * Spec: docs/specs/08-business-model.md section 8.
 */

export type SummaryStatus = "idle" | "connecting" | "streaming" | "completed" | "fallback";

export interface SummaryState {
  status: SummaryStatus;
  advice: string;
  summary: string;
  source: "llm" | "fallback" | null;
  action: string | null;
  // Two sizes to choose from, when the model wrote both.
  actions?: { easy: string | null; more: string | null } | null;
  // Ready-to-send messages (love themes).
  drafts?: { light: string | null; normal: string | null; honest: string | null } | null;
}

export interface UseSummaryStreamParams {
  themeId: string;
  cards: DrawnCard[];
  enabled: boolean;
  fallback: { advice: string; summary: string };
  timeoutMs?: number;
  apiUrl?: string;
  // Last check-in snapshot; read once per request so it never triggers a re-request.
  previous?: PreviousCheckin;
  concern?: string;
  lastMessage?: string;
  // Loop 11: day master and today's ten god only (never the birth date).
  saju?: { dayMaster: string; todayTenGod: string };
  context?: { situation?: string; want?: string; detail?: string };
}

const DEFAULT_TIMEOUT_MS = 15_000;
const IDLE: SummaryState = { status: "idle", advice: "", summary: "", source: null, action: null };

// Keep only the text under "### 종합 조언", stopping at the next heading.
export function extractAdvice(text: string): string {
  const heading = /###\s*종합 조언[^\n]*\n?/;
  const at = text.search(heading);
  const body = at >= 0 ? text.slice(at).replace(heading, "") : text;
  return body.split(/\n?###\s/)[0].trim();
}

export function useSummaryStream(params: UseSummaryStreamParams): SummaryState {
  const { themeId, cards, enabled, timeoutMs = DEFAULT_TIMEOUT_MS, apiUrl, previous, concern, lastMessage, saju, context } = params;
  const [state, setState] = useState<SummaryState>(IDLE);

  // Callers may pass new objects every render: keep the latest values in refs and
  // restart the request only when the reading itself changes.
  const fallbackRef = useRef(params.fallback);
  fallbackRef.current = params.fallback;
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const cardsKey = JSON.stringify(cards);
  const previousRef = useRef(previous);
  previousRef.current = previous;
  const concernRef = useRef(concern);
  concernRef.current = concern;
  const lastMessageRef = useRef(lastMessage);
  lastMessageRef.current = lastMessage;
  const sajuRef = useRef(saju);
  sajuRef.current = saju;
  const contextRef = useRef(context);
  contextRef.current = context;

  useEffect(() => {
    if (!enabled) {
      setState(IDLE);
      return;
    }

    let finished = false;
    let buffer = "";
    const startedAt = Date.now();
    setState({ status: "connecting", advice: "", summary: "", source: null, action: null });

    const finish = (next: SummaryState) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      setState(next);
      track("summary_ready", {
        source: next.source ?? "fallback",
        latency_ms: Math.round(Date.now() - startedAt),
      });
    };

    const abort = new AbortController();
    const fallBack = () => {
      finish({ status: "fallback", ...fallbackRef.current, source: "fallback", action: null });
      abort.abort();
    };

    // Fall back when nothing arrives for this long, before the first chunk or between chunks.
    let timer = setTimeout(fallBack, timeoutMs);

    const requestParams = {
      themeId,
      cards: cardsRef.current,
      mode: "summary" as const,
      ...(previousRef.current ? { previous: previousRef.current } : {}),
      ...(concernRef.current ? { concern: concernRef.current } : {}),
      ...(lastMessageRef.current ? { lastMessage: lastMessageRef.current } : {}),
      ...(sajuRef.current ? { saju: sajuRef.current } : {}),
      ...(contextRef.current && (contextRef.current.situation || contextRef.current.want) ? { context: contextRef.current } : {}),
    };

    requestInterpretation(
      requestParams,
      {
        onChunk: (text) => {
          if (finished) return;
          clearTimeout(timer);
          timer = setTimeout(fallBack, timeoutMs);
          buffer += text;
          setState({ status: "streaming", advice: extractAdvice(buffer), summary: "", source: null, action: null });
        },
        onComplete: (data) => {
          if (finished) return;
          try {
            const parsed = JSON.parse(data) as {
              interpretation?: string;
              summary?: string;
              action?: string;
              actions?: { easy: string | null; more: string | null } | null;
              drafts?: { light: string | null; normal: string | null; honest: string | null } | null;
            };
            const advice = extractAdvice(parsed.interpretation ?? "");
            if (!advice) throw new Error("Empty advice");
            finish({ 
              status: "completed", 
              advice, 
              summary: parsed.summary ?? "", 
              source: "llm", 
              action: parsed.action ?? null,
              ...(parsed.actions ? { actions: parsed.actions } : {}),
              ...(parsed.drafts ? { drafts: parsed.drafts } : {}),
            });
          } catch {
            fallBack();
          }
        },
        onError: () => fallBack(),
      },
      apiUrl ?? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/interpret`,
      abort.signal,
    );

    return () => {
      // Ignore any callback that arrives after unmount or a new reading.
      finished = true;
      clearTimeout(timer);
      abort.abort();
    };
  }, [enabled, themeId, cardsKey, timeoutMs, apiUrl]);

  return state;
}
