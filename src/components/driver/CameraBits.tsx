"use client";

import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { ZoneDTO } from "@/lib/types";
import { useNow } from "@/lib/useNow";

/** A plain stroke camera (CCTV on a pole bracket). Never inside a tinted box. */
export function CameraIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 7.5 15.5 4l1.6 5.6L4.6 13.1Z" />
      <path d="M17.1 6.4 20.5 5.5M7.5 12.3l1 3.7H4v4" />
      <circle cx="13.6" cy="7" r="0.6" fill="currentColor" />
    </svg>
  );
}

/** True when a camera node counted this lane recently (the engine marks the lane basis "camera"). */
export function isCameraLane(zone: ZoneDTO) {
  return zone.availability.basis === "camera" && !!zone.camera;
}

/** "40 s ago" / "3 min ago", refreshed every 5 s so camera lanes feel live. */
export function useCountedAgo(iso: string | null) {
  const { t } = useI18n();
  const now = useNow(5000);
  if (!iso || !now) return "";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 5) return t("time.justNow");
  if (s < 60) return t("drv.cam.secAgo", { n: s });
  const min = Math.round(s / 60);
  if (min < 60) return t("time.minAgo", { n: min });
  return t("time.hrAgo", { n: Math.round(min / 60) });
}

/** The lane-row marker: camera icon + "Camera · live · counted 40 s ago". Shown instead of the confidence line. */
export function CameraLiveLine({ zone, className = "" }: { zone: ZoneDTO; className?: string }) {
  const { t } = useI18n();
  const ago = useCountedAgo(zone.camera?.lastSeenAt ?? zone.availability.lastReportAt);
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] ${className}`}>
      <CameraIcon size={15} className="text-accent" />
      <span className="font-semibold text-accent-deep">{t("drv.cam.live")}</span>
      <span className="gp-live-dot text-free-paint" aria-hidden />
      {ago && <span className="text-muted">{t("drv.cam.counted", { ago })}</span>}
    </span>
  );
}

/**
 * Lane detail block: who counted, what they counted, when, and the privacy promise.
 * Shown only for lanes with a camera node; an offline camera says so honestly.
 */
export function CameraBlock({ zone, className = "" }: { zone: ZoneDTO; className?: string }) {
  const { t } = useI18n();
  const cam = zone.camera;
  const ago = useCountedAgo(cam?.lastSeenAt ?? null);
  if (!cam) return null;
  const live = isCameraLane(zone);
  const who = cam.kind !== "city" && cam.host ? t("drv.cam.block.at", { name: cam.name, host: cam.host }) : cam.name;

  return (
    <section className={`border-l-[3px] pl-4 ${live ? "border-accent" : "border-line-strong"} ${className}`} aria-labelledby="cam-block-h">
      <div className="flex items-center gap-2">
        <CameraIcon size={20} className={live ? "text-accent" : "text-faint"} />
        <h3 id="cam-block-h" className="gp-kicker text-accent">
          {live ? t("drv.cam.block.kicker") : t("drv.cam.block.offline")}
        </h3>
        {live && <span className="gp-live-dot text-free-paint" aria-hidden />}
      </div>
      <p className="mt-2 text-[17px] leading-snug text-ink">
        {who}
        {live && cam.vehicles != null && (
          <>
            {" — "}
            <span className="font-semibold">{t("drv.cam.block.count", { n: cam.vehicles, spots: cam.spotsInView })}</span>
            {ago && <span className="text-muted">, {ago}</span>}
          </>
        )}
      </p>
      <p className="mt-1.5 text-[15px] font-medium text-free">{t("drv.cam.block.privacy")}</p>
    </section>
  );
}
