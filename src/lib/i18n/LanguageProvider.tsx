"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { camera } from "./messages/camera";
import { common } from "./messages/common";
import { driver } from "./messages/driver";
import { nmc } from "./messages/nmc";
import { platform } from "./messages/platform";
import { reach } from "./messages/reach";
import { LANGS, type Dict, type Lang } from "./types";

const ALL: Record<Lang, Dict> = {
  en: { ...common.en, ...camera.en, ...driver.en, ...nmc.en, ...reach.en, ...platform.en },
  hi: { ...common.hi, ...camera.hi, ...driver.hi, ...nmc.hi, ...reach.hi, ...platform.hi },
  mr: { ...common.mr, ...camera.mr, ...driver.mr, ...nmc.mr, ...reach.mr, ...platform.mr },
};

const STORAGE_KEY = "gp.lang";

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Translate a key; falls back to English, then to the key itself. */
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<Ctx | null>(null);

function format(text: string, vars?: Record<string, string | number>) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // Language comes from ?lang= (QR signs, shared links) or the saved choice.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const pick = [fromUrl, saved].find((v): v is Lang => !!v && (LANGS as readonly string[]).includes(v));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from browser storage
    if (pick) setLangState(pick);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(STORAGE_KEY, l);
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => format(ALL[lang][key] ?? ALL.en[key] ?? key, vars),
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useI18n must be used inside <LanguageProvider>");
  return ctx;
}

/** Pick the right name field for the current language. */
export function localName(obj: { nameEn: string; nameHi: string; nameMr: string }, lang: Lang) {
  return lang === "hi" ? obj.nameHi : lang === "mr" ? obj.nameMr : obj.nameEn;
}
