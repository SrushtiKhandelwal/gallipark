import { z } from "zod";
import { jsonError, parseBody } from "@/lib/server/api";
import { updateZone } from "@/lib/server/nmc";

const body = z
  .object({
    verifiedByNmc: z.boolean().optional(),
    capacity2w: z.number().int().min(0).max(400).optional(),
    capacity4w: z.number().int().min(0).max(150).optional(),
  })
  .strict()
  .refine((b) => Object.keys(b).length > 0, { message: "Nothing to update" });

/**
 * PATCH /api/nmc/zones/:id -> NMC zone management (demo mode, no login):
 * mark a lane NMC verified / proposed and set its 2W / 4W capacity.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const zoneId = Number(id);
  if (!Number.isInteger(zoneId) || zoneId <= 0) return jsonError("Invalid zone id");
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const row = await updateZone(zoneId, data);
  if (!row) return jsonError("Zone not found", 404);
  return Response.json({ ok: true, zone: row });
}
