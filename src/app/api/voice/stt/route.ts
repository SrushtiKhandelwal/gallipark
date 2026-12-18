import { connection } from "next/server";
import { jsonError } from "@/lib/server/api";
import { fallbackResponse, SarvamUnavailable, sarvamAvailable, sarvamTranscribe, type SpeechLang } from "@/lib/reach/sarvam";

const MAX_BYTES = 4 * 1024 * 1024; // ~30 s of compressed speech is far below this

/** POST /api/voice/stt (multipart: audio, lang) -> {transcript, languageCode}. 503 {fallback:true} without Sarvam. */
export async function POST(req: Request) {
  await connection();
  if (!(await sarvamAvailable())) return fallbackResponse();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError("Expected multipart/form-data");
  }
  const audio = form.get("audio") ?? form.get("file");
  if (!(audio instanceof Blob) || audio.size === 0) return jsonError("Missing audio");
  if (audio.size > MAX_BYTES) return jsonError("Audio too long", 413);
  const langRaw = String(form.get("lang") ?? "auto");
  const lang: SpeechLang | "auto" = langRaw === "hi" || langRaw === "mr" || langRaw === "en" ? langRaw : "auto";
  const type = audio.type || "audio/webm";
  const ext = type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : type.includes("mp4") || type.includes("m4a") ? "m4a" : type.includes("mpeg") ? "mp3" : "webm";

  try {
    const result = await sarvamTranscribe(audio, `speech.${ext}`, lang);
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof SarvamUnavailable) return fallbackResponse();
    return Response.json({ error: "Could not transcribe the audio", fallback: true }, { status: 502 });
  }
}
