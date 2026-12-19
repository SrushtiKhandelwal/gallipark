// GalliPark availability engine (PRD section 4). Pure functions: no DB, no clock reads.
// Blends (1) recent reports weighted by source trust and decaying with age,
// (2) open check-ins against capacity, and (3) a time-of-day prediction,
// so every zone gets a status, an estimate of free spots and an honest confidence.

export type ZoneStatus = "free" | "filling" | "full";
export type Confidence = "high" | "medium" | "low";
/** "camera" = a camera node counted this lane in the last few minutes (strongest). */
export type Basis = "camera" | "live" | "mixed" | "predicted";
export type ReportSource = "driver" | "mitra" | "qr" | "officer" | "camera";

export type ReportInput = {
  status: ZoneStatus;
  source: ReportSource;
  createdAt: Date;
  /** Exact occupancy (0..1) if the reporter counted spots; otherwise implied by status. */
  occupancy?: number | null;
  /** Reporter reputation multiplier (0.5..1.5) from src/lib/platform/trust.ts; default 1. */
  trust?: number;
};

export type Availability = {
  status: ZoneStatus;
  /** 0..1 share of spaces taken */
  occupancy: number;
  freeSpots: number;
  capacity: number;
  confidence: Confidence;
  basis: Basis;
  lastReportAt: string | null;
  recentReports: number;
};

/** How much one report counts, by who sent it. */
export const SOURCE_TRUST: Record<ReportSource, number> = { driver: 1, qr: 1.2, mitra: 2, officer: 3, camera: 6 };

/** Camera counts arrive every ~30 s, so they go stale fast: half their weight every 4 min. */
export const CAMERA_HALF_LIFE_MIN = 4;
/** A camera count newer than this makes the lane "camera" basis. */
export const CAMERA_FRESH_MIN = 5;

/** Occupancy implied by each one-tap report. */
const STATUS_OCCUPANCY: Record<ZoneStatus, number> = { free: 0.3, filling: 0.72, full: 0.98 };

/** Reports lose half their weight every 15 minutes. */
export const HALF_LIFE_MIN = 15;
/** Reports older than this are ignored. */
export const REPORT_WINDOW_MIN = 180;
/** Weight given to the time-of-day prediction (equal to ~0.6 of a fresh driver report). */
const PREDICTION_WEIGHT = 0.6;

export function statusFromOccupancy(occ: number): ZoneStatus {
  if (occ < 0.6) return "free";
  if (occ < 0.9) return "filling";
  return "full";
}

/** Hour of day (0-23) in Nagpur time, regardless of server timezone. */
export function istHour(d: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(d)) % 24;
}

/** Day of week (0 = Sunday) in Nagpur time. */
export function istWeekday(d: Date): number {
  const name = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Asia/Kolkata" }).format(d);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name);
}

// Typical side-lane demand by hour for Nagpur's commercial streets (0..1).
// Two peaks: late morning shopping and the 5-9 PM evening rush.
const HOURLY_DEMAND = [
  0.08, 0.06, 0.05, 0.05, 0.05, 0.07, 0.12, 0.2, 0.32, 0.45, 0.58, 0.68, 0.66, 0.6, 0.55, 0.56, 0.62, 0.74, 0.86, 0.9, 0.82,
  0.62, 0.38, 0.18,
];

/** Stable 0..1 number per zone so neighbouring lanes don't all look identical. */
export function zoneJitter(zoneId: number): number {
  const x = Math.sin(zoneId * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Predicted occupancy for a zone at a moment, from the time-of-day pattern.
 * Lanes nearer the main street (smaller distance) fill up more.
 */
export function predictedOccupancy(zone: { id: number; distToMainM?: number }, at: Date): number {
  const h = istHour(at);
  const weekday = istWeekday(at);
  const weekendBoost = weekday === 0 || weekday === 6 ? 0.08 : 0;
  const nearness = zone.distToMainM == null ? 0.5 : Math.max(0, 1 - zone.distToMainM / 400);
  const base = HOURLY_DEMAND[h] + weekendBoost;
  const occ = base * (0.7 + 0.35 * nearness) + (zoneJitter(zone.id) - 0.5) * 0.18;
  return clamp(occ, 0.02, 0.99);
}

export function computeAvailability(input: {
  zone: { id: number; distToMainM?: number };
  capacity: number;
  reports: ReportInput[];
  openCheckins: number;
  now: Date;
}): Availability {
  const { zone, capacity, reports, openCheckins, now } = input;

  let weightSum = 0;
  let weighted = 0;
  let last: Date | null = null;
  let recent = 0;
  let cameraFresh = false;
  for (const r of reports) {
    const ageMin = (now.getTime() - r.createdAt.getTime()) / 60000;
    if (ageMin < 0 || ageMin > REPORT_WINDOW_MIN) continue;
    const halfLife = r.source === "camera" ? CAMERA_HALF_LIFE_MIN : HALF_LIFE_MIN;
    const w = SOURCE_TRUST[r.source] * (r.trust ?? 1) * Math.pow(0.5, ageMin / halfLife);
    if (r.source === "camera" && ageMin <= CAMERA_FRESH_MIN) cameraFresh = true;
    weightSum += w;
    weighted += w * (r.occupancy != null ? clamp(r.occupancy, 0, 1) : STATUS_OCCUPANCY[r.status]);
    recent++;
    if (!last || r.createdAt > last) last = r.createdAt;
  }

  const predicted = predictedOccupancy(zone, now);
  let occupancy = (weighted + PREDICTION_WEIGHT * predicted) / (weightSum + PREDICTION_WEIGHT);

  // Check-ins are a floor: we know at least these vehicles are parked.
  if (capacity > 0) occupancy = Math.max(occupancy, Math.min(1, openCheckins / capacity));
  occupancy = clamp(occupancy, 0, 1);

  const lastAgeMin = last ? (now.getTime() - last.getTime()) / 60000 : Infinity;
  const confidence: Confidence = cameraFresh || (weightSum >= 1.5 && lastAgeMin <= 20) ? "high" : weightSum >= 0.4 ? "medium" : "low";
  const basis: Basis = cameraFresh ? "camera" : weightSum >= 1.5 ? "live" : weightSum >= 0.4 ? "mixed" : "predicted";

  return {
    status: statusFromOccupancy(occupancy),
    occupancy: round2(occupancy),
    freeSpots: Math.max(0, Math.round(capacity * (1 - occupancy))),
    capacity,
    confidence,
    basis,
    lastReportAt: last ? last.toISOString() : null,
    recentReports: recent,
  };
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}
function round2(v: number) {
  return Math.round(v * 100) / 100;
}
