"use client";

// Resident flag (PRD S5): <FlagLaneButton zoneId={7} />
// A quiet "Report a problem" link that opens a small sheet with five plain choices and an
// optional note. Sends POST /api/flags (anonymous device id, 3 per hour) for NMC review.

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { getDeviceId } from "@/lib/device";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { FLAG_KINDS, FLAG_NOTE_MAX, type FlagKind } from "@/lib/platform/flags";
import { CheckIcon, CloseIcon, FlagIcon } from "./icons";

type Phase = "pick" | "sending" | "done";

export function FlagLaneButton({ zoneId, className = "" }: { zoneId: number; className?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 text-sm text-muted underline-offset-4 transition-colors hover:text-ink hover:underline ${className}`}
      >
        <FlagIcon />
        {t("plt.flag.button")}
      </button>
      {open && <FlagSheet zoneId={zoneId} onClose={() => setOpen(false)} />}
    </>
  );
}

function FlagSheet({ zoneId, onClose }: { zoneId: number; onClose: () => void }) {
  const { t } = useI18n();
  const titleId = useId();
  const [kind, setKind] = useState<FlagKind | null>(null);
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<Phase>("pick");
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Escape closes; focus the panel on open; lock page scroll behind the sheet.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  async function send() {
    if (!kind) return;
    setPhase("sending");
    setError(null);
    try {
      const res = await fetch("/api/flags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ zoneId, kind, note: note.trim() || undefined, deviceId: getDeviceId() }),
      });
      if (res.status === 429) throw new Error(t("plt.flag.limit"));
      if (!res.ok) throw new Error(navigator.onLine ? t("error.generic") : t("error.offline"));
      setPhase("done");
    } catch (e) {
      setError((e as Error).message);
      setPhase("pick");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="presentation">
      <button type="button" aria-label={t("action.close")} onClick={onClose} className="absolute inset-0 bg-ink/20" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-float outline-none sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold text-ink">
            {phase === "done" ? t("plt.flag.thanks") : t("plt.flag.title")}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("action.close")} className="-mr-2 -mt-1 rounded-lg p-2 text-muted hover:bg-wash hover:text-ink">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {phase === "done" ? (
          <div className="mt-4">
            <p className="flex items-start gap-2 text-muted">
              <CheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-free" />
              {t("plt.flag.thanksBody")}
            </p>
            <Button className="mt-6 w-full" size="lg" onClick={onClose}>
              {t("action.close")}
            </Button>
          </div>
        ) : (
          <>
            <fieldset className="mt-3">
              <legend className="sr-only">{t("plt.flag.title")}</legend>
              <ul className="divide-y divide-line border-y border-line">
                {FLAG_KINDS.map((k) => {
                  const checked = kind === k;
                  return (
                    <li key={k}>
                      <label className="flex min-h-13 cursor-pointer items-center gap-3 py-3 text-[15px]">
                        <input type="radio" name="flag-kind" value={k} checked={checked} onChange={() => setKind(k)} className="h-5 w-5 accent-[var(--color-accent)]" />
                        <span className={checked ? "font-medium text-ink" : "text-ink"}>{t(`plt.flag.kind.${k}`)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>

            <label className="mt-4 block">
              <span className="flex items-baseline justify-between text-sm text-muted">
                {t("plt.flag.note")}
                <span className="text-xs text-faint">{t("plt.flag.chars", { n: FLAG_NOTE_MAX - note.length })}</span>
              </span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, FLAG_NOTE_MAX))}
                rows={2}
                maxLength={FLAG_NOTE_MAX}
                placeholder={t("plt.flag.notePlaceholder")}
                className="mt-1.5 w-full resize-none rounded-xl border border-line px-3 py-2.5 text-[15px] placeholder:text-faint focus:border-accent focus:outline-none"
              />
            </label>

            {error && (
              <p role="alert" className="mt-3 text-sm text-full">
                {error}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <Button variant="secondary" size="lg" className="flex-1" onClick={onClose}>
                {t("plt.flag.cancel")}
              </Button>
              <Button size="lg" className="flex-[2]" disabled={!kind || phase === "sending"} onClick={send}>
                {phase === "sending" ? t("plt.flag.sending") : t("plt.flag.send")}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
