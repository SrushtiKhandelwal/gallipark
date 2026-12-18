import { gte, inArray } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import { detectConflicts, deviceReputation } from "@/lib/platform/trust";

/**
 * GET /api/flags/conflicts?hours=3 -> lanes where different devices recently reported
 * opposite statuses (Free vs Full within 5 min), plus a quick reputation summary.
 * See src/lib/platform/trust.ts for the rules.
 */
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const hours = Math.min(72, Math.max(1, Number(url.searchParams.get("hours")) || 3));
  const now = new Date();
  const since = new Date(now.getTime() - hours * 3600000);

  const reports = await db
    .select({
      zoneId: schema.reports.zoneId,
      status: schema.reports.status,
      source: schema.reports.source,
      deviceHash: schema.reports.deviceHash,
      createdAt: schema.reports.createdAt,
    })
    .from(schema.reports)
    .where(gte(schema.reports.createdAt, since));

  const conflicts = detectConflicts(reports);
  const reputation = [...deviceReputation(reports).values()];
  const ids = conflicts.map((c) => c.zoneId);
  const zones = ids.length
    ? await db
        .select({ id: schema.zones.id, nameEn: schema.zones.nameEn, nameHi: schema.zones.nameHi, nameMr: schema.zones.nameMr, areaId: schema.zones.areaId })
        .from(schema.zones)
        .where(inArray(schema.zones.id, ids))
    : [];
  const byId = new Map(zones.map((z) => [z.id, z]));

  return Response.json({
    at: now.toISOString(),
    hours,
    reportsChecked: reports.length,
    conflicts: conflicts.map((c) => ({ ...c, zone: byId.get(c.zoneId) ?? null })),
    reputation: {
      devices: reputation.length,
      // Devices compared at least 3 times that mostly disagree with everyone else.
      lowTrust: reputation.filter((r) => r.compared >= 3 && r.score < 0.35).length,
      averageScore: reputation.length ? Math.round((reputation.reduce((s, r) => s + r.score, 0) / reputation.length) * 100) / 100 : null,
    },
  });
}
