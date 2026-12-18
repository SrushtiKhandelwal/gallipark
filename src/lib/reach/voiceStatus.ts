"use client";

// Client-side memo of GET /api/voice/status. Sarvam is used only when the server says the key works;
// otherwise (or after any 503 fallback) the browser's own speech APIs take over.

let status: Promise<boolean> | null = null;
let checkedAt = 0;
const RECHECK_MS = 10 * 60 * 1000;

export function getSarvamStatus(): Promise<boolean> {
  if (!status || Date.now() - checkedAt > RECHECK_MS) {
    checkedAt = Date.now();
    status = fetch("/api/voice/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { sarvam: false }))
      .then((j: { sarvam?: boolean }) => !!j.sarvam)
      .catch(() => false);
  }
  return status;
}

/** Call after a 503 {fallback:true}: skip Sarvam until the next re-check. */
export function markSarvamUnavailable() {
  checkedAt = Date.now();
  status = Promise.resolve(false);
}
