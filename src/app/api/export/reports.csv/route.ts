import { desc, eq, gte } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import { csvResponse, istDate, istStamp, toCsv } from "@/lib/platform/csv";

/** Hard cap so a big window can't produce a huge download on the free tier. */
const MAX_ROWS = 50000;

/**
 * GET /api/export/reports.csv?days=7 -> every Free / Filling / Full report in the window
 * (1-60 days), newest first. Device ids are never exported; the `simulated` column marks
 * synthetic pilot data.
 */
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const days = Math.min(60, Math.max(1, Number(url.searchParams.get("days")) || 7));
  const now = new Date();
  const since = new Date(now.getTime() - days * 86400000);

  const rows = await db
    .select({
      id: schema.reports.id,
      createdAt: schema.reports.createdAt,
      zoneId: schema.reports.zoneId,
      zone: schema.zones.nameEn,
      areaId: schema.zones.areaId,
      status: schema.reports.status,
      source: schema.reports.source,
      simulated: schema.reports.simulated,
    })
    .from(schema.reports)
    .innerJoin(schema.zones, eq(schema.zones.id, schema.reports.zoneId))
    .where(gte(schema.reports.createdAt, since))
    .orderBy(desc(schema.reports.createdAt))
    .limit(MAX_ROWS);

  const header = ["report_id", "time_ist", "time_utc", "zone_id", "zone", "area", "status", "source", "simulated"];
  const csv = toCsv(
    header,
    rows.map((r) => [r.id, istStamp(r.createdAt), r.createdAt.toISOString(), r.zoneId, r.zone, r.areaId, r.status, r.source, r.simulated]),
  );
  return csvResponse(`gallipark-reports-${days}d-${istDate(now)}.csv`, csv);
}
