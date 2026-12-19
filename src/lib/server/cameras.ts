import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { predictedOccupancy, statusFromOccupancy } from "@/lib/availability";
import type { CameraDTO, CameraKind, CameraReadingDTO, CameraStats, ZoneCamera } from "@/lib/types";

// Camera nodes: the most trusted source. A node counts vehicles on its own device and sends
// only numbers. Each reading is stored in camera_readings AND as a "camera" report, so the
// availability engine, exports and the city dashboard pick it up like any other source.

/** A node is "online" if it sent a reading within this many minutes. */
export const CAMERA_ONLINE_MIN = 3;
/** Minimum gap between two readings from one node. */
export const CAMERA_MIN_GAP_SEC = 10;
/** A two-wheeler takes about a third of a car space. */
export const TWO_WHEELER_SPACE = 0.35;

export function hashKey(key: string) {
  return createHash("sha256").update(`gallipark-cam:${key}`).digest("hex");
}

export function cameraOccupancy(cars: number, twoWheelers: number, spotsInView: number) {
  if (spotsInView <= 0) return 1;
  return Math.min(1, Math.max(0, (cars + TWO_WHEELER_SPACE * twoWheelers) / spotsInView));
}

/** Midnight today in Nagpur, as a Date. */
function istMidnight(now: Date) {
  const ist = new Date(now.getTime() + 5.5 * 3600000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 5.5 * 3600000);
}

type ReadingRow = typeof schema.cameraReadings.$inferSelect;

function toReading(r: Pick<ReadingRow, "createdAt" | "cars" | "twoWheelers" | "occupancy" | "confidence">): CameraReadingDTO {
  return {
    at: r.createdAt.toISOString(),
    cars: r.cars,
    twoWheelers: r.twoWheelers,
    vehicles: r.cars + r.twoWheelers,
    occupancy: Math.round(r.occupancy * 100) / 100,
    confidence: Math.round(r.confidence * 100) / 100,
  };
}

/** Latest reading per camera. */
async function latestReadings(cameraIds: number[]) {
  if (!cameraIds.length) return new Map<number, ReadingRow>();
  const rows = await db
    .selectDistinctOn([schema.cameraReadings.cameraId])
    .from(schema.cameraReadings)
    .where(inArray(schema.cameraReadings.cameraId, cameraIds))
    .orderBy(schema.cameraReadings.cameraId, desc(schema.cameraReadings.createdAt));
  return new Map(rows.map((r) => [r.cameraId, r]));
}

const cameraCols = {
  id: schema.cameras.id,
  zoneId: schema.cameras.zoneId,
  name: schema.cameras.name,
  kind: schema.cameras.kind,
  host: schema.cameras.host,
  spotsInView: schema.cameras.spotsInView,
  lastSeenAt: schema.cameras.lastSeenAt,
  simulated: schema.cameras.simulated,
  areaId: schema.zones.areaId,
  zoneNameEn: schema.zones.nameEn,
  zoneNameHi: schema.zones.nameHi,
  zoneNameMr: schema.zones.nameMr,
  lat: schema.zones.entryLat,
  lng: schema.zones.entryLng,
};

function isOnline(lastSeenAt: Date | null, now: Date) {
  return !!lastSeenAt && now.getTime() - lastSeenAt.getTime() <= CAMERA_ONLINE_MIN * 60000;
}

/** All cameras (or one), newest-seen first, with their latest numbers. */
export async function getCameras(now: Date, opts: { id?: number } = {}): Promise<CameraDTO[]> {
  const cams = await db
    .select(cameraCols)
    .from(schema.cameras)
    .innerJoin(schema.zones, eq(schema.zones.id, schema.cameras.zoneId))
    .where(opts.id ? eq(schema.cameras.id, opts.id) : undefined)
    .orderBy(desc(schema.cameras.lastSeenAt), schema.cameras.id);
  if (!cams.length) return [];
  const ids = cams.map((c) => c.id);
  const [latest, today] = await Promise.all([
    latestReadings(ids),
    db
      .select({ cameraId: schema.cameraReadings.cameraId, n: sql<number>`count(*)::int` })
      .from(schema.cameraReadings)
      .where(and(inArray(schema.cameraReadings.cameraId, ids), gte(schema.cameraReadings.createdAt, istMidnight(now))))
      .groupBy(schema.cameraReadings.cameraId),
  ]);
  const todayBy = new Map(today.map((t) => [t.cameraId, t.n]));
  return cams.map((c) => {
    const last = latest.get(c.id);
    return {
      id: c.id,
      zoneId: c.zoneId,
      areaId: c.areaId,
      zoneNameEn: c.zoneNameEn,
      zoneNameHi: c.zoneNameHi,
      zoneNameMr: c.zoneNameMr,
      name: c.name,
      kind: c.kind,
      host: c.host,
      spotsInView: c.spotsInView,
      lat: c.lat,
      lng: c.lng,
      online: isOnline(c.lastSeenAt, now),
      lastSeenAt: c.lastSeenAt ? c.lastSeenAt.toISOString() : null,
      last: last ? toReading(last) : null,
      readingsToday: todayBy.get(c.id) ?? 0,
      simulated: c.simulated,
    };
  });
}

