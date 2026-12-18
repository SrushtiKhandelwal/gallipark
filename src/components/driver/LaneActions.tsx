"use client";

import { useState } from "react";
import type { ZoneStatus } from "@/lib/availability";
import { postJson } from "@/lib/device";
import { formatClock } from "@/lib/driver/areas";
import { checkIn, leaveParking, useParked, useVehicle } from "@/lib/driver/store";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { ZoneDTO } from "@/lib/types";
import { STATUS_COLOR } from "@/components/ui/StatusMark";
import { Button } from "@/components/ui/Button";
import { CheckIcon } from "./bits";

const STATUSES: ZoneStatus[] = ["free", "filling", "full"];

/** Solid road-sign colours for the giant QR buttons: white text, readable in direct sun. */
const HUGE_CLASS: Record<ZoneStatus, string> = {
  free: "bg-free text-white hover:bg-[#166534]",
  filling: "bg-filling text-white hover:bg-[#92400e]",
  full: "bg-full text-white hover:bg-[#991b1b]",
};
const SENT_CLASS: Record<ZoneStatus, string> = {
  free: "border-free bg-free-soft",
  filling: "border-filling bg-filling-soft",
  full: "border-full bg-full-soft",
};
const TEXT_CLASS: Record<ZoneStatus, string> = { free: "text-free", filling: "text-filling", full: "text-full" };

/**
 * One-tap Free / Filling / Full.
 * size "md": a row of three for the lane panel. size "huge": stacked giant buttons for QR signs.
 */
export function ReportButtons({
  zoneId,
  source,
  size = "md",
  onDone,
}: {
  zoneId: number;
  source: "driver" | "qr";
  size?: "md" | "huge";
  onDone?: (status: ZoneStatus) => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<ZoneStatus | null>(null);
  const [sent, setSent] = useState<ZoneStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function report(status: ZoneStatus) {
    setBusy(status);
    setError(null);
    try {
      await postJson("/api/reports", { zoneId, status, source });
      setSent(status);
      onDone?.(status);
    } catch (e) {
      const msg = (e as Error).message;
      if (/already reported/i.test(msg)) setError(t("drv.report.cooldown"));
      else setError(navigator.onLine ? t("error.generic") : t("error.offline"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className={size === "huge" ? "flex flex-col gap-3" : "grid grid-cols-3 gap-2"}>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy !== null}
            onClick={() => report(s)}
            aria-label={t("drv.report.aria", { status: t(`status.${s}`) })}
            className={
              size === "huge"
                ? `gp-press flex h-24 w-full items-center gap-5 rounded-2xl px-6 text-left text-[28px] font-semibold disabled:opacity-70 ${HUGE_CLASS[s]}`
                : `gp-press flex h-14 items-center justify-center rounded-xl border-[1.5px] px-1 text-[15px] font-semibold disabled:opacity-60 ${
                    sent === s ? SENT_CLASS[s] : "border-line-strong bg-surface hover:bg-wash"
                  }`
            }
          >
            {size === "huge" ? (
              <>
                <span className="h-7 w-7 shrink-0 rounded-full border-[3px] border-white/90" aria-hidden />
                <span className="flex-1">{t(`status.${s}`)}</span>
                {busy === s && <span className="text-base font-medium">{t("drv.wait")}</span>}
              </>
            ) : (
              <span className={`inline-flex items-center gap-2 ${TEXT_CLASS[s]}`}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLOR[s] }} aria-hidden />
                {busy === s ? t("drv.wait") : t(`status.${s}`)}
              </span>
            )}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="min-h-6">
        {sent && !error && size === "md" && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[15px] font-medium text-free">
            <CheckIcon size={18} />
            {t("drv.report.thanks")}
          </p>
        )}
        {error && <p className="mt-2 text-[15px] text-filling">{error}</p>}
      </div>
    </div>
  );
}

/** "I parked here" / "You parked here · I left". One open parking at a time. */
export function ParkButton({ zone, onChange, size = "lg" }: { zone: ZoneDTO; onChange?: () => void; size?: "lg" | "xl" }) {
  const { t, lang } = useI18n();
  const parked = useParked();
  const [vehicle] = useVehicle();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const here = parked?.zoneId === zone.id;

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChange?.();
    } catch {
      setError(navigator.onLine ? t("error.generic") : t("error.offline"));
    } finally {
      setBusy(false);
    }
  }

  if (here && parked) {
    return (
      <div className="rounded-2xl border border-free/30 bg-free-soft px-4 py-3.5">
        <p className="flex items-center gap-2 text-[17px] font-semibold text-ink">
          <CheckIcon className="text-free" />
          {t("drv.park.youParked", { time: formatClock(parked.parkedAt, lang) })}
        </p>
        <p className="mt-0.5 text-[15px] text-muted">{t("drv.park.leaveHint")}</p>
        <Button variant="secondary" size={size} className="mt-3 w-full" disabled={busy} onClick={() => run(() => leaveParking(parked))}>
          {busy ? t("drv.wait") : t("drv.parked.left")}
        </Button>
        {error && <p className="mt-2 text-[15px] text-full">{error}</p>}
      </div>
    );
  }

  return (
    <div>
      <Button variant="secondary" size={size} className="w-full" disabled={busy} onClick={() => run(() => checkIn(zone, vehicle))}>
        <CheckIcon />
        {busy ? t("drv.wait") : t("drv.park.here")}
      </Button>
      {parked && !here && <p className="mt-2 text-sm text-muted">{t("drv.park.moveHint")}</p>}
      {error && <p className="mt-2 text-[15px] text-full">{error}</p>}
    </div>
  );
}
