"use client";

import { useCallback } from "react";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { useNow } from "@/lib/useNow";

/** Returns a function iso -> "4 min ago" for lists (one clock for the whole list). */
export function useAgo() {
  const { t } = useI18n();
  const now = useNow(30000);
  return useCallback(
    (iso: string | null) => {
      if (!iso || !now) return "";
      const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
      if (min < 1) return t("time.justNow");
      if (min < 60) return t("time.minAgo", { n: min });
      if (min < 48 * 60) return t("time.hrAgo", { n: Math.round(min / 60) });
      return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
    },
    [now, t],
  );
}

/** "Now", "20 min", "1 h", "1 h 20" for a forecast slot. */
export function offsetLabel(t: (k: string, v?: Record<string, string | number>) => string, inMin: number) {
  if (inMin === 0) return t("plt.fc.now");
  if (inMin < 60) return t("plt.fc.min", { n: inMin });
  const h = Math.floor(inMin / 60);
  const m = inMin % 60;
  return m ? t("plt.fc.hrMin", { h, m }) : t("plt.fc.hr", { n: h });
}

/** Clock time in Nagpur, e.g. "4:40 pm". */
export function clockIst(iso: string, lang: string) {
  return new Date(iso).toLocaleTimeString(lang === "en" ? "en-IN" : `${lang}-IN`, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}