export async function getCameraStats(cams: CameraDTO[], now: Date): Promise<CameraStats> {
  const [zones, payload] = await Promise.all([
    db.select({ id: schema.zones.id, cap: schema.zones.capacity4w }).from(schema.zones).where(eq(schema.zones.active, true)),
    db
      .select({ avg: sql<number>`coalesce(avg(nullif(${schema.cameraReadings.payloadBytes}, 0)), 0)::float` })
      .from(schema.cameraReadings)
      .where(gte(schema.cameraReadings.createdAt, istMidnight(now))),
  ]);
  const capTotal = zones.reduce((s, z) => s + z.cap, 0);
  const covered = new Map<number, number>();
  for (const c of cams) covered.set(c.zoneId, Math.max(covered.get(c.zoneId) ?? 0, c.spotsInView));
  const capById = new Map(zones.map((z) => [z.id, z.cap]));
  let capCovered = 0;
  for (const [zoneId, spots] of covered) capCovered += Math.min(spots, capById.get(zoneId) ?? spots);
  return {
    total: cams.length,
    online: cams.filter((c) => c.online).length,
    lanesCovered: covered.size,
    lanesTotal: zones.length,
    capacityCovered: capTotal ? Math.round((capCovered / capTotal) * 100) / 100 : 0,
    readingsToday: cams.reduce((s, c) => s + c.readingsToday, 0),
    avgPayloadBytes: Math.round(payload[0]?.avg || 74),
    videoBytesSent: 0,
  };
}

/** Last N readings of one camera, oldest first. */
export async function getCameraReadings(cameraId: number, limit = 60): Promise<CameraReadingDTO[]> {
  const rows = await db
    .select()
    .from(schema.cameraReadings)
    .where(eq(schema.cameraReadings.cameraId, cameraId))
    .orderBy(desc(schema.cameraReadings.createdAt))
    .limit(limit);
  return rows.reverse().map(toReading);
}

/** Camera per lane (the most recently seen one), for ZoneDTO.camera. */
export async function getZoneCameras(zoneIds: number[], now: Date): Promise<Map<number, ZoneCamera>> {
  const out = new Map<number, ZoneCamera>();
  if (!zoneIds.length) return out;
  const cams = await db
    .select({ id: schema.cameras.id, zoneId: schema.cameras.zoneId, name: schema.cameras.name, kind: schema.cameras.kind, host: schema.cameras.host, spotsInView: schema.cameras.spotsInView, lastSeenAt: schema.cameras.lastSeenAt })
    .from(schema.cameras)
    .where(inArray(schema.cameras.zoneId, zoneIds))
    .orderBy(desc(schema.cameras.lastSeenAt));
  if (!cams.length) return out;
  const pick = new Map<number, (typeof cams)[number]>();
  for (const c of cams) if (!pick.has(c.zoneId)) pick.set(c.zoneId, c);
  const latest = await latestReadings([...pick.values()].map((c) => c.id));
  for (const [zoneId, c] of pick) {
    const r = latest.get(c.id);
    out.set(zoneId, {
      id: c.id,
      name: c.name,
      kind: c.kind,
      host: c.host,
      spotsInView: c.spotsInView,
      online: isOnline(c.lastSeenAt, now),
      lastSeenAt: c.lastSeenAt ? c.lastSeenAt.toISOString() : null,
      vehicles: r ? r.cars + r.twoWheelers : null,
      occupancy: r ? Math.round(r.occupancy * 100) / 100 : null,
    });
  }
  return out;
}

