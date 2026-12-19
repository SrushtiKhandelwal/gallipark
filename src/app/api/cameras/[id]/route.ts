import { connection } from "next/server";
import { jsonError } from "@/lib/server/api";
import { getCameraReadings, getCameras } from "@/lib/server/cameras";

/** GET /api/cameras/:id -> one camera and its last 60 readings (oldest first). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return jsonError("Bad camera id");
  const now = new Date();
  const [camera] = await getCameras(now, { id });
  if (!camera) return jsonError("Camera not found", 404);
  const readings = await getCameraReadings(id);
  return Response.json({ camera, readings, at: now.toISOString() });
}
