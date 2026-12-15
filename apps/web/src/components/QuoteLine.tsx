import type { PreviousCheckin } from "@tarot-saju/shared";

/**
 * Displays a quote from the user's previous check-in.
 */
export function QuoteLine({ previous }: { previous: PreviousCheckin }) {
  if (!previous.note) {
    return null;
  }

  return (
    <p className="mt-3 text-sm font-semibold text-on-surface">
      “{previous.note}”라고 적으셨죠.
    </p>
  );
}
