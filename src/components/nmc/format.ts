import type { Lang } from "@/lib/i18n/types";

// Number and date formatting for the NMC dashboard. Latin digits in every language
// so figures and chart labels stay easy to compare.

export const locale = (lang: Lang) => `${lang}-IN-u-nu-latn`;

export function fmtInt(n: number | null | undefined, lang: Lang) {
  if (n == null || !Number.isFinite(n)) return "–";
  return new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 0 }).format(n);
}

export function fmtNum(n: number | null | undefined, lang: Lang, digits = 1) {
  if (n == null || !Number.isFinite(n)) return "–";
  return new Intl.NumberFormat(locale(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

/** 0..1 -> "51%" */
export function fmtPct(share: number | null | undefined) {
  if (share == null || !Number.isFinite(share)) return "–";
  return `${Math.round(share * 100)}%`;
}

/** "2026-12-04" -> "4 Dec" in the UI language. */
export function fmtDay(day: string, lang: Lang) {
  const d = new Date(`${day}T00:00:00Z`);
  return new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
}

/** ISO -> "16:05" Nagpur time. */
export function fmtTime(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat(locale(lang), { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date(iso));
}

/** "08:00-22:00" -> "8 AM – 10 PM"; "00:00-24:00" -> "24 hours". Anything else is returned as is. */
export function fmtHours(hours: string) {
  const m = hours.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!m) return hours;
  const [, h1, m1, h2, m2] = m;
  if (Number(h1) === 0 && Number(m1) === 0 && (Number(h2) === 24 || (Number(h2) === 23 && Number(m2) === 59))) return "24 hours";
  const one = (h: string, min: string) => {
    const n = Number(h) % 24;
    const suffix = n < 12 ? "AM" : "PM";
    const h12 = n % 12 === 0 ? 12 : n % 12;
    return `${h12}${min === "00" ? "" : `:${min}`} ${suffix}`;
  };
  return `${one(h1, m1)} – ${one(h2, m2)}`;
}

/** Relative change, e.g. 140 vs 235 -> -0.40 */
export function relChange(value: number | null | undefined, baseline: number | null | undefined) {
  if (value == null || baseline == null || !baseline) return null;
  return (value - baseline) / baseline;
}

/** Signed percent with a real minus sign: "−40%" / "+12%" */
export function fmtSignedPct(change: number | null) {
  if (change == null) return "–";
  const v = Math.round(change * 100);
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}%`;
}

/** Signed percentage points: "+7 pts" handled by the caller's message; returns "+7" / "−3". */
export function fmtSignedPts(a: number | null | undefined, b: number | null | undefined) {
  if (a == null || b == null) return "–";
  const v = Math.round((a - b) * 100);
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}`;
}

/** Minutes since an ISO time, or null. */
export function minutesSince(iso: string | null, nowMs: number) {
  if (!iso || !nowMs) return null;
  return Math.max(0, Math.round((nowMs - new Date(iso).getTime()) / 60000));
}

/** Chart colours. Categorical slots validated for colour-blind separation; officer survey is neutral context. */
export const CHART = {
  accent: "#1f4fd1",
  accentSoft: "#eef3ff",
  ink: "#18181b",
  muted: "#57534e",
  faint: "#78716c",
  before: "#a8a29e",
  grid: "#efedea",
  line: "#e7e5e4",
  source: { driver: "#1f4fd1", qr: "#0d9488", mitra: "#7c3aed", officer: "#a8a29e" },
  lang: { en: "#1f4fd1", hi: "#0d9488", mr: "#7c3aed" },
} as const;
