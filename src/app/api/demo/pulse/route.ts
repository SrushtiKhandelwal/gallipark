import { insertPulse, pulseWait } from "@/lib/server/nmc";

/**
 * POST /api/demo/pulse -> adds 1-3 fresh SIMULATED reports per lane (last ~10 min) so the
 * live demo looks alive. Globally limited to once per 60 s. Every row is flagged simulated.
 */
export async function POST() {
  const now = new Date();
  const wait = await pulseWait(now);
  if (wait > 0) return Response.json({ error: `Simulated activity was just added. Try again in ${wait} s.`, retryAfter: wait }, { status: 429, headers: { "retry-after": String(wait) } });
  const result = await insertPulse(now);
  return Response.json({ ok: true, simulated: true, ...result }, { status: 201 });
}
