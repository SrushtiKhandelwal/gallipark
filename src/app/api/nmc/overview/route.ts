import { connection } from "next/server";
import { getNmcOverview } from "@/lib/server/nmc";

/** GET /api/nmc/overview?area=sitabuldi -> KPIs, 28-day daily series, zone stats and recommendations. */
export async function GET(req: Request) {
  await connection();
  const area = new URL(req.url).searchParams.get("area");
  const areaId = area && /^[a-z0-9-]{1,40}$/.test(area) ? area : null;
  const overview = await getNmcOverview({ areaId, now: new Date() });
  return Response.json(overview);
}
