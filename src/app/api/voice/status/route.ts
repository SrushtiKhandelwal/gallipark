import { connection } from "next/server";
import { sarvamAvailable } from "@/lib/reach/sarvam";

/** GET /api/voice/status -> {sarvam: boolean}. True only with a working key (checked at most every ~10 min). */
export async function GET() {
  await connection();
  const sarvam = await sarvamAvailable();
  return Response.json({ sarvam }, { headers: { "cache-control": "no-store" } });
}
