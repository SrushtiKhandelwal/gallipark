export const LANGS = ["en", "hi", "mr"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_LABELS: Record<Lang, string> = { en: "English", hi: "हिंदी", mr: "मराठी" };

/** BCP-47 codes for speech APIs (Sarvam, Web Speech). */
export const LANG_SPEECH: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

/** A flat dictionary of message key -> text. Use {name} placeholders. */
export type Dict = Record<string, string>;

/** Each feature owns one messages file exporting this shape. */
export type Messages = Record<Lang, Dict>;
