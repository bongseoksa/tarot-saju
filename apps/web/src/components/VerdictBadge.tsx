import type { Verdict } from "@tarot-saju/shared";
import { VERDICT_LABELS } from "@tarot-saju/shared";

/**
 * Displays a badge showing the card-decided verdict.
 * The styling changes based on the verdict type (go, wait, stop).
 */
export function VerdictBadge({ verdict, reasons }: { verdict: Verdict; reasons?: string[] }) {
  const label = VERDICT_LABELS[verdict];

  // Styles for different verdict types
  const variantStyles: Record<Verdict, string> = {
    go: "border-green-500 bg-green-50 text-green-700",
    wait: "border-yellow-500 bg-yellow-50 text-yellow-700",
    stop: "border-red-500 bg-red-50 text-red-700",
  };

  const variantClass = variantStyles[verdict];

  return (
    <div
      data-testid="verdict-badge"
      data-verdict={verdict}
      role="status"
      className={`mt-4 p-3 rounded-lg border-2 ${variantClass}`}
    >
      <p className="text-xs text-gray-500 mb-1">카드의 결론</p>
      <p className="text-lg font-bold">{label}</p>
      {/* Loop 12: the cards that decided the verdict, shown without waiting for the model */}
      {reasons && reasons.length > 0 && <p className="mt-1 text-xs">근거: {reasons.join(", ")}</p>}
    </div>
  );
}
