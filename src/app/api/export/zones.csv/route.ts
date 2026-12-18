import { and, eq, gte, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import { getZonesWithAvailability } from "@/lib/server/queries";
import { csvResponse, istDate, istStamp, toCsv } from "@/lib/platform/csv";

/**
 * GET /api/export/zones.csv -> every active lane with capacity, live status for cars and
 * two-wheelers, reports in the last 7 days, open resident flags and NMC verification.
 */
export async function GET() {
  await connection();
  const now = new Date();
  const since = new Date(now.getTime() - 7 * 86400000);

  const [cars, bikes, areas, reportCounts, flagCounts] = await Promise.all([
    getZonesWithAvailability({ vehicle: "4w", now }),
    getZonesWithAvailability({ vehicle: "2w", now }),
    db.select({ id: schema.areas.id, nameEn: schema.areas.nameEn }).from(schema.areas),
    db
      .select({ zoneId: schema.reports.zoneId, n: sql<number>`count(*)::int`, simulated: sql<number>`count(*) filter (where ${schema.reports.simulated})::int` })
      .from(schema.reports)
      .where(gte(schema.reports.createdAt, since))
      .groupBy(schema.reports.zoneId),
    db
      .select({ zoneId: schema.flags.zoneId, n: sql<number>`count(*)::int` })
      .from(schema.flags)
      .where(and(eq(schema.flags.status, "open")))
      .groupBy(schema.flags.zoneId),
  ]);

  const areaName = new Map(areas.map((a) => [a.id, a.nameEn]));
  const bikeBy = new Map(bikes.map((z) => [z.id, z.availability]));
  const reportsBy = new Map(reportCounts.map((r) => [r.zoneId, r]));
  const flagsBy = new Map(flagCounts.map((f) => [f.zoneId, f.n]));

  const header = [
    "zone_id",
    "zone",
    "zone_hi",
    "zone_mr",
    "area",
    "joins_main_road",
    "length_m",
    "capacity_car",
    "capacity_2w",
    "status_car",
    "occupancy_car_pct",
    "free_spots_car",
    "status_2w",
    "occupancy_2w_pct",
    "free_spots_2w",
    "confidence",
    "last_report_ist",
    "reports_7d",
    "reports_7d_simulated",
    "open_flags",
    "hours",
    "fee_per_hour_rs",
    "verified_by_nmc",
    "has_lane_mitra",
    "lit_at_night",
    "entry_lat",
    "entry_lng",
  ];
  const rows = cars.map((z) => {
    const car = z.availability;
    const bike = bikeBy.get(z.id);
    const rep = reportsBy.get(z.id);
    return [
      z.id,
      z.nameEn,
      z.nameHi,
      z.nameMr,
      areaName.get(z.areaId) ?? z.areaId,
      z.joinsMainRoad,
      z.lengthM,
      z.capacity4w,
      z.capacity2w,
      car.status,
      Math.round(car.occupancy * 100),
      car.freeSpots,
      bike?.status,
      bike ? Math.round(bike.occupancy * 100) : null,
      bike?.freeSpots,
      car.confidence,
      car.lastReportAt ? istStamp(new Date(car.lastReportAt)) : null,
      rep?.n ?? 0,
      rep?.simulated ?? 0,
      flagsBy.get(z.id) ?? 0,
      z.hours,
      z.feePerHour,
      z.verifiedByNmc,
      z.hasMitra,
      z.lit,
      z.entry.lat,
      z.entry.lng,
    ];
  });

  return csvResponse(`gallipark-lanes-${istDate(now)}.csv`, toCsv(header, rows));
}
