import { and, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { statusFromOccupancy } from "@/lib/availability";
import { deviceIdSchema, jsonError, parseBody } from "@/lib/server/api";
import { hashDevice } from "@/lib/server/queries";

const body = z.object({
  zoneId: z.number().int().positive(),
  /** One-tap status. Optional when freeSpots is given (then derived from the count). */
  status: z.enum(["free", "filling", "full"]).optional(),
  source: z.enum(["driver", "mitra", "qr", "officer"]).default("driver"),
  /** Exact free spots counted (Lane Mitra counter). */
  freeSpots: z.number().int().min(0).max(1000).optional(),
  /** Which capacity freeSpots refers to. */
  vehicle: z.enum(["2w", "4w"]).default("4w"),
  deviceId: deviceIdSchema,
});

const COOLDOWN_SEC = 60;

/**
 * POST /api/reports -> one-tap Free / Filling / Full, or an exact free-spot count.
 * One report per device per zone per minute.
 */
export async function POST(req: Request) {
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  if (!data.status && data.freeSpots == null) return jsonError("Send a status or freeSpots");

  const deviceHash = hashDevice(data.deviceId);
  const since = new Date(Date.now() - COOLDOWN_SEC * 1000);
  const recent = await db
    .select({ id: schema.reports.id })
    .from(schema.reports)
    .where(and(eq(schema.reports.zoneId, data.zoneId), eq(schema.reports.deviceHash, deviceHash), gte(schema.reports.createdAt, since)))
    .limit(1);
  if (recent.length) return jsonError("Thanks! You already reported this lane a moment ago.", 429);

  const [zone] = await db
    .select({ id: schema.zones.id, capacity2w: schema.zones.capacity2w, capacity4w: schema.zones.capacity4w })
    .from(schema.zones)
    .where(eq(schema.zones.id, data.zoneId))
    .limit(1);
  if (!zone) return jsonError("Zone not found", 404);

  let occupancy: number | null = null;
  let status = data.status;
  if (data.freeSpots != null) {
    const capacity = data.vehicle === "2w" ? zone.capacity2w : zone.capacity4w;
    if (capacity > 0) {
      occupancy = Math.min(1, Math.max(0, 1 - Math.min(data.freeSpots, capacity) / capacity));
      status ??= statusFromOccupancy(occupancy);
    }
  }
  if (!status) return jsonError("This lane has no capacity set for that vehicle");

  const [row] = await db
    .insert(schema.reports)
    .values({ zoneId: data.zoneId, status, source: data.source, deviceHash, occupancy })
    .returning({ id: schema.reports.id, createdAt: schema.reports.createdAt, status: schema.reports.status });
  return Response.json({ ok: true, report: row }, { status: 201 });
}
