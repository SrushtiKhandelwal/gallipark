"use client";

// STUB owned by the voice workstream: keep this exact export and props.
// It will record speech (Sarvam Saaras v4 via /api/voice/stt, falling back to the
// browser's Web Speech API) and call onResult with the transcript.
export type VoiceSearchButtonProps = {
  /** Called with the recognised text. */
  onResult: (text: string) => void;
  /** Optional: called when listening starts/stops (for UI hints). */
  onListeningChange?: (listening: boolean) => void;
  size?: "md" | "lg" | "xl";
  className?: string;
};

export function VoiceSearchButton({ className = "" }: VoiceSearchButtonProps) {
  return (
    <button type="button" disabled className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border border-line text-faint ${className}`} aria-label="Voice search (coming soon)">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      </svg>
    </button>
  );
}
