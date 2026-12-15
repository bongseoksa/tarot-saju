import { useRef, useState } from "react";
import type { DrawnCard, DraftTone } from "@tarot-saju/shared";
import { requestInterpretation } from "@/utils/sseClient";

type Drafts = { light: string | null; normal: string | null; honest: string | null };

interface Params {
  themeId: string | null;
  cards: DrawnCard[];
  initial: Drafts | null | undefined;
  concern?: string;
  lastMessage?: string;
  apiUrl?: string;
}

/** Re-asks only the message drafts in another tone; the advice above is left as it is. */
export function useDraftTone({ themeId, cards, initial, concern, lastMessage, apiUrl }: Params) {
  const [tone, setTone] = useState<DraftTone>("casual");
  const [override, setOverride] = useState<Drafts | null>(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const changeTone = (next: DraftTone) => {
    if (!themeId || cards.length === 0 || next === tone) return;
    abortRef.current?.abort();
    const abort = new AbortController();
    abortRef.current = abort;
    setLoading(true);
    void requestInterpretation(
      {
        themeId,
        cards,
        mode: "drafts",
        tone: next,
        ...(concern ? { concern } : {}),
        ...(lastMessage ? { lastMessage } : {}),
      },
      {
        onChunk: () => {},
        onComplete: (data) => {
          try {
            const parsed = JSON.parse(data) as { drafts?: Drafts | null };
            if (parsed.drafts && (parsed.drafts.light || parsed.drafts.normal || parsed.drafts.honest)) {
              setOverride(parsed.drafts);
              setTone(next);
            }
          } catch {
            // Keep the drafts the user already has.
          }
          setLoading(false);
        },
        onError: () => setLoading(false),
      },
      apiUrl ?? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/interpret`,
      abort.signal,
    );
  };

  return { tone, drafts: override ?? initial ?? null, loading, changeTone };
}
