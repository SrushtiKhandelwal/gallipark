"use client";

import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { PSign } from "@/components/brand/PSign";
import { LANGS, type Lang } from "@/lib/i18n/types";
import { type Dir, topFreeLanes } from "@/lib/reach/lanes";
import { nameIn, tIn } from "@/lib/reach/translate";
import type { AreasResponse, ZonesResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { useNow } from "@/lib/useNow";

const ROTATE_MS = 8000;
const LANG_NAMES: Record<Lang, string> = { en: "EN", hi: "हिंदी", mr: "मराठी" };
const clock = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/**
 * Chowk signboard (R1): a full-screen, light, high-contrast live sign for a cheap TV at a junction.
 * Top 3 side lanes with free space, direction arrow from the chowk, walk time; refreshes every 15 s
 * and rotates English → हिंदी → मराठी every 8 s.
 */
export function SignBoard({ area }: { area: "sitabuldi" | "dharampeth" | "sadar" }) {
  const { data: zonesRes, error } = useLive<ZonesResponse>(`/api/zones?area=${area}&vehicle=4w`);
  const { data: areasRes } = useLive<AreasResponse>("/api/areas?vehicle=4w", 60000);
  const now = useNow(1000);
  const [langIdx, setLangIdx] = useState(0);
  const [host, setHost] = useState("");
  const [qr, setQr] = useState("");
  const [fullscreen, setFullscreen] = useState(false);

  const lang = LANGS[langIdx % LANGS.length];
  const t = (key: string, vars?: Record<string, string | number>) => tIn(lang, key, vars);

  useEffect(() => {
    const id = setInterval(() => setLangIdx((i) => (i + 1) % LANGS.length), ROTATE_MS);
    return () => clearInterval(id);
  }, []);

  // Link + QR to the live area map (built after mount so it uses the real host).
  useEffect(() => {
    const url = `${window.location.origin}/area/${area}`;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- host is only known in the browser
    setHost(window.location.host);
    QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#18181b", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [area]);

  // Keep a TV/tablet screen awake while the sign is showing.
  useEffect(() => {
    type WakeLock = { release(): Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<WakeLock> } };
    let lock: WakeLock | null = null;
    const grab = () => {
      if (document.visibilityState === "visible") nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    };
    grab();
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("visibilitychange", grab);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      document.removeEventListener("visibilitychange", grab);
      document.removeEventListener("fullscreenchange", onFs);
      void lock?.release().catch(() => {});
    };
  }, []);

  const areaInfo = areasRes?.areas.find((a) => a.id === area) ?? null;
  const lanes = useMemo(
    () => (zonesRes ? topFreeLanes(zonesRes.zones, areaInfo ? { lat: areaInfo.lat, lng: areaInfo.lng } : null, 3) : []),
    [zonesRes, areaInfo],
  );
  const areaName = areaInfo ? nameIn(areaInfo, lang) : t(`area.${area}`);
  const updated = zonesRes ? clock.format(new Date(zonesRes.at)) : "";

  return (
    <main lang={lang} className="flex min-h-dvh flex-col bg-white text-ink lg:h-dvh lg:overflow-hidden" style={{ lineHeight: 1.25 }}>
      {/* Header: the parking sign, place, clock. A heavy blue rule underneath, like a road sign's band. */}
      <header className="flex items-center justify-between gap-6 border-b-[0.9vh] border-accent px-[4vw] py-[2.2vh]">
        <div className="flex min-w-0 items-center gap-[1.4vw]">
          <PSign size={64} className="h-[max(2.75rem,min(5vw,8vh))] w-[max(2.75rem,min(5vw,8vh))] shrink-0" />
          <span className="min-w-0">
            <span style={{ lineHeight: 1.1 }} className="block truncate text-[max(1.25rem,min(2.8vw,4.4vh))] font-bold tracking-tight">{areaName}</span>
            <span style={{ lineHeight: 1.3 }} className="block text-[max(0.9rem,min(1.5vw,2.4vh))] font-semibold text-muted">
              {t("app.name")} · {t("sign.sub", { area: areaName })}
            </span>
          </span>
        </div>
        <time style={{ lineHeight: 1 }} className="gp-num shrink-0 text-[max(1.5rem,min(3.6vw,6vh))] font-semibold" suppressHydrationWarning>
          {now ? clock.format(new Date(now)) : ""}
        </time>
      </header>

      <section className="px-[4vw] pt-[3vh]">
        <h1 style={{ lineHeight: 1.05 }} className="text-[max(2.25rem,min(6.4vw,9vh))] font-bold tracking-tight">
          {t("sign.heading")}
        </h1>
      </section>

      <ol className="mt-[2vh] flex flex-1 flex-col justify-center px-[4vw]">
        {!zonesRes && !error && <li style={{ lineHeight: 1.25 }} className="border-t-[0.35vh] border-ink py-[3vh] text-[max(1.25rem,min(3vw,4.5vh))] text-muted">{t("loading")}</li>}
        {!zonesRes && error && <li style={{ lineHeight: 1.25 }} className="border-t-[0.35vh] border-ink py-[3vh] text-[max(1.25rem,min(3vw,4.5vh))] text-muted">{t("sign.reconnecting")}</li>}
        {zonesRes && lanes.length === 0 && (
          <li style={{ lineHeight: 1.25 }} className="border-t-[0.35vh] border-ink py-[3vh] text-[max(1.5rem,min(3.6vw,5.5vh))] font-semibold text-full">{t("sign.none")}</li>
        )}
        {lanes.map((l, i) => (
          <li
            key={l.zone.id}
            className={`grid grid-cols-[auto_1fr_auto] items-center gap-[3vw] py-[1.6vh] ${i === 0 ? "border-t-[0.35vh] border-ink" : "border-t border-line-strong"} last:border-b last:border-b-line-strong`}
          >
            <DirArrow dir={l.dir} label={t(`dir.${l.dir}`)} />
            <span className="min-w-0">
              <span style={{ lineHeight: 1.3 }} className="block truncate text-[max(1.5rem,min(3.8vw,5.8vh))] font-bold tracking-tight">{nameIn(l.zone, lang)}</span>
              <span style={{ lineHeight: 1.25 }} className="mt-[0.6vh] block text-[max(1rem,min(2.2vw,3.3vh))] font-medium text-muted">
                <b className="font-bold text-ink">{t("time.walkMin", { n: l.walkMin })}</b> · {t(`dir.${l.dir}`)}
              </span>
            </span>
            <span className="flex items-baseline gap-[0.8vw] text-right">
              <span style={{ lineHeight: 1 }} className="gp-num block text-[max(3rem,min(8vw,11vh))] font-bold text-free">{l.freeSpots}</span>
              <span style={{ lineHeight: 1.1 }} className="block text-[max(1rem,min(2vw,3vh))] font-bold text-free">{t("sign.freeCars")}</span>
            </span>
          </li>
        ))}
      </ol>

      <footer className="mt-[2.5vh] flex items-end justify-between gap-[3vw] border-t border-line-strong px-[4vw] pb-[2.6vh] pt-[2vh]">
        <div className="flex items-center gap-[1.6vw]">
          {qr && <span className="block h-[max(4.5rem,min(8vw,13vh))] w-[max(4.5rem,min(8vw,13vh))] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />}
          <span>
            <span style={{ lineHeight: 1.25 }} className="block text-[max(1.1rem,min(2.2vw,3.3vh))] font-bold">{t("sign.scan")}</span>
            <span style={{ lineHeight: 1.25 }} className="block font-mono text-[max(0.95rem,min(1.6vw,2.5vh))] font-semibold text-accent">
              {host}/area/{area}
            </span>
          </span>
        </div>
        <div className="text-right">
          <div style={{ lineHeight: 1.25 }} className="flex justify-end gap-[1.4vw] text-[max(1rem,min(2vw,3vh))] font-bold" aria-hidden>
            {LANGS.map((l) => (
              <span key={l} className={l === lang ? "text-ink underline decoration-accent decoration-[0.4vh] underline-offset-[0.35em]" : "text-faint"}>
                {LANG_NAMES[l]}
              </span>
            ))}
          </div>
          <div style={{ lineHeight: 1.25 }} className="mt-[1vh] flex items-center justify-end gap-2 text-[max(0.8rem,min(1.2vw,1.9vh))] text-muted">
            <span className="gp-live-dot text-free-paint" aria-hidden />
            {updated && t("sign.updated", { time: updated })} · {t("simulated.note")}
            {!fullscreen && (
              <button
                type="button"
                onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
                className="no-print ml-2 rounded-lg border border-line-strong px-2.5 py-1 text-[0.9em] font-medium text-muted hover:bg-wash hover:text-ink"
              >
                {t("sign.fullscreen")}
              </button>
            )}
          </div>
        </div>
      </footer>
    </main>
  );
}

const DIR_DEG: Record<Dir, number> = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };

/** A road-sign arrow: thick, rounded, rotated to the lane's direction from the chowk. */
function DirArrow({ dir, label }: { dir: Dir; label: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label={label}
      className="h-[max(3rem,min(7vw,10vh))] w-[max(3rem,min(7vw,10vh))] text-accent"
      style={{ transform: `rotate(${DIR_DEG[dir]}deg)` }}
    >
      <path d="M24 42V8M10 21 24 7l14 14" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
