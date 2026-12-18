import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { deviceIdSchema, jsonError, parseBody } from "@/lib/server/api";
import { hashDevice } from "@/lib/server/queries";

const body = z.object({ deviceId: deviceIdSchema });

/** POST /api/checkins/:id/leave -> "I left". Only the device that checked in can close it. */
export async function POST(req: Request, ctx: RouteContext<"/api/checkins/[id]/leave">) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return jsonError("Invalid check-in id");
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const updated = await db
    .update(schema.checkins)
    .set({ leftAt: new Date() })
    .where(and(eq(schema.checkins.id, id), eq(schema.checkins.deviceHash, hashDevice(data.deviceId)), isNull(schema.checkins.leftAt)))
    .returning({ id: schema.checkins.id, zoneId: schema.checkins.zoneId });
  if (!updated.length) return jsonError("No open check-in found", 404);
  return Response.json({ ok: true, checkin: updated[0] });
}
