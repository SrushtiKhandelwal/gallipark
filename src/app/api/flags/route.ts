import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { connection } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { deviceIdSchema, jsonError, parseBody } from "@/lib/server/api";
import { hashDevice } from "@/lib/server/queries";
import { FLAG_KINDS, FLAG_STATUSES, type FlagDTO, type FlagsResponse } from "@/lib/platform/flags";

const body = z.object({
  zoneId: z.number().int().positive(),
  kind: z.enum(FLAG_KINDS),
  note: z
    .string()
    .trim()
    .max(280)
    .optional()
    .transform((v) => (v ? v : undefined)),
  deviceId: deviceIdSchema,
});

/** Max flags per device per hour (anti-spam; flags are anonymous). */
const MAX_PER_HOUR = 3;

/** POST /api/flags {zoneId, kind, note?, deviceId} -> a resident flag for NMC review. */
export async function POST(req: Request) {
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const deviceHash = hashDevice(data.deviceId);

  const since = new Date(Date.now() - 3600000);
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.flags)
    .where(and(eq(schema.flags.deviceHash, deviceHash), gte(schema.flags.createdAt, since)));
  if (n >= MAX_PER_HOUR) return jsonError("You've sent a few flags already. Please try again in an hour.", 429);

  const [zone] = await db.select({ id: schema.zones.id }).from(schema.zones).where(eq(schema.zones.id, data.zoneId)).limit(1);
  if (!zone) return jsonError("Zone not found", 404);

  const [row] = await db
    .insert(schema.flags)
    .values({ zoneId: data.zoneId, kind: data.kind, note: data.note ?? null, deviceHash })
    .returning({ id: schema.flags.id, createdAt: schema.flags.createdAt });
  return Response.json({ ok: true, flag: row }, { status: 201 });
}

/**
 * GET /api/flags?status=open&limit=50 -> flags for the NMC review queue (newest first),
 * with lane names and per-status counts. status=all returns every status.
 */
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const statusParam = url.searchParams.get("status") ?? "open";
  const status = (FLAG_STATUSES as readonly string[]).includes(statusParam) ? (statusParam as (typeof FLAG_STATUSES)[number]) : null;
  if (!status && statusParam !== "all") return jsonError("status must be open, reviewed, dismissed or all");
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 50));

  const [rows, counts] = await Promise.all([
    db
      .select({
        id: schema.flags.id,
        zoneId: schema.flags.zoneId,
        kind: schema.flags.kind,
        note: schema.flags.note,
        status: schema.flags.status,
        createdAt: schema.flags.createdAt,
        reviewedAt: schema.flags.reviewedAt,
        nameEn: schema.zones.nameEn,
        nameHi: schema.zones.nameHi,
        nameMr: schema.zones.nameMr,
        areaId: schema.zones.areaId,
        // How many other open flags this lane has (repeat complaints matter more).
        laneOpen: sql<number>`(select count(*)::int from ${schema.flags} f2 where f2.zone_id = ${schema.flags.zoneId} and f2.status = 'open')`,
      })
      .from(schema.flags)
      .innerJoin(schema.zones, eq(schema.zones.id, schema.flags.zoneId))
      .where(status ? eq(schema.flags.status, status) : undefined)
      .orderBy(desc(schema.flags.createdAt))
      .limit(limit),
    db.select({ status: schema.flags.status, n: count() }).from(schema.flags).groupBy(schema.flags.status),
  ]);

  const flags: FlagDTO[] = rows.map((r) => ({
    id: r.id,
    zoneId: r.zoneId,
    zone: { nameEn: r.nameEn, nameHi: r.nameHi, nameMr: r.nameMr, areaId: r.areaId },
    kind: r.kind,
    note: r.note,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    laneOpenFlags: r.laneOpen,
  }));
  const res: FlagsResponse = {
    flags,
    counts: { open: 0, reviewed: 0, dismissed: 0, ...Object.fromEntries(counts.map((c) => [c.status, c.n])) },
  };
  return Response.json(res);
}
