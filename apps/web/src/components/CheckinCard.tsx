import { useState } from "react";
import type { CrisisKind, ReadingResult, PreviousCheckin } from "@tarot-saju/shared";
import { crisisKind, hasContactInfo } from "@tarot-saju/shared";
import { CrisisNotice } from "@/components/CrisisNotice";
import { track } from "@/lib/analytics";

type Checkin = NonNullable<ReadingResult["checkin"]>;

const OPTIONS: { status: Checkin["status"]; label: string }[] = [
  { status: "done", label: "됐어요" },
  { status: "failed", label: "안 됐어요" },
  { status: "skipped", label: "안 해봤어요" },
];

const labelOf = (status: Checkin["status"]) => OPTIONS.find((o) => o.status === status)?.label ?? "";

interface CheckinCardProps {
  initial?: Checkin;
  onSave: (checkin: Checkin) => void;
  action?: string;
  onContinue?: (p: PreviousCheckin) => void;
}

// Lets a returning user record how the suggested action went (stored locally, no sign-up).
export function CheckinCard({ initial, onSave, action, onContinue }: CheckinCardProps) {
  const [saved, setSaved] = useState<Checkin | undefined>(initial);
  const [status, setStatus] = useState<Checkin["status"] | null>(null);
  const [note, setNote] = useState("");
  const [justSaved, setJustSaved] = useState(false);
  const [crisis, setCrisis] = useState<CrisisKind | null>(null);
  const [reason, setReason] = useState<Checkin["reason"] | null>(null);

  if (saved) {
    return (
      <section className="mt-3 rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-4">
        <p className="text-xs font-semibold text-primary">{justSaved ? "기록했어요" : "남긴 기록"}</p>
        <p className="mt-1 text-sm font-semibold text-on-surface">{labelOf(saved.status)}</p>
        {saved.note && <p className="mt-1 text-sm text-on-surface-variant">{saved.note}</p>}
        {action && onContinue && (
          <button
            type="button"
            onClick={() => onContinue({ action, status: saved.status, note: saved.note, ...(saved.reason ? { reason: saved.reason } : {}) })}
            className="mt-3 w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-on-primary"
          >
            이어서 보기
          </button>
        )}
      </section>
    );
  }

  if (crisis) return <CrisisNotice kind={crisis} onBack={() => setCrisis(null)} />;
  const hasContact = hasContactInfo(note);

  const save = () => {
    if (!status) return;
    const kind = crisisKind(note);
    if (kind) {
      setCrisis(kind);
      return;
    }
    const checkin: Checkin = { 
      status, 
      note: note.trim(), 
      reason: status === "failed" && reason ? reason : undefined,
      updatedAt: new Date().toISOString() 
    };
    onSave(checkin);
    track("checkin_saved", { status, has_note: checkin.note.length > 0 });
    setSaved(checkin);
    setJustSaved(true);
  };

  return (
    <section className="mt-3 rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 py-4">
      <p className="text-sm font-semibold text-on-surface">해 보셨나요?</p>
      <div className="mt-3 flex gap-2">
        {OPTIONS.map((o) => (
          <button
            key={o.status}
            type="button"
            aria-pressed={status === o.status}
            onClick={() => setStatus(o.status)}
            className={`flex-1 rounded-full border px-3 py-2 text-sm ${
              status === o.status ? "border-primary bg-primary-container text-on-primary-container" : "border-outline-variant text-on-surface-variant"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={80}
        placeholder="어땠는지 한 줄로 남겨 주세요"
        className="mt-3 w-full rounded-xl border border-outline-variant bg-transparent px-3 py-2 text-sm"
      />
      {hasContact && <p className="mt-1 text-xs text-error">연락처는 넣을 수 없어요</p>}
      <button
        type="button"
        disabled={!status || hasContact}
        onClick={save}
        className="mt-3 w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-on-primary disabled:opacity-40"
      >
        저장
      </button>
      {status === "failed" && (
        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold text-on-surface">무엇이 막았나요?</p>
          <div className="flex gap-2">
            {(["fear", "time", "effort", "unsure"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`flex-1 rounded-full border px-3 py-2 text-sm ${
                  reason === r ? "border-primary bg-primary-container text-on-primary-container" : "border-outline-variant text-on-surface-variant"
                }`}
              >
                {r === "fear" && "두려움"}
                {r === "time" && "시간"}
                {r === "effort" && "귀찮음"}
                {r === "unsure" && "모르겠음"}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
