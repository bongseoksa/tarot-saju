/**
 * Turns the Ollama byte stream into the events the app receives.
 * Used by supabase/functions/interpret (Deno) and scripts/local-proxy.mjs (Node).
 * Text leaves the server one checked sentence at a time, so a blocked phrase is never shown.
 */
import { parseResponse, validateResponse } from "./mod.ts";
import type { SSEEvent } from "./mod.ts";
import { crisisKind, forbiddenWordsIn } from "./safety.ts";

type Mode = "full" | "summary" | "drafts";

const isBlocked = (text: string) => forbiddenWordsIn(text).length > 0 || crisisKind(text) === "self";

export async function* readingEvents(
  body: ReadableStream<Uint8Array>,
  mode: Mode,
  previousAction?: string,
): AsyncGenerator<SSEEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = ""; // bytes after the last newline: a network read can end in the middle of a JSON line
  let full = "";
  let sent = 0;

  while (true) {
    const { done, value } = await reader.read();
    pending += done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      let parsed: { response?: string; error?: string };
      try {
        parsed = JSON.parse(line);
      } catch {
        continue; // not an Ollama line
      }
      if (parsed.error) {
        yield { type: "error", data: "AI service error" };
        return;
      }
      full += parsed.response ?? "";
    }

    if (isBlocked(full)) {
      yield { type: "error", data: "blocked_output" };
      return;
    }
    const ready = done ? full.length : Math.max(...[".", "!", "?", "\n"].map((c) => full.lastIndexOf(c))) + 1;
    if (ready > sent) {
      yield { type: "chunk", data: full.slice(sent, ready) };
      sent = ready;
    }
    if (done) break;
  }

  const { failures } = validateResponse(full, mode);
  if (failures.length > 0) console.warn("[reading] format:", failures.join(", "));
  yield { type: "done", data: JSON.stringify(parseResponse(full, { previousAction })) };
}
