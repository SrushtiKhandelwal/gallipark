import { connection } from "next/server";
import { getZonesWithAvailability } from "@/lib/server/queries";
import { vehicleParam } from "@/lib/server/api";

/** GET /api/zones?area=sitabuldi&vehicle=4w -> zones with live availability. Omit area for all. */
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const areaId = url.searchParams.get("area") ?? undefined;
  const vehicle = vehicleParam(url);
  const now = new Date();
  const zones = await getZonesWithAvailability({ areaId, vehicle, now });
  return Response.json({ zones, vehicle, at: now.toISOString() });
}
