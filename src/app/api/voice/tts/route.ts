import { connection } from "next/server";
import { z } from "zod";
import { parseBody } from "@/lib/server/api";
import { fallbackResponse, SarvamUnavailable, sarvamAvailable, sarvamSpeak } from "@/lib/reach/sarvam";

const body = z.object({
  text: z.string().trim().min(1).max(2500),
  lang: z.enum(["en", "hi", "mr"]).default("en"),
});

/** POST /api/voice/tts {text, lang} -> audio/mpeg. 503 {fallback:true} without Sarvam. */
export async function POST(req: Request) {
  await connection();
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  if (!(await sarvamAvailable())) return fallbackResponse();
  try {
    const mp3 = await sarvamSpeak(data.text, data.lang);
    return new Response(mp3 as BodyInit, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof SarvamUnavailable) return fallbackResponse();
    return Response.json({ error: "Could not create speech", fallback: true }, { status: 502 });
  }
}
