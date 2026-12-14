/**
 * Advertising policy for the tarot-saju service.
 * Handles interstitial ad logic and reading sequence tracking.
 */

/**
 * Whether a real ad SDK is wired up. Until then every ad slot would be an empty box,
 * so slots render nothing (docs/renewal/2026-12-14/12-legal-policy.md section 4).
 * The frequency rule and the ad_interstitial event still run as before.
 */
export const HAS_AD_CONTENT = false;

/**
 * Determines whether to show an interstitial advertisement based on the reading index.
 * 
 * @param n - The current reading index (starting from 1)
 * @returns True if an ad should be shown
 */
export function shouldShowInterstitial(n: number): boolean {
  // Show on 2nd, 5th, 8th... reading
  return n >= 2 && (n - 2) % 3 === 0;
}

/**
 * Increments and returns the next reading index in the session.
 * 
 * @returns The next reading index (starting from 1)
 */
export function nextReadingIndex(): number {
  const current = sessionStorage.getItem("jh_reading_n");
  const next = current ? parseInt(current, 10) + 1 : 1;
  sessionStorage.setItem("jh_reading_n", next.toString());
  return next;
}
