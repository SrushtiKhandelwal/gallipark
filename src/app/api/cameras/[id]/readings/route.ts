import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { jsonError } from "@/lib/server/api";
import { CAMERA_MIN_GAP_SEC, getCameraAuth, hashKey, insertReading } from "@/lib/server/cameras";
import { getZonesWithAvailability } from "@/lib/server/queries";

const body = z.object({
  cars: z.number().int().min(0).max(200),
  twoWheelers: z.number().int().min(0).max(400),
  spotsInView: z.number().int().min(1).max(60).optional(),
  confidence: z.number().min(0).max(1).default(0),
  frames: z.number().int().min(0).max(100000).default(0),
});

/**
 * POST /api/cameras/:id/readings  (header x-camera-key)
 * The ONLY thing a camera node ever sends: a few numbers. No image, no video.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return jsonError("Bad camera id");
  const raw = await req.text();
  const payloadBytes = new TextEncoder().encode(raw).length;
  if (payloadBytes > 2048) return jsonError("Readings are numbers only", 413);
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return jsonError("Invalid JSON body");
  }
  const parsed = body.safeParse(json);
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));

  const cam = await getCameraAuth(id);
  if (!cam) return jsonError("Camera not found", 404);
  const key = req.headers.get("x-camera-key") ?? "";
  const a = Buffer.from(hashKey(key));
  const b = Buffer.from(cam.keyHash);
  if (!key || a.length !== b.length || !timingSafeEqual(a, b)) return jsonError("Wrong camera key", 401);

  const now = new Date();
  if (cam.lastSeenAt && now.getTime() - cam.lastSeenAt.getTime() < CAMERA_MIN_GAP_SEC * 1000) {
    const wait = Math.ceil(CAMERA_MIN_GAP_SEC - (now.getTime() - cam.lastSeenAt.getTime()) / 1000);
    return Response.json({ error: `Too soon. Send again in ${wait} s.`, retryAfter: wait }, { status: 429 });
  }

  const d = parsed.data;
  const { reading, status } = await insertReading({
    cameraId: id,
    zoneId: cam.zoneId,
    cars: d.cars,
    twoWheelers: d.twoWheelers,
    spotsInView: d.spotsInView ?? cam.spotsInView,
    confidence: d.confidence,
    frames: d.frames,
    payloadBytes,
    at: now,
  });
  const [zone] = await getZonesWithAvailability({ ids: [cam.zoneId], vehicle: "4w", now: new Date() });
  return Response.json(
    {
      ok: true,
      reading,
      status,
      zone: zone
        ? { id: zone.id, freeSpots: zone.availability.freeSpots, capacity: zone.availability.capacity, status: zone.availability.status, basis: zone.availability.basis }
        : { id: cam.zoneId, freeSpots: 0, capacity: 0, status, basis: "camera" },
      payloadBytes,
    },
    { status: 201 },
  );
}
