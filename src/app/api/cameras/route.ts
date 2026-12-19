import { and, eq, gte, sql } from "drizzle-orm";
import { connection } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { jsonError, parseBody } from "@/lib/server/api";
import { getCameraStats, getCameras, keepSimulatedCamerasAlive, registerCamera } from "@/lib/server/cameras";

/** GET /api/cameras -> every camera node with its latest count, plus network stats. */
export async function GET() {
  await connection();
  const now = new Date();
  await keepSimulatedCamerasAlive(now);
  const cameras = await getCameras(now);
  const stats = await getCameraStats(cameras, now);
  return Response.json({ cameras, stats, at: now.toISOString() });
}

const body = z.object({
  zoneId: z.number().int().positive(),
  name: z.string().trim().min(1).max(60).default("Camera node"),
  kind: z.enum(["phone", "shop", "city"]).default("phone"),
  host: z.string().trim().max(60).nullish(),
  spotsInView: z.number().int().min(1).max(60),
});

const MAX_NEW_PER_HOUR = 60;

/**
 * POST /api/cameras -> register a camera node on a lane. Returns its secret key once;
 * the node sends it with every reading (header x-camera-key).
 */
export async function POST(req: Request) {
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const [zone] = await db.select({ id: schema.zones.id }).from(schema.zones).where(and(eq(schema.zones.id, data.zoneId), eq(schema.zones.active, true))).limit(1);
  if (!zone) return jsonError("Lane not found", 404);
  const [recent] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.cameras)
    .where(and(eq(schema.cameras.simulated, false), gte(schema.cameras.createdAt, new Date(Date.now() - 3600000))));
  if ((recent?.n ?? 0) >= MAX_NEW_PER_HOUR) return jsonError("Too many new cameras right now. Try again later.", 429);

  const { id, key } = await registerCamera({ ...data, host: data.host ?? null });
  const [camera] = await getCameras(new Date(), { id });
  return Response.json({ camera, key }, { status: 201 });
}
