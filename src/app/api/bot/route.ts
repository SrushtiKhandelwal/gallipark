import { connection } from "next/server";
import { z } from "zod";
import { parseBody } from "@/lib/server/api";
import { answer } from "@/lib/reach/bot";

const body = z.object({
  message: z.string().max(500),
  lang: z.enum(["en", "hi", "mr"]).optional(),
  deviceId: z.string().min(8).max(64).optional(),
});

/** POST /api/bot {message, lang?} -> {reply, lang}. Simulated SMS / WhatsApp Business bot. */
export async function POST(req: Request) {
  await connection();
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const origin = new URL(req.url).origin;
  try {
    const result = await answer(data.message, data.lang, { origin, deviceId: data.deviceId });
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "The bot could not answer right now" }, { status: 500 });
  }
}
