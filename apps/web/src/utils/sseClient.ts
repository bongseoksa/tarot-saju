import type { SSEEvent, InterpretRequest } from "@tarot-saju/shared";

interface SSECallbacks {
  onChunk: (text: string) => void;
  onComplete: (data: string) => void;
  onError: (error: Error) => void;
}

const INITIAL_TIMEOUT = 90_000;
const RETRY_TIMEOUT = 60_000;

export async function requestInterpretation(
  request: InterpretRequest,
  callbacks: SSECallbacks,
  apiUrl: string,
  signal?: AbortSignal,
): Promise<void> {
  try {
    await fetchSSE(apiUrl, request, callbacks, INITIAL_TIMEOUT, signal);
  } catch (err) {
    // The caller gave up on this request (unmount or new reading): stop quietly, no retry.
    if (signal?.aborted) return;
    if (err instanceof DOMException && err.name === "AbortError") {
      try {
        await fetchSSE(apiUrl, request, callbacks, RETRY_TIMEOUT, signal);
      } catch (retryErr) {
        if (signal?.aborted) return;
        callbacks.onError(
          retryErr instanceof Error ? retryErr : new Error("Retry failed"),
        );
      }
    } else {
      callbacks.onError(err instanceof Error ? err : new Error("Unknown error"));
    }
  }
}

async function fetchSSE(
  url: string,
  body: InterpretRequest,
  callbacks: SSECallbacks,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<void> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", () => controller.abort(), { once: true });

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const reader = res.body?.getReader();
    if (!reader) throw new Error("No response body");

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const json = line.slice(6);
        try {
          const event: SSEEvent = JSON.parse(json);
          switch (event.type) {
            case "chunk":
              callbacks.onChunk(event.data);
              break;
            case "done":
              callbacks.onComplete(event.data);
              return;
            case "error":
              callbacks.onError(new Error(event.data));
              return;
          }
        } catch {
          // skip malformed JSON lines
        }
      }
    }
    // The connection closed early: without this the screen would wait forever.
    throw new Error("Stream ended before done");
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}
