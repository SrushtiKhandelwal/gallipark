import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { jsonError, parseBody } from "@/lib/server/api";
import { addSpilloverCount, recentRealSpillover } from "@/lib/server/nmc";

const body = z.object({
  areaId: z.string().min(1).max(40),
  street: z.string().min(1).max(120),
  count: z.number().int().min(0).max(500),
});

/** POST /api/nmc/spillover -> an officer's spot count of vehicles parked on a main street (real, not simulated). */
export async function POST(req: Request) {
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const [area] = await db.select({ mainStreets: schema.areas.mainStreets }).from(schema.areas).where(eq(schema.areas.id, data.areaId)).limit(1);
  if (!area) return jsonError("Unknown area", 404);
  if (!area.mainStreets.includes(data.street)) return jsonError("That street is not a main street of this area");
  if (await recentRealSpillover(data.areaId, data.street, 20)) return jsonError("This street was counted a few seconds ago. Please wait a moment.", 429);
  const row = await addSpilloverCount(data);
  return Response.json({ ok: true, count: row }, { status: 201 });
}
