import { connection } from "next/server";
import { getMitra, getRecentReports, getZonesWithAvailability } from "@/lib/server/queries";
import { jsonError, vehicleParam } from "@/lib/server/api";

/** GET /api/zones/:id?vehicle=4w -> one zone with availability, recent reports and its Lane Mitra. */
export async function GET(req: Request, ctx: RouteContext<"/api/zones/[id]">) {
  await connection();
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return jsonError("Invalid zone id");
  const vehicle = vehicleParam(new URL(req.url));
  const now = new Date();
  const [zone] = await getZonesWithAvailability({ ids: [id], vehicle, now });
  if (!zone) return jsonError("Zone not found", 404);
  const [recent, mitra] = await Promise.all([getRecentReports(id), getMitra(id)]);
  return Response.json({ zone, recent, mitra, vehicle, at: now.toISOString() });
}
