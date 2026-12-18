"use client";

import { useI18n } from "@/lib/i18n/LanguageProvider";
import { LANGS, type Lang } from "@/lib/i18n/types";

const SHORT: Record<Lang, string> = { en: "EN", hi: "हिं", mr: "मरा" };

/** Three text buttons separated by hairlines. One tap, no menu. */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("lang.choose")} className={`flex items-center rounded-lg border border-line text-sm ${className}`}>
      {LANGS.map((l, i) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`h-9 min-w-11 px-2.5 font-medium transition-colors ${i > 0 ? "border-l border-line" : ""} ${
            lang === l ? "text-accent bg-accent-soft" : "text-muted hover:text-ink"
          } ${i === 0 ? "rounded-l-lg" : ""} ${i === LANGS.length - 1 ? "rounded-r-lg" : ""}`}
        >
          {SHORT[l]}
        </button>
      ))}
    </div>
  );
}
