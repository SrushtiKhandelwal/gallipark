"use client";

import { useI18n } from "@/lib/i18n/LanguageProvider";
import { LANGS, type Lang } from "@/lib/i18n/types";

const SHORT: Record<Lang, string> = { en: "EN", hi: "हिं", mr: "मरा" };
const NAME: Record<Lang, string> = { en: "English", hi: "हिंदी", mr: "मराठी" };

/**
 * Three text buttons in one hairline frame. One tap, no menu.
 * tone "onBrand" is for the solid blue band (white frame, white selected cell).
 */
export function LanguageSwitcher({ className = "", tone = "default" }: { className?: string; tone?: "default" | "onBrand" }) {
  const { lang, setLang, t } = useI18n();
  const brand = tone === "onBrand";
  return (
    <div
      role="group"
      aria-label={t("lang.choose")}
      className={`flex items-center rounded-xl border p-0.5 text-[15px] ${brand ? "border-white/35" : "border-line-strong bg-surface"} ${className}`}
    >
      {LANGS.map((l) => {
        const on = lang === l;
        return (
          <button
            key={l}
            type="button"
            lang={l}
            title={NAME[l]}
            onClick={() => setLang(l)}
            aria-pressed={on}
            className={`gp-press h-10 min-w-11 rounded-[9px] px-2.5 font-semibold leading-none ${
              brand
                ? on
                  ? "bg-white text-accent-deep"
                  : "text-white/85 hover:bg-white/10 hover:text-white"
                : on
                  ? "bg-accent text-white"
                  : "text-muted hover:bg-wash hover:text-ink"
            }`}
          >
            {SHORT[l]}
          </button>
        );
      })}
    </div>
  );
}
