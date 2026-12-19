import { statusFromOccupancy, type ZoneStatus } from "@/lib/availability";
import type { CameraKind } from "@/lib/types";

/** What the on-device model found, in normalised frame coordinates (0..1). */
export type DetectionKind = "car" | "bike" | "person";
export type Detection = { kind: DetectionKind; x: number; y: number; w: number; h: number; score: number; counted: boolean };

/** The parking strip the user marked on the frame, normalised 0..1. */
export type Strip = { x: number; y: number; w: number; h: number };
export const FULL_STRIP: Strip = { x: 0, y: 0, w: 1, h: 1 };

/** A two-wheeler takes roughly a third of a car space. */
export const TWO_WHEELER_SHARE = 0.35;
/** How often a reading is sent (ms) and the server's minimum gap. */
export const SEND_EVERY_MS = 30_000;
export const MIN_GAP_MS = 10_000;

/** COCO labels the model knows, mapped to what we count. */
export const CATEGORY_KIND: Record<string, DetectionKind> = {
  car: "car",
  truck: "car",
  bus: "car",
  motorcycle: "bike",
  bicycle: "bike",
  person: "person",
};
export const CATEGORY_ALLOWLIST = Object.keys(CATEGORY_KIND);

/** A vehicle is "in the strip" when the middle of its bottom edge (where it touches the road) is inside. */
export function inStrip(d: { x: number; y: number; w: number; h: number }, s: Strip) {
  const cx = d.x + d.w / 2;
  const by = d.y + d.h;
  return cx >= s.x && cx <= s.x + s.w && by >= s.y && by <= s.y + s.h;
}

function iou(a: Detection, b: Detection) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}

/** Drop duplicate vehicle boxes (the model sometimes calls one vehicle both "car" and "truck"). */
export function dedupe(list: Detection[]): Detection[] {
  const sorted = [...list].sort((a, b) => b.score - a.score);
  const kept: Detection[] = [];
  for (const d of sorted) {
    if (d.kind !== "person" && kept.some((k) => k.kind !== "person" && iou(k, d) > 0.55)) continue;
    kept.push(d);
  }
  return kept;
}

export type FrameCount = { cars: number; twoWheelers: number; scores: number[] };

export function countFrame(list: Detection[]): FrameCount {
  let cars = 0;
  let twoWheelers = 0;
  const scores: number[] = [];
  for (const d of list) {
    if (!d.counted) continue;
    if (d.kind === "car") cars++;
    else if (d.kind === "bike") twoWheelers++;
    else continue;
    scores.push(d.score);
  }
  return { cars, twoWheelers, scores };
}

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

export function occupancyOf(cars: number, twoWheelers: number, spots: number) {
  if (spots <= 0) return 1;
  return Math.min(1, (cars + TWO_WHEELER_SHARE * twoWheelers) / spots);
}

export function freeSpotsOf(cars: number, twoWheelers: number, spots: number) {
  return Math.max(0, Math.round(spots * (1 - occupancyOf(cars, twoWheelers, spots))));
}

export function statusOf(cars: number, twoWheelers: number, spots: number): ZoneStatus {
  return statusFromOccupancy(occupancyOf(cars, twoWheelers, spots));
}

/** The exact JSON body a camera node sends. Nothing else leaves the device. */
export type ReadingBody = { cars: number; twoWheelers: number; spotsInView: number; confidence: number; frames: number };

// ---------------------------------------------------------------------------
// Saved node (localStorage) so a reload resumes counting.
// ---------------------------------------------------------------------------

export type SavedCamera = {
  id: number;
  key: string;
  zoneId: number;
  areaId: string;
  zoneNameEn: string;
  zoneNameHi: string;
  zoneNameMr: string;
  name: string;
  kind: CameraKind;
  spotsInView: number;
};

const CAMERA_KEY = "gp.camera";
const STRIP_KEY = "gp.camera.strip";

export function loadCamera(): SavedCamera | null {
  try {
    const raw = window.localStorage.getItem(CAMERA_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as SavedCamera;
    return typeof v?.id === "number" && typeof v?.key === "string" ? v : null;
  } catch {
    return null;
  }
}

export function saveCamera(c: SavedCamera | null) {
  try {
    if (c) window.localStorage.setItem(CAMERA_KEY, JSON.stringify(c));
    else window.localStorage.removeItem(CAMERA_KEY);
  } catch {
    /* storage full or blocked: the node still works for this session */
  }
}

export function loadStrip(): Strip {
  try {
    const raw = window.localStorage.getItem(STRIP_KEY);
    if (!raw) return FULL_STRIP;
    const s = JSON.parse(raw) as Strip;
    if ([s.x, s.y, s.w, s.h].every((n) => typeof n === "number" && n >= 0 && n <= 1) && s.w > 0.02 && s.h > 0.02) return s;
  } catch {
    /* fall through */
  }
  return FULL_STRIP;
}

export function saveStrip(s: Strip) {
  try {
    window.localStorage.setItem(STRIP_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
