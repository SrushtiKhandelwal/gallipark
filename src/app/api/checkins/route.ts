import { and, eq, gte, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { deviceIdSchema, jsonError, parseBody, vehicleSchema } from "@/lib/server/api";
import { hashDevice } from "@/lib/server/queries";

const body = z.object({
  zoneId: z.number().int().positive(),
  vehicle: vehicleSchema,
  deviceId: deviceIdSchema,
  /** When the driver started searching (ISO). Used for the search-time metric. */
  searchStartedAt: z.iso.datetime().optional(),
});

/** POST /api/checkins -> "I parked here". Closes any earlier open check-in from this device. */
export async function POST(req: Request) {
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const deviceHash = hashDevice(data.deviceId);
  const [zone] = await db.select({ id: schema.zones.id }).from(schema.zones).where(eq(schema.zones.id, data.zoneId)).limit(1);
  if (!zone) return jsonError("Zone not found", 404);

  const now = new Date();
  await db
    .update(schema.checkins)
    .set({ leftAt: now })
    .where(and(eq(schema.checkins.deviceHash, deviceHash), isNull(schema.checkins.leftAt), gte(schema.checkins.parkedAt, new Date(now.getTime() - 12 * 3600000))));

  let searchStartedAt: Date | null = data.searchStartedAt ? new Date(data.searchStartedAt) : null;
  // Ignore implausible search times (older than 2 hours or in the future).
  if (searchStartedAt && (searchStartedAt > now || now.getTime() - searchStartedAt.getTime() > 2 * 3600000)) searchStartedAt = null;

  const [row] = await db
    .insert(schema.checkins)
    .values({ zoneId: data.zoneId, vehicle: data.vehicle, deviceHash, searchStartedAt, parkedAt: now })
    .returning({ id: schema.checkins.id, parkedAt: schema.checkins.parkedAt });
  return Response.json({ ok: true, checkin: row }, { status: 201 });
}
