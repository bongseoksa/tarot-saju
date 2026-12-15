import { useState, useEffect } from "react";
import { track } from "@/lib/analytics";

interface MessageDraftsProps {
  drafts: {
    light: string | null;
    normal: string | null;
    honest: string | null;
  };
  onSent: (tone: "light" | "normal" | "honest") => void;
  tone?: "casual" | "polite" | "emoji";
  onTone?: (tone: "casual" | "polite" | "emoji") => void;
  loading?: boolean;
}

/**
 * Displays three draft options for the user to send based on different tones.
 * Each draft includes a label, the message content, and a copy button.
 */
export function MessageDrafts({
  drafts,
  onSent,
  tone,
  onTone,
  loading,
}: MessageDraftsProps) {
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [lastCopiedTone, setLastCopiedTone] = useState<"light" | "normal" | "honest" | null>(null);
  const [isSent, setIsSent] = useState(false);

  const options = [
    { tone: "light" as const, label: "가볍게", text: drafts.light },
    { tone: "normal" as const, label: "보통", text: drafts.normal },
    { tone: "honest" as const, label: "솔직하게", text: drafts.honest },
  ].filter((o) => !!o.text);

  // Clear copied state when the drafts change
  useEffect(() => {
    setCopiedText(null);
  }, [drafts]);

  const handleCopy = (text: string, tone: "light" | "normal" | "honest") => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setLastCopiedTone(tone);
  };

  const handleSend = () => {
    if (lastCopiedTone) {
      onSent(lastCopiedTone);
      track("draft_sent", { tone: lastCopiedTone });
      setIsSent(true);
    }
  };

  if (options.length === 0) return null;

  return (
    <section className="mt-3 rounded-2xl bg-surface-container px-4 py-4">
      <p className="text-xs font-semibold text-primary">보낼 메시지</p>
      
      {onTone && (
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => onTone("casual")}
            aria-pressed={tone === "casual"}
            className={`flex flex-1 items-center justify-center rounded-full border py-1 text-[10px] font-medium ${
              tone === "casual"
                ? "border-primary bg-primary-container text-primary"
                : "border-outline-variant bg-surface-container"
            }`}
          >
            반말
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onTone("polite")}
            aria-pressed={tone === "polite"}
            className={`flex flex-1 items-center justify-center rounded-full border py-1 text-[10px] font-medium ${
              tone === "polite"
                ? "border-primary bg-primary-container text-primary"
                : "border-outline-variant bg-surface-container"
            }`}
          >
            존댓말
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onTone("emoji")}
            aria-pressed={tone === "emoji"}
            className={`flex flex-1 items-center justify-center rounded-full border py-1 text-[10px] font-medium ${
              tone === "emoji"
                ? "border-primary bg-primary-container text-primary"
                : "border-outline-variant bg-surface-container"
            }`}
          >
            이모티콘 많이
          </button>
        </div>
      )}

      {loading && (
        <p className="mt-1 text-center text-[10px] text-on-surface-variant">
          말투를 바꾸는 중이에요
        </p>
      )}

      <div className="mt-3 space-y-3">
        {options.map((o) => (
          <div key={o.tone} className="flex items-start justify-between gap-2 border-b border-outline-variant pb-3 last:border-none">
            <div className="flex flex-col">
              <span className="text-[11px] text-on-surface-variant">{o.label}</span>
              <span className="text-sm font-medium text-on-surface">{o.text}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(o.text!, o.tone)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container text-[10px] font-bold text-primary"
            >
              {copiedText === o.text ? (
                <span className="text-[8px] leading-none">복사했어요</span>
              ) : (
                "복사"
              )}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-6">
        {!isSent ? (
          <button
            type="button"
            disabled={!lastCopiedTone}
            onClick={handleSend}
            className={`block w-full rounded-xl border px-3 py-2.5 text-center font-semibold ${
              lastCopiedTone
                ? "border-primary bg-primary-container text-primary"
                : "border-outline-variant bg-surface-container"
            }`}
          >
            보냈어요
          </button>
        ) : (
          <p className="text-center text-sm font-medium text-primary">보냈다고 기록했어요</p>
        )}
      </div>
    </section>
  );
}
