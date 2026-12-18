import { and, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { deviceIdSchema, jsonError, parseBody } from "@/lib/server/api";
import { hashDevice } from "@/lib/server/queries";

const body = z.object({
  zoneId: z.number().int().positive(),
  status: z.enum(["free", "filling", "full"]),
  source: z.enum(["driver", "mitra", "qr", "officer"]).default("driver"),
  deviceId: deviceIdSchema,
});

const COOLDOWN_SEC = 60;

/** POST /api/reports -> one-tap Free / Filling / Full. One report per device per zone per minute. */
export async function POST(req: Request) {
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const deviceHash = hashDevice(data.deviceId);
  const since = new Date(Date.now() - COOLDOWN_SEC * 1000);
  const recent = await db
    .select({ id: schema.reports.id })
    .from(schema.reports)
    .where(and(eq(schema.reports.zoneId, data.zoneId), eq(schema.reports.deviceHash, deviceHash), gte(schema.reports.createdAt, since)))
    .limit(1);
  if (recent.length) return jsonError("Thanks! You already reported this lane a moment ago.", 429);

  const [zone] = await db.select({ id: schema.zones.id }).from(schema.zones).where(eq(schema.zones.id, data.zoneId)).limit(1);
  if (!zone) return jsonError("Zone not found", 404);

  const [row] = await db
    .insert(schema.reports)
    .values({ zoneId: data.zoneId, status: data.status, source: data.source, deviceHash })
    .returning({ id: schema.reports.id, createdAt: schema.reports.createdAt });
  return Response.json({ ok: true, report: row }, { status: 201 });
}
