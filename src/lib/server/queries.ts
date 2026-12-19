import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { computeAvailability, REPORT_WINDOW_MIN, type ReportInput } from "@/lib/availability";
import { deviceReputation } from "@/lib/platform/trust";
import { getZoneCameras, keepSimulatedCamerasAlive } from "@/lib/server/cameras";
import type { Vehicle, ZoneDTO } from "@/lib/types";

export type { Vehicle, ZoneDTO };

export type AreaDTO = typeof schema.areas.$inferSelect;

const OPEN_CHECKIN_MAX_HOURS = 4;

export function hashDevice(deviceId: string): string {
  return createHash("sha256").update(`gallipark:${deviceId}`).digest("hex").slice(0, 32);
}

export async function getAreas(): Promise<AreaDTO[]> {
  return db.select().from(schema.areas).orderBy(schema.areas.nameEn);
}

/** Zones (optionally for one area) with live availability for the chosen vehicle. */
export async function getZonesWithAvailability(opts: { areaId?: string; ids?: number[]; vehicle: Vehicle; now: Date }): Promise<ZoneDTO[]> {
  const { areaId, ids, vehicle, now } = opts;
  const where = and(
    eq(schema.zones.active, true),
    areaId ? eq(schema.zones.areaId, areaId) : undefined,
    ids?.length ? inArray(schema.zones.id, ids) : undefined,
  );
  await keepSimulatedCamerasAlive(now);
  const zones = await db.select().from(schema.zones).where(where).orderBy(schema.zones.distToCentreM);
  if (!zones.length) return [];
  const zoneIds = zones.map((z) => z.id);

  const since = new Date(now.getTime() - REPORT_WINDOW_MIN * 60000);
  const checkinSince = new Date(now.getTime() - OPEN_CHECKIN_MAX_HOURS * 3600000);
  const [reports, open, mitraRows, cameraBy] = await Promise.all([
    db
      .select({
        zoneId: schema.reports.zoneId,
        status: schema.reports.status,
        source: schema.reports.source,
        createdAt: schema.reports.createdAt,
        occupancy: schema.reports.occupancy,
        deviceHash: schema.reports.deviceHash,
      })
      .from(schema.reports)
      .where(and(inArray(schema.reports.zoneId, zoneIds), gte(schema.reports.createdAt, since))),
    db
      .select({ zoneId: schema.checkins.zoneId, n: sql<number>`count(*)::int` })
      .from(schema.checkins)
      .where(and(inArray(schema.checkins.zoneId, zoneIds), eq(schema.checkins.vehicle, vehicle), isNull(schema.checkins.leftAt), gte(schema.checkins.parkedAt, checkinSince)))
      .groupBy(schema.checkins.zoneId),
    db.selectDistinct({ zoneId: schema.mitras.zoneId }).from(schema.mitras).where(inArray(schema.mitras.zoneId, zoneIds)),
    getZoneCameras(zoneIds, now),
  ]);

  // Reporter reputation: crowd reports (driver / QR) from phones that usually disagree with
  // other phones on the same lane count for less (0.5x..1.5x). Needs >= 3 comparisons to kick in.
  // Lane Mitras and officers are already known people, so they keep their fixed trust.
  const reputation = deviceReputation(reports);
  const byZone = new Map<number, ReportInput[]>();
  for (const r of reports) {
    const rep = reputation.get(r.deviceHash);
    const crowd = r.source === "driver" || r.source === "qr";
    const trust = crowd && rep && rep.compared >= 3 ? rep.trustMultiplier : 1;
    const list = byZone.get(r.zoneId) ?? [];
    list.push({ status: r.status, source: r.source, createdAt: r.createdAt, occupancy: r.occupancy, trust });
    byZone.set(r.zoneId, list);
  }
  const openBy = new Map(open.map((o) => [o.zoneId, o.n]));
  const mitraSet = new Set(mitraRows.map((m) => m.zoneId));

  return zones.map((z) => {
    const capacity = vehicle === "2w" ? z.capacity2w : z.capacity4w;
    return {
      id: z.id,
      areaId: z.areaId,
      nameEn: z.nameEn,
      nameHi: z.nameHi,
      nameMr: z.nameMr,
      landmark: z.landmark,
      geometry: z.geometry,
      entry: { lat: z.entryLat, lng: z.entryLng },
      joinsMainRoad: z.joinsMainRoad,
      lengthM: z.lengthM,
      distToCentreM: z.distToCentreM,
      capacity2w: z.capacity2w,
      capacity4w: z.capacity4w,
      hours: z.hours,
      feePerHour: z.feePerHour,
      rules: z.rules,
      verifiedByNmc: z.verifiedByNmc,
      lit: z.lit,
      watched: z.watched,
      hasMitra: mitraSet.has(z.id),
      camera: cameraBy.get(z.id) ?? null,
      availability: computeAvailability({
        zone: { id: z.id, distToMainM: z.distToCentreM },
        capacity,
        reports: byZone.get(z.id) ?? [],
        openCheckins: openBy.get(z.id) ?? 0,
        now,
      }),
    };
  });
}

/** Last few people reports on a zone (for the "recent activity" list). Camera counts are shown via ZoneDTO.camera instead. */
export async function getRecentReports(zoneId: number, limit = 8) {
  return db
    .select({ status: schema.reports.status, source: schema.reports.source, createdAt: schema.reports.createdAt })
    .from(schema.reports)
    .where(and(eq(schema.reports.zoneId, zoneId), ne(schema.reports.source, "camera")))
    .orderBy(desc(schema.reports.createdAt))
    .limit(limit);
}

export async function getMitra(zoneId: number) {
  const [m] = await db.select({ name: schema.mitras.name, shopName: schema.mitras.shopName }).from(schema.mitras).where(eq(schema.mitras.zoneId, zoneId)).limit(1);
  return m ?? null;
}
