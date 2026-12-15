import { useState } from "react";
import { Link } from "react-router";
import type { CrisisKind } from "@tarot-saju/shared";

// Fixed text, never written by the model. Draft from docs/knowledge/counseling/methods.md;
// a mental health professional must review it before launch.
// Keep every helpline number here, and check them against the official pages regularly.
const HELPLINES: Record<CrisisKind, { tel: string; label: string }[]> = {
  self: [
    { tel: "109", label: "자살예방상담전화 109 (24시간)" },
    { tel: "119", label: "지금 다칠 위험이 있다면 119" },
    { tel: "1388", label: "청소년 상담전화 1388" },
  ],
  violence: [
    { tel: "1366", label: "여성긴급전화 1366 (24시간)" },
    { tel: "112", label: "지금 위험하다면 112" },
    { tel: "1388", label: "청소년 상담전화 1388" },
  ],
};
const MESSAGE = "지금 같이 있어 줘";

/** Shown instead of the reading. No ads, sharing or "draw again" here, and nothing is tracked. */
export function CrisisNotice({ kind, onBack }: { kind: CrisisKind; onBack: () => void }) {
  const [copied, setCopied] = useState(false);

  return (
    <section role="alert" className="mx-5 mt-6 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
      <h2 className="text-lg font-bold text-on-surface">지금은 풀이를 멈추겠습니다.</h2>
      <p className="mt-2 text-sm leading-relaxed text-on-surface">
        적어 주신 말이 걱정됩니다. 혼자 견디지 않으셔도 됩니다. 아래 번호로 바로 이야기할 수 있습니다.
      </p>
      <div className="mt-4 space-y-2">
        {HELPLINES[kind].map(({ tel, label }) => (
          <a
            key={tel}
            href={`tel:${tel}`}
            className="block rounded-xl border border-primary bg-primary-container px-4 py-3 text-center text-sm font-semibold text-on-primary-container"
          >
            {label}
          </a>
        ))}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-on-surface">
        전화가 어렵다면 가까운 사람에게 이렇게 보내 보세요.
      </p>
      <button
        type="button"
        onClick={() => void navigator.clipboard.writeText(MESSAGE).then(() => setCopied(true), () => {})}
        className="mt-2 w-full rounded-xl border border-outline-variant px-4 py-3 text-sm text-on-surface"
      >
        {copied ? "복사했습니다" : `"${MESSAGE}" 복사`}
      </button>
      <button type="button" onClick={onBack} className="mt-4 block w-full py-2 text-center text-sm text-on-surface-variant underline">
        다시 적기
      </button>
      <Link to="/" className="block py-2 text-center text-sm text-on-surface-variant underline">
        닫기
      </Link>
    </section>
  );
}
