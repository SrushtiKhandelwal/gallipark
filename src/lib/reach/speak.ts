"use client";

import { LANG_SPEECH, type Lang } from "@/lib/i18n/types";
import { getSarvamStatus, markSarvamUnavailable } from "./voiceStatus";

// Speak a short answer aloud in the user's language: Sarvam Bulbul through /api/voice/tts,
// falling back to the browser's speechSynthesis.

let current: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let token = 0;

/** Stop anything that is speaking. */
export function stopSpeaking() {
  token++;
  if (current) {
    current.pause();
    current = null;
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/** Speak text in a language. Resolves when speech ends (or fails). */
export async function speak(text: string, lang: Lang): Promise<void> {
  stopSpeaking();
  const my = ++token;
  const clean = text.trim();
  if (!clean) return;

  if (await getSarvamStatus()) {
    try {
      const res = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: clean.slice(0, 2500), lang }),
      });
      if (res.status === 503) markSarvamUnavailable();
      if (res.ok) {
        const blob = await res.blob();
        if (my !== token) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        current = audio;
        currentUrl = url;
        await new Promise<void>((resolve, reject) => {
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error("audio"));
          audio.play().catch(reject);
        });
        if (my === token) stopSpeaking();
        return;
      }
    } catch {
      // fall through to the browser voice
    }
    if (my !== token) return;
  }
  await browserSpeak(clean, lang, my);
}

function browserSpeak(text: string, lang: Lang, my: number): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.reject(new Error("unsupported"));
  const synth = window.speechSynthesis;
  const code = LANG_SPEECH[lang];
  const voices = synth.getVoices();
  // Marathi voices are rare; a Hindi voice reads Devanagari Marathi well enough.
  const voice =
    voices.find((v) => v.lang === code) ??
    voices.find((v) => v.lang.startsWith(code.slice(0, 2))) ??
    (lang === "mr" ? voices.find((v) => v.lang.startsWith("hi")) : undefined) ??
    (lang === "en" ? voices.find((v) => v.lang.startsWith("en")) : undefined);
  return new Promise((resolve) => {
    if (my !== token) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang ?? code;
    if (voice) u.voice = voice;
    u.rate = 0.95;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

/** True if this browser can speak at all (Sarvam needs only <audio>, which every browser has). */
export function canSpeak(): boolean {
  return typeof window !== "undefined" && ("speechSynthesis" in window || typeof Audio !== "undefined");
}
