import {
  buildPrompt,
  validateResponse,
  parseResponse,
  TAROT_CARDS,
  THREE_CARD_SPREAD,
  THEMES,
} from "../_shared/mod.ts";
import type { SSEEvent } from "../_shared/mod.ts";
import {
  validateReadingRequest,
  parseAllowedOrigins,
  isOriginAllowed,
  corsHeaders,
  parseTimeoutMs,
  fetchWithTimeout,
  maxOutputTokens,
  createRateLimiter,
  clientIp,
  RATE_LIMIT,
} from "../_shared/guard.ts";

const OLLAMA_URL = Deno.env.get("OLLAMA_URL") ?? "http://localhost:11434";
// One model setting shared with scripts/local-proxy.mjs
const LLM_MODEL = Deno.env.get("LLM_MODEL") ?? "gemma4:12b";
const ALLOWED_ORIGINS = parseAllowedOrigins(Deno.env.get("ALLOWED_ORIGINS"));
const LLM_TIMEOUT_MS = parseTimeoutMs(Deno.env.get("LLM_TIMEOUT_MS"));
const KNOWN_IDS = {
  themeIds: THEMES.map((t) => t.id),
  cardIds: TAROT_CARDS.map((c) => c.id),
};
// Per isolate only (see guard.ts): a burst limit, not a global quota.
const limiter = createRateLimiter(RATE_LIMIT);

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  const cors = corsHeaders(origin, ALLOWED_ORIGINS);
  const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, ...extra, "Content-Type": "application/json" },
    });

  if (!isOriginAllowed(origin, ALLOWED_ORIGINS)) {
    return json(403, { error: "Origin not allowed" });
  }

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed" });
  }

  if (!limiter.take(clientIp(req.headers))) {
    return json(429, { error: "Too many requests" }, { "Retry-After": "10" });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid request: body must be JSON" });
  }
  const checked = validateReadingRequest(body, KNOWN_IDS);
  if (!checked.ok) {
    return json(400, { error: `Invalid request: ${checked.error}` });
  }
  const { mode: promptMode } = checked.value;

  try {
    const prompt = buildPrompt(checked.value, TAROT_CARDS, THREE_CARD_SPREAD);

    const upstream = await fetchWithTimeout(
      fetch,
      `${OLLAMA_URL}/api/generate`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: LLM_MODEL,
          prompt,
          stream: true,
          // Reasoning models otherwise stream minutes of hidden thinking before any text
          think: false,
          options: { num_predict: maxOutputTokens(promptMode) },
        }),
      },
      LLM_TIMEOUT_MS,
    ).catch(() => null);

    if (!upstream || !upstream.response.ok || !upstream.response.body) {
      upstream?.abort();
      return json(502, { error: "AI service unavailable" });
    }

    const encoder = new TextEncoder();
    const reader = upstream.response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = "";
    const send = (controller: ReadableStreamDefaultController, event: SSEEvent) =>
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));

    const stream = new ReadableStream({
      async pull(controller) {
        let chunk: ReadableStreamReadResult<Uint8Array>;
        try {
          chunk = await reader.read();
        } catch {
          // Upstream timed out or dropped mid-stream; the client falls back to static text
          upstream.clear();
          send(controller, { type: "error", data: "AI service timeout" });
          controller.close();
          return;
        }
        const { done, value } = chunk;
        if (done) {
          upstream.clear();
          const guardResult = validateResponse(fullText, promptMode);
          const parsed = parseResponse(fullText, { previousAction: checked.value.previous?.action });
          send(controller, { type: "done", data: JSON.stringify(parsed) });

          if (!guardResult.pass) {
            send(controller, {
              type: "error",
              data: `Guard failures: ${guardResult.failures.join(", ")}`,
            });
          }

          controller.close();
          return;
        }

        const text = decoder.decode(value, { stream: true });
        for (const line of text.split("\n").filter(Boolean)) {
          try {
            const parsedLine = JSON.parse(line);
            if (parsedLine.response) {
              fullText += parsedLine.response;
              send(controller, { type: "chunk", data: parsedLine.response });
            }
          } catch {
            // skip malformed Ollama lines
          }
        }
      },
      cancel() {
        // Client left: stop the upstream generation too
        upstream.abort();
      },
    });

    return new Response(stream, {
      headers: {
        ...cors,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (err) {
    console.error("[interpret]", err);
    return json(500, { error: "Internal error" });
  }
});
