import { and, eq, gte, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import type { LeaderboardResponse } from "@/lib/platform/leaderboard";

/**
 * GET /api/leaderboard?days=7 -> Lane Mitras ranked by updates sent in the last N days.
 * Reports don't store which Mitra sent them, so Mitra-source reports are credited to the
 * Mitra(s) of that lane (the pilot has one Mitra per lane).
 */
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const days = Math.min(30, Math.max(1, Number(url.searchParams.get("days")) || 7));
  const now = new Date();
  const since = new Date(now.getTime() - days * 86400000);

  const [mitras, perZone] = await Promise.all([
    db
      .select({
        id: schema.mitras.id,
        name: schema.mitras.name,
        shopName: schema.mitras.shopName,
        trust: schema.mitras.trust,
        since: schema.mitras.createdAt,
        zoneId: schema.mitras.zoneId,
        nameEn: schema.zones.nameEn,
        nameHi: schema.zones.nameHi,
        nameMr: schema.zones.nameMr,
        areaId: schema.zones.areaId,
      })
      .from(schema.mitras)
      .innerJoin(schema.zones, eq(schema.zones.id, schema.mitras.zoneId)),
    db
      .select({
        zoneId: schema.reports.zoneId,
        n: sql<number>`count(*)::int`,
        // Distinct IST days with at least one update: rewards steady help over one burst.
        activeDays: sql<number>`count(distinct (${schema.reports.createdAt} at time zone 'Asia/Kolkata')::date)::int`,
        last: sql<string | null>`max(${schema.reports.createdAt})`,
        simulated: sql<number>`count(*) filter (where ${schema.reports.simulated})::int`,
      })
      .from(schema.reports)
      .where(and(eq(schema.reports.source, "mitra"), gte(schema.reports.createdAt, since)))
      .groupBy(schema.reports.zoneId),
  ]);

  const stats = new Map(perZone.map((p) => [p.zoneId, p]));
  const rows = mitras
    .map((m) => {
      const s = stats.get(m.zoneId);
      return {
        mitraId: m.id,
        name: m.name,
        shopName: m.shopName,
        trust: m.trust,
        since: m.since.toISOString(),
        zone: { id: m.zoneId, nameEn: m.nameEn, nameHi: m.nameHi, nameMr: m.nameMr, areaId: m.areaId },
        reports: s?.n ?? 0,
        // A rolling N-day window touches N+1 calendar days; cap so it never reads "8 of 7 days".
        activeDays: Math.min(days, s?.activeDays ?? 0),
        lastReportAt: s?.last ? new Date(s.last).toISOString() : null,
        simulatedReports: s?.simulated ?? 0,
      };
    })
    .sort((a, b) => b.reports - a.reports || b.activeDays - a.activeDays || a.name.localeCompare(b.name));

  // Competition ranking: equal counts share a rank (1, 2, 2, 4).
  let rank = 0;
  const ranked = rows.map((r, i) => {
    if (i === 0 || r.reports !== rows[i - 1].reports) rank = i + 1;
    return { rank, ...r };
  });

  const body: LeaderboardResponse = {
    days,
    at: now.toISOString(),
    totalReports: ranked.reduce((s, r) => s + r.reports, 0),
    includesSimulated: ranked.some((r) => r.simulatedReports > 0),
    mitras: ranked,
  };
  return Response.json(body);
}
