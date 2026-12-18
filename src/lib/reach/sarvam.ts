import "server-only";
import { SPEECH_KEYTERMS } from "@/lib/search";

// Sarvam AI (Indian-language speech). The key stays on the server and is never logged or returned.
// When the key is missing or rejected, callers answer 503 {fallback: true} and the browser
// uses its own speech APIs instead.

const BASE = "https://api.sarvam.ai";
const STATUS_TTL_MS = 10 * 60 * 1000;
const STATUS_TTL_ERROR_MS = 60 * 1000;

export type SpeechLang = "en" | "hi" | "mr";
const CODES: Record<SpeechLang, string> = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

export class SarvamUnavailable extends Error {}

let cached: { ok: boolean; until: number; key: string } | null = null;
let inflight: Promise<boolean> | null = null;

function key(): string | null {
  const k = process.env.SARVAM_API_KEY?.trim();
  return k ? k : null;
}

function remember(k: string, ok: boolean, ttl = STATUS_TTL_MS) {
  cached = { ok, until: Date.now() + ttl, key: k };
}

/** True only if a key exists and a cheap call (language id on one word) succeeds. Cached ~10 min. */
export async function sarvamAvailable(): Promise<boolean> {
  const k = key();
  if (!k) return false;
  // A new key (e.g. after .env.local changes) invalidates the cached answer.
  if (cached && cached.key === k && cached.until > Date.now()) return cached.ok;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch(`${BASE}/text-lid`, {
        method: "POST",
        headers: { "api-subscription-key": k, "content-type": "application/json" },
        body: JSON.stringify({ input: "नमस्ते" }),
        signal: AbortSignal.timeout(6000),
      });
      const ok = res.ok;
      remember(k, ok, ok || res.status === 401 || res.status === 403 ? STATUS_TTL_MS : STATUS_TTL_ERROR_MS);
      return ok;
    } catch {
      remember(k, false, STATUS_TTL_ERROR_MS);
      return false;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function onAuthFailure(k: string, status: number) {
  if (status === 401 || status === 403) {
    remember(k, false);
    throw new SarvamUnavailable("Sarvam rejected the key");
  }
}

/** Speech to text with Saaras v4 and Nagpur place names as key terms. */
export async function sarvamTranscribe(audio: Blob, filename: string, lang: SpeechLang | "auto") {
  const k = key();
  if (!k) throw new SarvamUnavailable("No Sarvam key");
  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", "saaras:v4");
  form.append("mode", "transcribe");
  form.append("language_code", lang === "auto" ? "unknown" : CODES[lang]);
  form.append("keyterms", JSON.stringify(SPEECH_KEYTERMS.slice(0, 50).map((t) => t.slice(0, 64))));
  const res = await fetch(`${BASE}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": k },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  onAuthFailure(k, res.status);
  if (!res.ok) throw new Error(`Sarvam speech-to-text failed (${res.status})`);
  const json = (await res.json()) as { transcript?: string; language_code?: string | null };
  return { transcript: (json.transcript ?? "").trim(), languageCode: json.language_code ?? null };
}

/** Text to speech with Bulbul v3; returns MP3 bytes. */
export async function sarvamSpeak(text: string, lang: SpeechLang): Promise<Uint8Array> {
  const k = key();
  if (!k) throw new SarvamUnavailable("No Sarvam key");
  const res = await fetch(`${BASE}/text-to-speech`, {
    method: "POST",
    headers: { "api-subscription-key": k, "content-type": "application/json" },
    body: JSON.stringify({
      text: text.slice(0, 2500),
      target_language_code: CODES[lang],
      speaker: "priya",
      model: "bulbul:v3",
      pace: 1,
      output_audio_codec: "mp3",
    }),
    signal: AbortSignal.timeout(20000),
  });
  onAuthFailure(k, res.status);
  if (!res.ok) throw new Error(`Sarvam text-to-speech failed (${res.status})`);
  const json = (await res.json()) as { audios?: string[] };
  const parts = (json.audios ?? []).map((b64) => Buffer.from(b64, "base64"));
  if (!parts.length) throw new Error("Sarvam returned no audio");
  return new Uint8Array(Buffer.concat(parts));
}

/** Standard "use the browser instead" answer. */
export function fallbackResponse(reason = "Voice service unavailable") {
  return Response.json({ error: reason, fallback: true }, { status: 503, headers: { "cache-control": "no-store" } });
}
