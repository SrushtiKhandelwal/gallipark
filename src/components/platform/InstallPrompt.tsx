"use client";

// A quiet "Add GalliPark to your home screen · Install · ✕" line (PRD D9).
//   <InstallPrompt />
// Shows only when the browser offers installation (Chrome/Edge/Android: beforeinstallprompt)
// or on iPhone Safari (with "Tap Share, then Add to Home Screen"). Hidden once installed or
// dismissed (localStorage gp.installDismissed).

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { useLocalValue, writeLocal } from "@/lib/platform/storage";
import { CloseIcon, PhoneIcon } from "./icons";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "gp.installDismissed";

export function InstallPrompt({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const dismissed = useLocalValue(DISMISS_KEY) === "1";
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;

    // iPhone / iPad Safari has no install event; show the manual hint instead.
    const ua = navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the browser environment
    if (isIos && isSafari) setIos(true);

    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep Chrome's mini-infobar away; we show our own quiet line
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      writeLocal(DISMISS_KEY, "1");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (dismissed || (!deferred && !ios)) return null;

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    setDeferred(null);
    if (choice?.outcome === "accepted") writeLocal(DISMISS_KEY, "1");
  }

  return (
    <div className={`flex items-center gap-3 border-y border-line py-2.5 text-sm ${className}`} role="region" aria-label={t("plt.install.text")}>
      <PhoneIcon className="h-4 w-4 shrink-0 text-accent" />
      <p className="min-w-0 flex-1 text-ink">
        {t("plt.install.text")}
        {ios && !deferred && <span className="block text-xs text-muted">{t("plt.install.ios")}</span>}
      </p>
      {deferred && (
        <button type="button" onClick={install} className="shrink-0 font-medium text-accent underline-offset-4 hover:underline">
          {t("plt.install.button")}
        </button>
      )}
      <button
        type="button"
        onClick={() => writeLocal(DISMISS_KEY, "1")}
        aria-label={t("plt.install.dismiss")}
        title={t("plt.install.dismiss")}
        className="-mr-1 shrink-0 rounded-md p-1.5 text-faint hover:bg-wash hover:text-ink"
      >
        <CloseIcon />
      </button>
    </div>
  );
}
