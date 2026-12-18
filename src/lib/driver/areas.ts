import { distanceM, walkMinutes } from "@/lib/geo";
import type { ZoneStatus } from "@/lib/availability";
import type { Lang } from "@/lib/i18n/types";
import type { ZoneDTO } from "@/lib/types";

export const AREA_IDS = ["sitabuldi", "dharampeth", "sadar"] as const;
export type DriverAreaId = (typeof AREA_IDS)[number];

/** Area centres (same as the seeded areas table) so pages can draw before data loads. */
export const AREA_CENTRES: Record<DriverAreaId, { lat: number; lng: number }> = {
  sitabuldi: { lat: 21.1445, lng: 79.086 },
  dharampeth: { lat: 21.1395, lng: 79.064 },
  sadar: { lat: 21.162, lng: 79.079 },
};

export function isAreaId(s: string): s is DriverAreaId {
  return (AREA_IDS as readonly string[]).includes(s);
}

export function nearestArea(p: { lat: number; lng: number }): { id: DriverAreaId; distM: number } {
  let best: { id: DriverAreaId; distM: number } = { id: "sitabuldi", distM: Infinity };
  for (const id of AREA_IDS) {
    const d = distanceM(p, AREA_CENTRES[id]);
    if (d < best.distM) best = { id, distM: d };
  }
  return best;
}

/** Parse "?near=21.14,79.08". */
export function parseNear(s: string | null): { lat: number; lng: number } | null {
  if (!s) return null;
  const [lat, lng] = s.split(",").map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** Walking minutes from a lane to the driver's point (or to the area centre). */
export function laneWalkMin(z: ZoneDTO, near: { lat: number; lng: number } | null) {
  return near ? walkMinutes(distanceM(near, z.entry)) : walkMinutes(z.distToCentreM);
}

const RANK: Record<ZoneStatus, number> = { free: 0, filling: 1, full: 2 };

/** Free first, then filling, then full; within each, shortest walk first. */
export function sortLanes(zones: ZoneDTO[], near: { lat: number; lng: number } | null) {
  return zones
    .map((z) => ({ zone: z, walk: laneWalkMin(z, near) }))
    .sort((a, b) => RANK[a.zone.availability.status] - RANK[b.zone.availability.status] || a.walk - b.walk || b.zone.availability.freeSpots - a.zone.availability.freeSpots);
}

/** Locale for times like "10:42 am", always with Latin digits to match the rest of the UI. */
export function timeLocale(lang: Lang) {
  return `${lang}-IN-u-nu-latn`;
}

export function formatClock(iso: string, lang: Lang) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(timeLocale(lang), { hour: "numeric", minute: "2-digit" });
}
