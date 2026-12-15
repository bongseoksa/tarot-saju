import { describe, it, expect } from "vitest";
import { readingEvents } from "../../../../supabase/functions/_shared/readingStream.ts";

// Ollama sends one JSON object per line; `size` cuts the bytes anywhere, as a network does.
function ollama(pieces: (string | object)[], size = 7): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(
    pieces.map((p) => JSON.stringify(typeof p === "string" ? { response: p } : p)).join("\n") + "\n",
  );
  return new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
      c.close();
    },
  });
}
async function run(pieces: (string | object)[], size?: number) {
  const events = [];
  for await (const e of readingEvents(ollama(pieces, size), "summary")) events.push(e);
  return events;
}
const sent = (events: { type: string; data: string }[]) => events.filter((e) => e.type === "chunk").map((e) => e.data).join("");

describe("readingEvents", () => {
  const pieces = ["### 종합 조언\n", "오늘은 쉬어 ", "가세요. 내일은 ", "더 가벼워요.\n", "### 한줄 요약\n쉬어요"];

  it("loses no text when lines and characters are split across reads", async () => {
    for (const size of [1, 2, 7, 64, 10_000]) {
      const events = await run(pieces, size);
      expect(sent(events)).toBe(pieces.join(""));
      expect(JSON.parse(events[events.length - 1].data)).toMatchObject({ summary: "쉬어요" });
      expect(events[events.length - 1].type).toBe("done");
    }
  });

  it("never sends a sentence with a blocked phrase, even when it is split", async () => {
    const events = await run(["### 종합 조언\n오늘은 좋아요. ", "하지만 곧 파", "멸이 옵니다. 끝."]);
    expect(sent(events)).toBe("### 종합 조언\n오늘은 좋아요.");
    expect(events[events.length - 1]).toEqual({ type: "error", data: "blocked_output" });
    expect(events.some((e) => e.type === "done")).toBe(false);
  });

  it("stops when the model writes about self-harm", async () => {
    const events = await run(["### 종합 조언\n죽고 싶은 마음이 드셨을 거예요."]);
    expect(sent(events)).not.toContain("죽고");
    expect(events[events.length - 1].type).toBe("error");
  });

  it("reports an upstream error line instead of finishing with half a text", async () => {
    const events = await run(["### 종합 조언\n오늘은", { error: "out of memory" }]);
    expect(events[events.length - 1].type).toBe("error");
  });
});
