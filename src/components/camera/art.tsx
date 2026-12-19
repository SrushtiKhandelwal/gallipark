import type { CameraKind } from "@/lib/types";

/** Flat line drawings for the camera node (same language as the brand art: 2px strokes, no fills beyond flat shapes). */

export function KindIcon({ kind, className = "h-7 w-7" }: { kind: CameraKind; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (kind === "phone")
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden>
        <rect x="9" y="3" width="14" height="26" rx="3" {...common} />
        <circle cx="16" cy="8" r="1.6" fill="currentColor" />
        <path d="M14 25h4" {...common} />
      </svg>
    );
  if (kind === "shop")
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden>
        <path d="M4 12h24M5 12l2-6h18l2 6M7 12v15h18V12" {...common} />
        <path d="M13 27v-7h6v7" {...common} />
        <path d="M21 15l5-2v4z" {...common} />
      </svg>
    );
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M8 29V8h9" {...common} />
      <rect x="15" y="5" width="11" height="6" rx="1.5" {...common} />
      <path d="M26 8h2" {...common} />
      <path d="M5 29h6" {...common} />
    </svg>
  );
}

/** Step 1: a camera looking at a lane with parked cars. */
export function StepSee() {
  return (
    <svg viewBox="0 0 120 72" className="h-16 w-auto" aria-hidden>
      <rect x="0" y="40" width="120" height="26" rx="3" fill="#e7e5e4" />
      <rect x="10" y="46" width="22" height="13" rx="4" fill="#1f4fd1" />
      <rect x="38" y="46" width="22" height="13" rx="4" fill="#1f4fd1" />
      <rect x="66" y="46" width="22" height="13" rx="4" fill="none" stroke="#16a34a" strokeWidth="2" strokeDasharray="4 3" />
      <rect x="94" y="48" width="12" height="9" rx="3" fill="#1f4fd1" />
      <rect x="6" y="6" width="18" height="11" rx="2.5" fill="none" stroke="#18181b" strokeWidth="2" />
      <path d="M24 11.5l5-2.5v5z" fill="#18181b" />
      <path d="M28 15l40 26M28 15l-6 26" stroke="#a8a29e" strokeWidth="1.5" strokeDasharray="3 3" fill="none" />
    </svg>
  );
}

/** Step 2: boxes drawn on the phone, counted there. */
export function StepCount() {
  return (
    <svg viewBox="0 0 120 72" className="h-16 w-auto" aria-hidden>
      <rect x="34" y="2" width="52" height="68" rx="8" fill="none" stroke="#18181b" strokeWidth="2" />
      <rect x="40" y="10" width="40" height="44" rx="3" fill="#18181b" />
      <rect x="44" y="34" width="14" height="10" rx="2" fill="none" stroke="#6f93ff" strokeWidth="2" />
      <rect x="62" y="34" width="14" height="10" rx="2" fill="none" stroke="#6f93ff" strokeWidth="2" />
      <rect x="44" y="16" width="8" height="12" fill="#3f3f46" />
      <path d="M56 62h8" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Step 3: only a tiny number goes out; the video stays. */
export function StepSend() {
  return (
    <svg viewBox="0 0 120 72" className="h-16 w-auto" aria-hidden>
      <rect x="4" y="22" width="64" height="28" rx="6" fill="#eef3ff" stroke="#c8d6fa" strokeWidth="1.5" />
      <text x="36" y="41" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="13" fontWeight="700" fill="#17399a">
        3 · 2
      </text>
      <path d="M72 36h28" stroke="#1f4fd1" strokeWidth="2.5" strokeLinecap="round" className="gp-road-dash" strokeDasharray="5 5" />
      <path d="M98 30l8 6-8 6" stroke="#1f4fd1" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