export async function registerCamera(input: { zoneId: number; name: string; kind: CameraKind; host?: string | null; spotsInView: number }) {
  const key = randomBytes(18).toString("base64url");
  const [row] = await db
    .insert(schema.cameras)
    .values({ zoneId: input.zoneId, name: input.name, kind: input.kind, host: input.host ?? null, spotsInView: input.spotsInView, keyHash: hashKey(key) })
    .returning({ id: schema.cameras.id });
  return { id: row.id, key };
}

export async function getCameraAuth(id: number) {
  const [c] = await db
    .select({ id: schema.cameras.id, zoneId: schema.cameras.zoneId, keyHash: schema.cameras.keyHash, spotsInView: schema.cameras.spotsInView, lastSeenAt: schema.cameras.lastSeenAt })
    .from(schema.cameras)
    .where(eq(schema.cameras.id, id))
    .limit(1);
  return c ?? null;
}

/** Store one reading: camera_readings + a "camera" report for the engine. */
export async function insertReading(input: {
  cameraId: number;
  zoneId: number;
  cars: number;
  twoWheelers: number;
  spotsInView: number;
  confidence: number;
  frames: number;
  payloadBytes: number;
  simulated?: boolean;
  at?: Date;
}) {
  const at = input.at ?? new Date();
  const occupancy = cameraOccupancy(input.cars, input.twoWheelers, input.spotsInView);
  const status = statusFromOccupancy(occupancy);
  const simulated = input.simulated ?? false;
  const [row] = await db
    .insert(schema.cameraReadings)
    .values({ cameraId: input.cameraId, zoneId: input.zoneId, cars: input.cars, twoWheelers: input.twoWheelers, spotsInView: input.spotsInView, occupancy, confidence: input.confidence, frames: input.frames, payloadBytes: input.payloadBytes, simulated, createdAt: at })
    .returning();
  await Promise.all([
    db.insert(schema.reports).values({ zoneId: input.zoneId, status, source: "camera", deviceHash: `cam-${input.cameraId}`, occupancy, simulated, createdAt: at }),
    db.update(schema.cameras).set({ lastSeenAt: at, spotsInView: input.spotsInView }).where(eq(schema.cameras.id, input.cameraId)),
  ]);
  return { reading: toReading(row), status };
}

// ---------------------------------------------------------------------------
// Simulated pilot cameras. The seeded network is flagged simulated=true; to keep the demo
// alive they "send" a fresh reading (following the lane's time-of-day pattern) whenever the
// app is used and their last one is over a minute old. Real nodes are never touched.
// ---------------------------------------------------------------------------

const SIM_GAP_MS = 60000;
let lastSimCheck = 0;

function noise(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function simulatedCounts(cam: { id: number; zoneId: number; spotsInView: number; distToCentreM: number }, at: Date) {
  const minute = Math.floor(at.getTime() / 60000);
  const occ = Math.min(0.99, Math.max(0.02, predictedOccupancy({ id: cam.zoneId, distToMainM: cam.distToCentreM }, at) + (noise(minute + cam.id * 7) - 0.5) * 0.25));
  const carSpaces = occ * cam.spotsInView;
  const twoWheelers = Math.round(carSpaces * 0.9 * noise(minute * 3 + cam.id));
  const cars = Math.max(0, Math.round(carSpaces - twoWheelers * TWO_WHEELER_SPACE));
  return { cars, twoWheelers, confidence: 0.62 + noise(minute + cam.id) * 0.25 };
}

export async function keepSimulatedCamerasAlive(now: Date) {
  if (now.getTime() - lastSimCheck < 20000) return;
  lastSimCheck = now.getTime();
  const stale = await db
    .select({ id: schema.cameras.id, zoneId: schema.cameras.zoneId, spotsInView: schema.cameras.spotsInView, lastSeenAt: schema.cameras.lastSeenAt, distToCentreM: schema.zones.distToCentreM })
    .from(schema.cameras)
    .innerJoin(schema.zones, eq(schema.zones.id, schema.cameras.zoneId))
    .where(and(eq(schema.cameras.simulated, true), sql`(${schema.cameras.lastSeenAt} is null or ${schema.cameras.lastSeenAt} < ${new Date(now.getTime() - SIM_GAP_MS)})`));
  if (!stale.length) return;
  await Promise.all(
    stale.map((c) => {
      const { cars, twoWheelers, confidence } = simulatedCounts(c, now);
      return insertReading({ cameraId: c.id, zoneId: c.zoneId, cars, twoWheelers, spotsInView: c.spotsInView, confidence, frames: 60, payloadBytes: 70 + (c.id % 9), simulated: true, at: now });
    }),
  );
}
