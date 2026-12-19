"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { LogoMark } from "@/components/ui/Logo";
import { useI18n } from "@/lib/i18n/LanguageProvider";

/**
 * On a computer, SpotLens is shown the way people will use it: inside a phone.
 * The inline script in app/layout.tsx sets <html data-framed> before paint (wide screen, top
 * window, not a desktop-first page), CSS hides the normal page, and this component puts the
 * same URL in a 390 x 844 iframe. The iframe has its own viewport, so every page gets its
 * real mobile layout. Desktop-first pages (/nmc, /sign) open full width instead.
 */

const PHONE_W = 390;
const PHONE_H = 844;
const BEZEL = 12;
/** Pages built for big screens: never framed, and links to them break out of the phone. */
export const WIDE_PAGE = /^\/(nmc|sign)(\/|$)/;

export function DesktopFrame() {
  const { t } = useI18n();
  const [framed, setFramed] = useState(false);
  const [src, setSrc] = useState("/");
  const [scale, setScale] = useState(1);
  const [qr, setQr] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (document.documentElement.dataset.framed !== "1") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after mount
    setFramed(true);
    setSrc(window.location.pathname + window.location.search);
    QRCode.toDataURL(window.location.origin, { margin: 1, width: 240, color: { dark: "#17399a", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
    const fit = () => setScale(Math.min(1, (window.innerHeight - 48) / (PHONE_H + BEZEL * 2)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // Keep the address bar in step with the phone, and let desktop pages open full width.
  useEffect(() => {
    if (!framed) return;
    let last = "";
    const id = window.setInterval(() => {
      try {
        const loc = frameRef.current?.contentWindow?.location;
        if (!loc || loc.href === "about:blank") return;
        const path = loc.pathname + loc.search;
        if (path === last) return;
        last = path;
        if (WIDE_PAGE.test(loc.pathname)) {
          window.location.assign(path);
          return;
        }
        window.history.replaceState(null, "", path);
        const title = frameRef.current?.contentDocument?.title;
        if (title) document.title = title;
      } catch {
        // cross-origin page inside the phone (e.g. maps): leave the address bar alone
      }
    }, 400);
    return () => window.clearInterval(id);
  }, [framed]);

  if (!framed) return null;

  return createPortal(
    <div id="gp-desktop-frame" className="fixed inset-0 z-[100] overflow-hidden text-white" style={{ background: "radial-gradient(1200px 700px at 78% 20%, #2f63e8 0%, rgba(47,99,232,0) 60%), linear-gradient(135deg, #17399a 0%, #1f4fd1 55%, #1a43b3 100%)" }}>
      {/* soft lane lines in the background, like a road seen from above */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.08]" preserveAspectRatio="none" viewBox="0 0 100 100">
        <path d="M-5 70 L105 40" stroke="#fff" strokeWidth="0.25" strokeDasharray="2 1.5" fill="none" />
        <path d="M-5 85 L105 55" stroke="#fff" strokeWidth="0.25" strokeDasharray="2 1.5" fill="none" />
        <path d="M-5 100 L105 70" stroke="#fff" strokeWidth="0.25" strokeDasharray="2 1.5" fill="none" />
      </svg>

      <div className="relative mx-auto flex h-full max-w-6xl items-center justify-center gap-16 px-10">
        <aside className="hidden max-w-sm flex-1 lg:block">
          <div className="flex items-center gap-3">
            <LogoMark size={40} tone="inverse" />
            <span className="text-[26px] font-semibold tracking-tight">{t("app.name")}</span>
          </div>
          <p className="gp-kicker mt-10 text-white/70">{t("frame.kicker")}</p>
          <h1 className="gp-display mt-3 text-[44px] font-semibold">{t("frame.title")}</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-white/85">{t("frame.lead")}</p>

          <div className="mt-10 flex items-center gap-5">
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL
              <img src={qr} alt="" width={112} height={112} className="rounded-xl bg-white p-1.5" />
            )}
            <p className="text-[15px] leading-snug text-white/85">{t("frame.scan")}</p>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <a href="/nmc" className="gp-press inline-flex h-12 items-center rounded-xl bg-white px-5 text-[15px] font-semibold text-accent-deep hover:bg-accent-soft">
              {t("frame.dashboard")} ↗
            </a>
            <a href={`${src.split("?")[0]}?frame=0`} className="gp-press inline-flex h-12 items-center rounded-xl border border-white/35 px-5 text-[15px] font-semibold text-white hover:bg-white/10">
              {t("frame.full")}
            </a>
          </div>
        </aside>

        <div className="shrink-0" style={{ width: (PHONE_W + BEZEL * 2) * scale, height: (PHONE_H + BEZEL * 2) * scale }}>
          <div
            className="origin-top-left rounded-[56px] bg-[#0f1115] shadow-[0_40px_120px_-20px_rgba(10,20,60,0.65),0_0_0_1px_rgba(255,255,255,0.08)_inset]"
            style={{ width: PHONE_W + BEZEL * 2, height: PHONE_H + BEZEL * 2, padding: BEZEL, transform: `scale(${scale})` }}
          >
            <div className="relative h-full w-full overflow-hidden rounded-[44px] bg-canvas">
              <iframe
                ref={frameRef}
                src={src}
                title={t("app.name")}
                width={PHONE_W}
                height={PHONE_H}
                className="block h-full w-full border-0"
                allow="camera; microphone; geolocation; clipboard-write; fullscreen"
              />
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
