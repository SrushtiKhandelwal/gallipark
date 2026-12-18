"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { LANG_SPEECH } from "@/lib/i18n/types";
import { getSarvamStatus, markSarvamUnavailable } from "@/lib/reach/voiceStatus";

// Voice search. With a working Sarvam key: records with MediaRecorder, stops itself after the
// speaker goes quiet (or ~6 s of speech, or a second tap) and sends the audio to /api/voice/stt
// (Saaras v4 with Nagpur place names as key terms). Without it: the browser's Web Speech API.

export type VoiceSearchButtonProps = {
  /** Called with the recognised text. */
  onResult: (text: string) => void;
  /** Optional: called when listening starts/stops (for UI hints). */
  onListeningChange?: (listening: boolean) => void;
  size?: "md" | "lg" | "xl";
  className?: string;
  /** Where the error notice sits under the button: centred (default) or flush with its right edge. */
  noticeAlign?: "center" | "end";
};

type Phase = "idle" | "listening" | "processing";

// Minimal Web Speech API types (not in every TS DOM lib).
type SRAlternative = { transcript: string };
type SRResultList = ArrayLike<ArrayLike<SRAlternative> & { isFinal: boolean }>;
type SRInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: SRResultList }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SRCtor = new () => SRInstance;

function getRecognitionCtor(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function canRecord(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

const SIZES = {
  md: { box: "h-12 w-12", icon: 20 },
  lg: { box: "h-14 w-14", icon: 24 },
  xl: { box: "h-20 w-20", icon: 34 },
} as const;

// Speech detection (simple RMS level) for the recorder path.
const SPEECH_RMS = 0.02;
const SILENCE_AFTER_SPEECH_MS = 1300;
const MAX_SPEECH_MS = 6000;
const NO_SPEECH_MS = 7000;
const HARD_MAX_MS = 12000;

type RecorderSession = {
  recorder: MediaRecorder;
  stream: MediaStream;
  ctx: AudioContext | null;
  timer: number | null;
  heard: boolean;
  cancelled: boolean;
};

export function VoiceSearchButton({ onResult, onListeningChange, size = "md", className = "", noticeAlign = "center" }: VoiceSearchButtonProps) {
  const { lang, t } = useI18n();
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState<string | null>(null);

  const onResultRef = useRef(onResult);
  const onListeningRef = useRef(onListeningChange);
  const recognitionRef = useRef<SRInstance | null>(null);
  const sessionRef = useRef<RecorderSession | null>(null);
  const lastListeningRef = useRef(false);

  useEffect(() => {
    onResultRef.current = onResult;
    onListeningRef.current = onListeningChange;
  }, [onResult, onListeningChange]);

  // Tell the parent when listening starts/stops (only on change).
  useEffect(() => {
    const listening = phase !== "idle";
    if (listening !== lastListeningRef.current) {
      lastListeningRef.current = listening;
      onListeningRef.current?.(listening);
    }
  }, [phase]);

  // Notices fade after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(id);
  }, [notice]);

  // Ask the server once which engine to use, so the first tap is instant.
  useEffect(() => {
    void getSarvamStatus();
  }, []);

  // Stop everything on unmount.
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      const s = sessionRef.current;
      if (s) {
        s.cancelled = true;
        cleanupSession(s);
        if (s.recorder.state !== "inactive") s.recorder.stop();
      }
      sessionRef.current = null;
    };
  }, []);

  const deliver = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (clean) onResultRef.current(clean);
      else setNotice(t("voice.noSpeech"));
    },
    [t],
  );

  const startBrowser = useCallback(
    (Ctor: SRCtor) => {
      const rec = new Ctor();
      rec.lang = LANG_SPEECH[lang];
      rec.interimResults = false;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      let got = false;
      rec.onresult = (e) => {
        const parts: string[] = [];
        for (let i = 0; i < e.results.length; i++) parts.push(e.results[i][0]?.transcript ?? "");
        got = true;
        deliver(parts.join(" "));
      };
      rec.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") setNotice(t("voice.denied"));
        else if (e.error === "no-speech") setNotice(t("voice.noSpeech"));
        else if (e.error === "network") setNotice(t("voice.network"));
        else if (e.error === "language-not-supported") setNotice(t("voice.langUnsupported"));
        else if (e.error !== "aborted") setNotice(t("voice.failed"));
        got = true;
      };
      rec.onend = () => {
        recognitionRef.current = null;
        setPhase("idle");
        if (!got) setNotice(t("voice.noSpeech"));
      };
      recognitionRef.current = rec;
      try {
        rec.start();
        setPhase("listening");
      } catch {
        recognitionRef.current = null;
        setPhase("idle");
        setNotice(t("voice.failed"));
      }
    },
    [deliver, lang, t],
  );

  const upload = useCallback(
    async (blob: Blob) => {
      setPhase("processing");
      try {
        const form = new FormData();
        form.append("audio", blob, blob.type.includes("ogg") ? "speech.ogg" : blob.type.includes("mp4") ? "speech.m4a" : "speech.webm");
        // English UI: let Sarvam auto-detect (Nagpur speakers often mix Hindi/Marathi).
        form.append("lang", lang === "en" ? "auto" : lang);
        const res = await fetch("/api/voice/stt", { method: "POST", body: form });
        const json = (await res.json().catch(() => ({}))) as { transcript?: string; fallback?: boolean };
        if (res.ok) deliver(json.transcript ?? "");
        else {
          if (res.status === 503) markSarvamUnavailable();
          setNotice(t("voice.retryBrowser"));
        }
      } catch {
        setNotice(navigator.onLine ? t("voice.failed") : t("error.offline"));
      } finally {
        setPhase("idle");
      }
    },
    [deliver, lang, t],
  );

  const startRecorder = useCallback(async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      const name = (e as DOMException)?.name;
      setNotice(name === "NotAllowedError" || name === "SecurityError" ? t("voice.denied") : name === "NotFoundError" ? t("voice.noMic") : t("voice.failed"));
      setPhase("idle");
      return;
    }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    const session: RecorderSession = { recorder, stream, ctx: null, timer: null, heard: false, cancelled: false };
    sessionRef.current = session;

    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = () => {
      cleanupSession(session);
      if (sessionRef.current === session) sessionRef.current = null;
      if (session.cancelled) return;
      if (!session.heard || !chunks.length) {
        setPhase("idle");
        setNotice(t("voice.noSpeech"));
        return;
      }
      void upload(new Blob(chunks, { type: recorder.mimeType || mime || "audio/webm" }));
    };

    // Watch the input level to stop shortly after the speaker goes quiet.
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        session.ctx = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Float32Array(analyser.fftSize);
        const started = performance.now();
        let firstVoice = 0;
        let lastVoice = 0;
        session.timer = window.setInterval(() => {
          const now = performance.now();
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          const rms = Math.sqrt(sum / buf.length);
          if (rms > SPEECH_RMS) {
            if (!session.heard) firstVoice = now;
            session.heard = true;
            lastVoice = now;
          }
          const stop =
            (session.heard && now - lastVoice > SILENCE_AFTER_SPEECH_MS) ||
            (session.heard && now - firstVoice > MAX_SPEECH_MS) ||
            (!session.heard && now - started > NO_SPEECH_MS) ||
            now - started > HARD_MAX_MS;
          if (stop && recorder.state === "recording") recorder.stop();
        }, 100);
      } else {
        session.heard = true; // can't measure; rely on the time limit
        session.timer = window.setTimeout(() => recorder.state === "recording" && recorder.stop(), MAX_SPEECH_MS);
      }
    } catch {
      session.heard = true;
    }

    recorder.start(250);
    setPhase("listening");
  }, [t, upload]);

  const onClick = useCallback(async () => {
    if (phase === "processing") return;
    if (phase === "listening") {
      // Second tap: stop now and use what we have.
      if (recognitionRef.current) recognitionRef.current.stop();
      const s = sessionRef.current;
      if (s && s.recorder.state === "recording") {
        s.heard = true;
        s.recorder.stop();
      }
      return;
    }
    setNotice(null);
    const Ctor = getRecognitionCtor();
    setPhase("processing"); // brief, while we check which engine to use
    const sarvam = canRecord() && (await getSarvamStatus());
    if (sarvam) return startRecorder();
    if (Ctor) return startBrowser(Ctor);
    setPhase("idle");
    setNotice(window.isSecureContext ? t("voice.unsupported") : t("voice.insecure"));
  }, [phase, startBrowser, startRecorder, t]);

  const s = SIZES[size];
  const listening = phase === "listening";
  const busy = phase === "processing";
  const filled = listening || size !== "md";

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <style href="gp-voice-pulse" precedence="default">{`@keyframes gpVoicePulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(1.45);opacity:0}}`}</style>
      {listening && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full border-2 border-accent motion-reduce:hidden"
          style={{ animation: "gpVoicePulse 1.6s ease-out infinite" }}
        />
      )}
      <button
        type="button"
        onClick={onClick}
        aria-label={listening ? t("voice.stop") : busy ? t("voice.processing") : t("voice.start")}
        aria-pressed={listening}
        aria-busy={busy}
        title={listening ? t("voice.stop") : t("voice.start")}
        className={`gp-press relative inline-flex ${s.box} items-center justify-center rounded-full transition-colors ${
          filled ? "bg-accent text-white hover:bg-accent-hover" : "border border-line-strong bg-white text-ink hover:bg-wash"
        } ${busy ? "cursor-wait" : ""}`}
      >
        {busy ? <Spinner size={s.icon} /> : listening ? <StopIcon size={s.icon} /> : <MicIcon size={s.icon} />}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {listening ? t("voice.listening") : ""}
      </span>
      {notice && (
        <span
          role="alert"
          className={`absolute top-full z-40 mt-2 w-max max-w-[16rem] rounded-lg border border-line bg-white px-3 py-2 text-sm leading-snug text-ink shadow-float ${
            noticeAlign === "end" ? "left-auto right-0 translate-x-0 text-left" : "left-1/2 -translate-x-1/2 text-center"
          }`}
        >
          {notice}
        </span>
      )}
    </span>
  );
}

function cleanupSession(s: RecorderSession) {
  if (s.timer) {
    window.clearInterval(s.timer);
    window.clearTimeout(s.timer);
    s.timer = null;
  }
  s.stream.getTracks().forEach((tr) => tr.stop());
  if (s.ctx && s.ctx.state !== "closed") void s.ctx.close().catch(() => {});
  s.ctx = null;
}

function MicIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

function StopIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
    </svg>
  );
}

function Spinner({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="animate-spin" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
