export interface TarotCard {
  id: number;
  name: string;
  nameKo: string;
  arcana: "major" | "minor";
  suit?: "wands" | "cups" | "swords" | "pentacles";
  number: number;
  imageUrl: string;
  meaningUpright: string;
  meaningReversed: string;
  description: string;
  astrology?: string;
  symbols?: string[];
  contextHints?: {
    daily?: string;
    love?: string;
    career?: string;
    wealth?: string;
    study?: string;
    general?: string;
  };
}

export interface Spread {
  id: string;
  name: string;
  nameKo: string;
  cardCount: number;
  positions: SpreadPosition[];
}

export interface SpreadPosition {
  index: number;
  label: string;
  description: string;
}

export interface TarotTheme {
  id: string;
  category: "daily" | "love" | "career" | "wealth" | "study" | "general";
  title: string;
  description: string;
  tags: string[];
  spreadType: "three-card";
  positions: string[];
}

export interface ReadingRequest {
  themeId: string;
  cards: DrawnCard[];
  mode?: "full" | "summary" | "drafts";
  // Message drafts: tone and the other person's last message (love themes).
  tone?: DraftTone;
  lastMessage?: string;
  // Loop 11: only the day master and today's ten god; never the birth date.
  saju?: SajuContext;
  // Loop 15: fixed chip texts only.
  context?: { situation?: string; want?: string; detail?: string };
  previous?: PreviousCheckin;
  concern?: string;
}

export interface DrawnCard {
  cardId: number;
  positionIndex: number;
  isReversed: boolean;
}

export type DraftTone = "casual" | "polite" | "emoji";

export type BlockReason = "fear" | "time" | "effort" | "unsure";

export interface PreviousCheckin {
  action: string;
  status: 'done'|'failed'|'skipped';
  note: string;
  reason?: BlockReason;
}

export interface ReadingResult {
  id: string;
  userId?: string;
  request: ReadingRequest;
  interpretation: string;
  summary: string;
  action?: string;
  checkin?: {
    status: 'done' | 'failed' | 'skipped';
    note: string;
    updatedAt: string;
    reason?: BlockReason;
  };
  previousId?: string;
  createdAt: string;
  concern?: string;
  // Money, health or legal worry: reopening the record must not show a verdict either.
  verdictWithheld?: boolean;
  // Check-in this reading followed up on, shown as "지난번: ... → ..."
  previous?: PreviousCheckin;
  drafts?: { light: string | null; normal: string | null; honest: string | null };
  // Which draft the user said they sent.
  sentTone?: "light" | "normal" | "honest";
}

export interface PendingSession {
  id: string;
  themeId: string;
  themeTitle: string;
  cards: DrawnCard[];
  createdAt: string;
  adWatched: boolean;
}

export interface SajuContext {
  dayMaster: string;
  todayTenGod: string;
}
