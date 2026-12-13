/**
 * Banner ad slot shown at the bottom of the result screen.
 * Placeholder only: the real ad SDK is added after hosting and domain are fixed
 * (docs/specs/08-business-model.md section 5).
 */
export default function BannerSlot() {
  return (
    <aside
      aria-label="광고"
      className="flex h-16 w-full items-center justify-center rounded-xl bg-surface-container text-xs text-on-surface-variant"
    >
      광고
    </aside>
  );
}
