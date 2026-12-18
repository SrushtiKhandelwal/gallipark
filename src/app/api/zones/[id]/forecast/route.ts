import { connection } from "next/server";
import { jsonError, vehicleParam } from "@/lib/server/api";
import { getZonesWithAvailability } from "@/lib/server/queries";
import { forecastSeries, type ZoneForecastResponse } from "@/lib/platform/forecast";

/**
 * GET /api/zones/:id/forecast?vehicle=4w -> the next 3 hours in 20-minute steps.
 * Slot 0 is the live availability; later slots fade from it into the time-of-day prediction.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return jsonError("Invalid zone id");
  const vehicle = vehicleParam(new URL(req.url));
  const now = new Date();
  const [zone] = await getZonesWithAvailability({ ids: [id], vehicle, now });
  if (!zone) return jsonError("Zone not found", 404);

  const body: ZoneForecastResponse = {
    zoneId: zone.id,
    vehicle,
    capacity: zone.availability.capacity,
    basis: zone.availability.basis,
    at: now.toISOString(),
    points: forecastSeries({ zone, capacity: zone.availability.capacity, live: zone.availability, now }),
  };
  return Response.json(body);
}
