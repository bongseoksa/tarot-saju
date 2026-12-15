import { useState } from "react";
import type { PreviousCheckin } from "@tarot-saju/shared";

const CHECKIN_LABELS = { done: "됐어요", failed: "안 됐어요", skipped: "안 해봤어요" } as const;

interface ActionChoiceProps {
  actions: { easy: string | null; more: string | null };
  previous?: PreviousCheckin;
  onPick: (action: string) => void;
}

// Two action sizes to pick from, so a weak suggestion can be swapped for the other one.
export function ActionChoice({ actions, previous, onPick }: ActionChoiceProps) {
  const options = [
    { label: "쉬운 것", text: actions.easy },
    { label: "조금 더", text: actions.more },
  ].filter((o): o is { label: string; text: string } => !!o.text);
  const [picked, setPicked] = useState(options[0]?.text ?? "");

  if (options.length === 0) return null;
  return (
    <section className="mt-3 rounded-2xl bg-surface-container px-4 py-4">
      {previous && (
        <p className="mb-2 text-xs text-on-surface-variant">
          지난번: {previous.action} → {CHECKIN_LABELS[previous.status]}
        </p>
      )}
      <p className="text-xs font-semibold text-primary">오늘 할 한 가지</p>
      <div className="mt-2 space-y-2">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            aria-pressed={picked === o.text}
            onClick={() => {
              setPicked(o.text);
              onPick(o.text);
            }}
            className={`block w-full rounded-xl border px-3 py-2.5 text-left ${
              picked === o.text ? "border-primary bg-primary-container" : "border-outline-variant"
            }`}
          >
            <span className="block text-[11px] text-on-surface-variant">{o.label}</span>
            <span className="block text-sm font-semibold text-on-surface">{o.text}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
