import { connection } from "next/server";
import { getAreas, getZonesWithAvailability } from "@/lib/server/queries";
import { vehicleParam } from "@/lib/server/api";

/** GET /api/areas?vehicle=4w -> areas with a live summary (zones, free spots, free zones). */
export async function GET(req: Request) {
  await connection();
  const vehicle = vehicleParam(new URL(req.url));
  const now = new Date();
  const [areas, zones] = await Promise.all([getAreas(), getZonesWithAvailability({ vehicle, now })]);
  const summary = areas.map((a) => {
    const zs = zones.filter((z) => z.areaId === a.id);
    return {
      ...a,
      zoneCount: zs.length,
      freeSpots: zs.reduce((s, z) => s + z.availability.freeSpots, 0),
      freeZones: zs.filter((z) => z.availability.status === "free").length,
      capacity: zs.reduce((s, z) => s + z.availability.capacity, 0),
    };
  });
  return Response.json({ areas: summary, vehicle, at: now.toISOString() });
}
