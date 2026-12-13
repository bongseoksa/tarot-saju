/**
 * Analytics tracking for the tarot-saju service.
 * Every event goes through track(), which pushes to the GTM dataLayer.
 * Spec: docs/specs/08-business-model.md section 6. Never send personal data.
 */

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

const VISITOR_KEY = "jh_vid";
const SESSION_KEY = "jh_sid";

// Read an id from storage, creating and saving a new one if missing.
function getOrCreateId(storage: Storage, key: string): string {
  const existing = storage.getItem(key);
  if (existing) return existing;
  const id = crypto.randomUUID();
  storage.setItem(key, id);
  return id;
}

export function track(event: string, props?: Record<string, string | number | boolean>): void {
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({
    event,
    visitor_id: getOrCreateId(localStorage, VISITOR_KEY),
    session_id: getOrCreateId(sessionStorage, SESSION_KEY),
    app_version: import.meta.env.VITE_APP_VERSION ?? "dev",
    ...props,
  });
}
