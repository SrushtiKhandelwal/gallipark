// Arrival forecast (PRD D8). Pure functions: no DB, no clock reads, safe on client and server.
//
// Idea: the time-of-day prediction (predictedOccupancy) gives the *shape* of the next hours
// (evening rush coming, lunch dip ...). The live availability tells us how far today's lane
// is above or below that shape right now. We keep that live "deviation" for the first slot
// and let it fade towards the plain prediction over about an hour, because a report from
// now says less and less about the lane the further ahead we look.

import { predictedOccupancy, statusFromOccupancy, type Availability, type ZoneStatus } from "@/lib/availability";

/** Minutes between forecast slots. */
export const FORECAST_STEP_MIN = 20;
/** How far ahead the strip looks (inclusive), in minutes. */
export const FORECAST_HORIZON_MIN = 180;
/** The live deviation halves every this many minutes (≈ 12% left after 60 min). */
export const LIVE_DECAY_HALF_LIFE_MIN = 20;
/** Arrival offsets the driver can pick (minutes from now). */
export const ARRIVAL_OPTIONS = [0, 20, 40, 60] as const;
export type ArrivalOffset = (typeof ARRIVAL_OPTIONS)[number];

export type ForecastPoint = {
  /** ISO time of this slot */
  at: string;
  /** Minutes from now (0, 20, 40 …) */
  inMin: number;
  /** 0..1 share of spaces expected to be taken */
  occupancy: number;
  status: ZoneStatus;
  freeSpots: number;
};

/**
 * How much of today's deviation we carry forward, by how the live reading was built
 * (see computeAvailability). Even a "predicted" reading carries a little (check-ins, weak reports).
 */
const LIVE_STRENGTH: Record<Availability["basis"], number> = { camera: 1.2, live: 1, mixed: 0.7, predicted: 0.4 };

/**
 * predictedOccupancy() works in whole hours (a staircase). For a smooth strip we interpolate
 * linearly between this hour's value and the next hour's value.
 */
export function smoothPrediction(zone: { id: number; distToMainM?: number }, at: Date): number {
  const ms = at.getTime();
  const minuteOfHour = (((ms / 60000) % 60) + 60) % 60; // IST is UTC+5:30, so shift by 30 min
  const istMinute = (minuteOfHour + 30) % 60;
  const hourStart = new Date(ms - istMinute * 60000);
  const p0 = predictedOccupancy(zone, hourStart);
  const p1 = predictedOccupancy(zone, new Date(hourStart.getTime() + 3600000));
  return p0 + (p1 - p0) * (istMinute / 60);
}

/**
 * Predicted occupancy `inMin` minutes from `now`, blending the live availability into
 * the time-of-day prediction with an exponential fade.
 */
export function blendedOccupancy(opts: {
  zone: { id: number; distToCentreM: number };
  live: Pick<Availability, "occupancy" | "basis">;
  now: Date;
  inMin: number;
}): number {
  const { zone, live, now, inMin } = opts;
  const z = { id: zone.id, distToMainM: zone.distToCentreM };
  const predNow = smoothPrediction(z, now);
  const predAt = smoothPrediction(z, new Date(now.getTime() + inMin * 60000));
  // Deviation of today's lane from its usual pattern, faded with time.
  const deviation = (live.occupancy - predNow) * LIVE_STRENGTH[live.basis];
  const fade = Math.pow(0.5, inMin / LIVE_DECAY_HALF_LIFE_MIN);
  return clamp01(predAt + deviation * fade);
}

/** One forecast point for a zone. */
export function forecastAt(opts: {
  zone: { id: number; distToCentreM: number };
  capacity: number;
  live: Pick<Availability, "occupancy" | "basis">;
  now: Date;
  inMin: number;
}): ForecastPoint {
  const { capacity, now, inMin } = opts;
  // Slot 0 is exactly the live availability so the strip never contradicts the lane card.
  const occupancy = inMin === 0 ? opts.live.occupancy : blendedOccupancy(opts);
  const occ = Math.round(occupancy * 100) / 100;
  return {
    at: new Date(now.getTime() + inMin * 60000).toISOString(),
    inMin,
    occupancy: occ,
    status: statusFromOccupancy(occ),
    freeSpots: Math.max(0, Math.round(capacity * (1 - occ))),
  };
}

/** The full strip: now, +20, +40 … up to the horizon. */
export function forecastSeries(opts: {
  zone: { id: number; distToCentreM: number };
  capacity: number;
  live: Pick<Availability, "occupancy" | "basis">;
  now: Date;
  stepMin?: number;
  horizonMin?: number;
}): ForecastPoint[] {
  const step = opts.stepMin ?? FORECAST_STEP_MIN;
  const horizon = opts.horizonMin ?? FORECAST_HORIZON_MIN;
  const points: ForecastPoint[] = [];
  for (let m = 0; m <= horizon; m += step) points.push(forecastAt({ ...opts, inMin: m }));
  return points;
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

// ---- API response shapes (shared by routes and components) ----

export type ZoneForecastResponse = {
  zoneId: number;
  vehicle: "2w" | "4w";
  capacity: number;
  /** Basis of the live reading the forecast starts from */
  basis: Availability["basis"];
  at: string;
  points: ForecastPoint[];
};

export type AreaForecastItem = {
  zoneId: number;
  nameEn: string;
  nameHi: string;
  nameMr: string;
  areaId: string;
  occupancy: number;
  status: ZoneStatus;
  freeSpots: number;
  capacity: number;
};

export type AreaForecastResponse = {
  areaId: string | null;
  inMin: number;
  vehicle: "2w" | "4w";
  at: string;
  /** The moment the prediction is for */
  forTime: string;
  zones: AreaForecastItem[];
};
