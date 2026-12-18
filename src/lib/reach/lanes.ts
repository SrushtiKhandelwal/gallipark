// Pure helpers shared by the signboard, the bot and Lane Mitra (client and server safe).
import type { ZoneStatus } from "@/lib/availability";
import { walkMinutes } from "@/lib/geo";
import type { ZoneDTO } from "@/lib/types";

/** Compass bearing in degrees (0 = north, clockwise) from a to b. */
export function bearingDeg(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lng - a.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const ARROWS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"] as const;
const DIRS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;
export type Dir = (typeof DIRS)[number];

/** 8-way arrow and compass key for a bearing. */
export function arrowFor(deg: number): { arrow: string; dir: Dir } {
  const i = Math.round(deg / 45) % 8;
  return { arrow: ARROWS[i], dir: DIRS[i] };
}

export type RankedLane = {
  zone: ZoneDTO;
  freeSpots: number;
  walkMin: number;
  arrow: string;
  dir: Dir;
};

/** Lanes with free space, most free spots first, then nearest. */
export function topFreeLanes(zones: ZoneDTO[], centre: { lat: number; lng: number } | null, n = 3): RankedLane[] {
  return zones
    .filter((z) => z.availability.freeSpots > 0 && z.availability.status !== "full")
    .map((zone) => {
      const { arrow, dir } = centre ? arrowFor(bearingDeg(centre, zone.entry)) : { arrow: "↑", dir: "n" as Dir };
      return { zone, freeSpots: zone.availability.freeSpots, walkMin: walkMinutes(zone.distToCentreM), arrow, dir };
    })
    .sort((a, b) => b.freeSpots - a.freeSpots || a.zone.distToCentreM - b.zone.distToCentreM)
    .slice(0, n);
}

/** Lane Mitra counter -> one-tap status (free ≥ 40% of capacity, filling > 10%, else full). */
export function statusFromCount(free: number, capacity: number): ZoneStatus {
  if (capacity <= 0) return free > 0 ? "free" : "full";
  const share = free / capacity;
  if (share >= 0.4) return "free";
  if (share > 0.1) return "filling";
  return "full";
}
