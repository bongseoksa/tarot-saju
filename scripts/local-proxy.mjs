/**
 * Local proxy server that mimics the interpret Edge Function.
 * Calls local Ollama and streams SSE responses.
 * Usage: node scripts/local-proxy.mjs   (PORT, OLLAMA_URL, LLM_MODEL, ALLOWED_ORIGINS, LLM_TIMEOUT_MS)
 * Prompt, checks and limits are the Edge Function's own modules in supabase/functions/_shared
 * (Node 22.18+ strips the TypeScript types on import).
 */
import http from "node:http";

import { buildPrompt, TAROT_CARDS, THEMES, THREE_CARD_SPREAD } from "../supabase/functions/_shared/mod.ts";
import { readingEvents } from "../supabase/functions/_shared/readingStream.ts";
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
} from "../supabase/functions/_shared/guard.ts";

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
// One model setting shared with the Edge Function (supabase/functions/interpret)
const LLM_MODEL = process.env.LLM_MODEL ?? "gemma4:12b";
const PORT = Number(process.env.PORT ?? 54321);
const ALLOWED_ORIGINS = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);
const LLM_TIMEOUT_MS = parseTimeoutMs(process.env.LLM_TIMEOUT_MS);
const KNOWN_IDS = { themeIds: THEMES.map((t) => t.id), cardIds: TAROT_CARDS.map((c) => c.id) };
const limiter = createRateLimiter(RATE_LIMIT);

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const cors = corsHeaders(origin, ALLOWED_ORIGINS);
  const sendJson = (status, body, extra = {}) => {
    res.writeHead(status, { ...cors, ...extra, "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };

  if (!isOriginAllowed(origin, ALLOWED_ORIGINS)) { sendJson(403, { error: "Origin not allowed" }); return; }
  if (req.method === "OPTIONS") { res.writeHead(204, cors); res.end(); return; }

  if (req.url === "/functions/v1/interpret" && req.method === "POST") {
    const forwardedIp = clientIp(new Headers(req.headers));
    const ip = forwardedIp === "unknown" ? req.socket.remoteAddress ?? "unknown" : forwardedIp;
    if (!limiter.take(ip)) {
      sendJson(429, { error: "Too many requests" }, { "Retry-After": "10" });
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    let parsedBody;
    try { parsedBody = JSON.parse(body); } catch { sendJson(400, { error: "Invalid request: body must be JSON" }); return; }
    const checked = validateReadingRequest(parsedBody, KNOWN_IDS);
    if (!checked.ok) {
      console.log(`[proxy] 400 ${checked.error}`);
      sendJson(400, { error: `Invalid request: ${checked.error}` });
      return;
    }
    const { themeId, cards, mode, previous } = checked.value;

    const prompt = buildPrompt(checked.value, TAROT_CARDS, THREE_CARD_SPREAD);
    console.log(`[proxy] mode=${mode}, themeId=${themeId}, cards=${cards.map(c=>c.cardId).join(",")}`);

    let upstream;
    try {
      upstream = await fetchWithTimeout(fetch, `${OLLAMA_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // think: false — reasoning models (gemma4) otherwise stream minutes of hidden thinking first
        body: JSON.stringify({ model: LLM_MODEL, prompt, stream: true, think: false, options: { num_predict: maxOutputTokens(mode) } }),
      }, LLM_TIMEOUT_MS);
    } catch (e) {
      console.log(`[proxy] 502 upstream failed: ${e.message}`);
      sendJson(502, { error: "AI service unavailable" });
      return;
    }
    const ollamaRes = upstream.response;
    if (!ollamaRes.ok || !ollamaRes.body) { upstream.abort(); sendJson(502, { error: "AI service unavailable" }); return; }
    // Client left: stop the upstream generation too
    res.on("close", () => { if (!res.writableFinished) upstream.abort(); });

    res.writeHead(200, { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Connection": "keep-alive" });

    const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);
    try {
      for await (const event of readingEvents(ollamaRes.body, mode, previous?.action)) {
        send(event);
        if (event.type !== "chunk") console.log(`[proxy] ${event.type}`);
      }
    } catch (e) {
      send({ type: "error", data: "AI service timeout" });
      console.log(`[proxy] upstream aborted: ${e.message}`);
    }
    res.end();
    upstream.abort();
    return;
  }

  res.writeHead(404, cors);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`[local-proxy] listening on http://localhost:${PORT}`);
  console.log(`[local-proxy] Ollama: ${OLLAMA_URL} (model ${LLM_MODEL})`);
  console.log(`[local-proxy] FE should use VITE_SUPABASE_URL=http://localhost:${PORT}`);
});
