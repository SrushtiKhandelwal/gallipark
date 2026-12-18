// Translate in a specific language without touching the user's chosen language
// (signboard rotation, server-side bot replies). Same dictionaries as useI18n.
import { common } from "@/lib/i18n/messages/common";
import { reach } from "@/lib/i18n/messages/reach";
import type { Dict, Lang } from "@/lib/i18n/types";

const DICTS: Record<Lang, Dict> = {
  en: { ...common.en, ...reach.en },
  hi: { ...common.hi, ...reach.hi },
  mr: { ...common.mr, ...reach.mr },
};

export function tIn(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const text = DICTS[lang][key] ?? DICTS.en[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function nameIn(obj: { nameEn: string; nameHi: string; nameMr: string }, lang: Lang) {
  return lang === "hi" ? obj.nameHi : lang === "mr" ? obj.nameMr : obj.nameEn;
}
