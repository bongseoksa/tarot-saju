import { HAS_AD_CONTENT } from "@/lib/adPolicy";

/**
 * Full-screen interstitial ad slot shown after "점 보기" and before the result.
 * The close button is visible and focused immediately (no delayed close, no dark patterns).
 * Placeholder only: the real ad SDK comes later (docs/specs/08-business-model.md section 5).
 * Renders nothing while there is no ad content (HAS_AD_CONTENT).
 */
export default function InterstitialSlot({ onClose }: { onClose: () => void }) {
  if (!HAS_AD_CONTENT) return null;
  return (
    <div
      role="dialog"
      aria-label="광고"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6"
    >
      <div className="w-full max-w-sm rounded-2xl bg-surface p-6 text-center">
        <p className="mb-6 text-sm text-on-surface-variant">광고</p>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-on-primary"
        >
          닫기
        </button>
      </div>
    </div>
  );
}
