"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { speak, stopSpeaking } from "@/lib/reach/speak";

/** "Listen" text button: reads `text` aloud in the current language (Sarvam Bulbul, else the browser voice). */
export function SpeakButton({ text, className = "" }: { text: string; className?: string }) {
  const { lang, t } = useI18n();
  const [speaking, setSpeaking] = useState(false);
  const speakingRef = useRef(false);

  // Stop our own speech if the button goes away mid-sentence.
  useEffect(() => {
    return () => {
      if (speakingRef.current) stopSpeaking();
    };
  }, []);

  async function onClick() {
    if (speaking) {
      stopSpeaking();
      speakingRef.current = false;
      setSpeaking(false);
      return;
    }
    speakingRef.current = true;
    setSpeaking(true);
    try {
      await speak(text, lang);
    } catch {
      // no speech available in this browser; nothing else to do
    } finally {
      speakingRef.current = false;
      setSpeaking(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={speaking}
      className={`gp-press inline-flex h-11 items-center gap-2 rounded-xl border px-3.5 text-[15px] font-medium transition-colors ${speaking ? "border-accent-line bg-accent-soft text-accent-deep" : "border-line-strong bg-white text-ink hover:bg-wash"} ${className}`}
    >
      {speaking ? (
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
          <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M11 5 6 9H3v6h3l5 4V5Z" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
        </svg>
      )}
      {speaking ? t("speak.stop") : t("speak.listen")}
    </button>
  );
}
