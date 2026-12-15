import type { DrawnCard, PreviousCheckin } from "@shared/types";

/** POST /functions/v1/interpret request body */
export interface InterpretRequest {
  themeId: string;
  cards: DrawnCard[];
  mode?: "full" | "summary" | "drafts";
  tone?: "casual" | "polite" | "emoji";
  lastMessage?: string;
  saju?: { dayMaster: string; todayTenGod: string };
  // Loop 15: fixed chip texts only.
  context?: { situation?: string; want?: string; detail?: string };
  previous?: PreviousCheckin;
  concern?: string;
}

/** SSE event type */
export type SSEEventType = "chunk" | "done" | "error";

/** SSE event data */
export interface SSEEvent {
  type: SSEEventType;
  data: string; // chunk: text fragment, done: JSON string of InterpretResult, error: error message
}

/** interpret final result (parsed from done event) */
export interface InterpretResult {
  interpretation: string;
  summary: string;
}

/** interpret error response (HTTP 400/500) */
export interface InterpretError {
  error: string;
}
