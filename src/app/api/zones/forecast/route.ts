import { connection } from "next/server";
import { vehicleParam } from "@/lib/server/api";
import { getZonesWithAvailability } from "@/lib/server/queries";
import { FORECAST_HORIZON_MIN, forecastAt, type AreaForecastResponse } from "@/lib/platform/forecast";

/**
 * GET /api/zones/forecast?area=sitabuldi&in=20&vehicle=4w
 *   -> predicted status of every lane in the area `in` minutes from now (0..180).
 * Also accepts ?ids=3,7,12 instead of area (used by the saved-lanes list).
 * Lets the area list sort by availability at the driver's arrival time.
 */
export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const areaId = url.searchParams.get("area") || undefined;
  const ids = (url.searchParams.get("ids") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 50);
  const rawIn = Number(url.searchParams.get("in") ?? 0);
  const inMin = Number.isFinite(rawIn) ? Math.min(FORECAST_HORIZON_MIN, Math.max(0, Math.round(rawIn))) : 0;
  const vehicle = vehicleParam(url);
  const now = new Date();

  const zones = await getZonesWithAvailability({ areaId, ids: ids.length ? ids : undefined, vehicle, now });
  const body: AreaForecastResponse = {
    areaId: areaId ?? null,
    inMin,
    vehicle,
    at: now.toISOString(),
    forTime: new Date(now.getTime() + inMin * 60000).toISOString(),
    zones: zones.map((z) => {
      const p = forecastAt({ zone: z, capacity: z.availability.capacity, live: z.availability, now, inMin });
      return { zoneId: z.id, nameEn: z.nameEn, nameHi: z.nameHi, nameMr: z.nameMr, areaId: z.areaId, occupancy: p.occupancy, status: p.status, freeSpots: p.freeSpots, capacity: z.availability.capacity };
    }),
  };
  return Response.json(body);
}
