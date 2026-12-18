"use client";

import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LogoMark } from "@/components/ui/Logo";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import { nmc as nmcMessages } from "@/lib/i18n/messages/nmc";
import type { Lang } from "@/lib/i18n/types";
import type { ZoneDTO, ZonesResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { fmtHours } from "./format";
import { NmcHeader } from "./NmcHeader";

const AREA_ORDER = ["sitabuldi", "dharampeth", "sadar"];
const BLUE = "#1f4fd1";
const INK = "#18181b";
const MUTED = "#57534e";
const LINE = "#d6d3d1";
const RED = "#c81e1e";

/*
  The printed sign. Sized in mm/pt so the screen preview and the A4 print are the same object.
  Layout, top to bottom: authority strip, blue "P" + PARKING, lane name in three scripts,
  QR with crop marks, "don't park on the main road", footer.
*/
const SIGN_CSS = `
.qr-print { display: none; }
.qs { width: 210mm; height: 296mm; box-sizing: border-box; padding: 12mm 15mm 10mm; display: flex; flex-direction: column;
  background: #fff; color: ${INK}; overflow: hidden; font-family: var(--font-sans);
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.qs * { box-sizing: border-box; }
.qs-top { display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 3.5mm; border-bottom: 1.4mm solid ${BLUE}; }
.qs-auth-en { font-size: 10pt; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
.qs-auth-in { font-size: 10.5pt; font-weight: 600; color: ${MUTED}; margin-top: 1mm; line-height: 1.45; }
.qs-laneno { text-align: right; line-height: 1; }
.qs-laneno small { display: block; font-size: 8.5pt; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: ${MUTED}; }
.qs-laneno b { display: block; font-size: 30pt; font-weight: 700; letter-spacing: -0.02em; margin-top: 1mm; font-variant-numeric: tabular-nums; }

.qs-hero { display: flex; gap: 9mm; align-items: stretch; margin-top: 8mm; }
.qs-p { width: 64mm; height: 64mm; flex-shrink: 0; border-radius: 5mm; background: ${BLUE}; padding: 2.6mm; }
.qs-p-in { width: 100%; height: 100%; border: 1.3mm solid #fff; border-radius: 3.2mm; display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 150pt; font-weight: 700; line-height: 1; letter-spacing: -0.04em; font-family: var(--font-geist-sans), Arial, sans-serif; padding-bottom: 2mm; }
.qs-head { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.qs-parking { font-size: 46pt; font-weight: 700; letter-spacing: -0.025em; line-height: 0.95; text-transform: uppercase; }
.qs-parking-in { font-size: 21pt; font-weight: 700; line-height: 1.3; margin-top: 2.5mm; }
.qs-facts { margin-top: auto; border-top: 0.3mm solid ${LINE}; padding-top: 3mm; display: grid; grid-template-columns: auto 1fr; column-gap: 6mm; row-gap: 1.6mm; font-size: 12.5pt; align-items: baseline; }
.qs-facts dt { font-size: 8.5pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: ${MUTED}; }
.qs-facts dd { margin: 0; font-weight: 600; }
.qs-cap { display: inline-flex; align-items: center; gap: 1.5mm; margin-right: 5mm; font-variant-numeric: tabular-nums; }
.qs-cap svg { width: 7mm; height: 7mm; }

.qs-name { margin-top: 9mm; }
.qs-joins { font-size: 10.5pt; font-weight: 600; color: ${MUTED}; }
.qs-name-en { font-size: 30pt; font-weight: 700; line-height: 1.12; letter-spacing: -0.015em; margin-top: 1.5mm; }
.qs-name-in { font-size: 19pt; font-weight: 600; line-height: 1.4; margin-top: 1.5mm; }

.qs-scan { flex: 1; display: flex; align-items: center; gap: 10mm; margin-top: 7mm; border-top: 0.3mm solid ${LINE}; padding-top: 7mm; min-height: 0; }
.qs-qr { position: relative; width: 80mm; height: 80mm; flex-shrink: 0; padding: 5mm; }
.qs-qr i { position: absolute; width: 8mm; height: 8mm; border-color: ${BLUE}; border-style: solid; border-width: 0; }
.qs-qr i:nth-of-type(1) { top: 0; left: 0; border-top-width: 1.2mm; border-left-width: 1.2mm; }
.qs-qr i:nth-of-type(2) { top: 0; right: 0; border-top-width: 1.2mm; border-right-width: 1.2mm; }
.qs-qr i:nth-of-type(3) { bottom: 0; left: 0; border-bottom-width: 1.2mm; border-left-width: 1.2mm; }
.qs-qr i:nth-of-type(4) { bottom: 0; right: 0; border-bottom-width: 1.2mm; border-right-width: 1.2mm; }
.qs-qr-code, .qs-qr-code svg { display: block; width: 100%; height: 100%; }
.qs-steps { min-width: 0; }
.qs-step-en { font-size: 17pt; font-weight: 700; line-height: 1.22; letter-spacing: -0.01em; }
.qs-step-in { font-size: 13pt; font-weight: 600; line-height: 1.5; margin-top: 3mm; }
.qs-howto { font-size: 10pt; color: ${MUTED}; margin-top: 4mm; line-height: 1.45; }
.qs-url { font-family: var(--font-geist-mono), monospace; font-size: 10pt; color: ${BLUE}; font-weight: 600; margin-top: 3mm; word-break: break-all; }

.qs-warn { display: flex; align-items: center; gap: 5mm; margin-top: 6mm; padding: 3.5mm 0; border-top: 0.3mm solid ${LINE}; border-bottom: 0.3mm solid ${LINE}; }
.qs-warn svg { width: 13mm; height: 13mm; flex-shrink: 0; }
.qs-warn-en { font-size: 13pt; font-weight: 700; color: ${RED}; line-height: 1.25; }
.qs-warn-in { font-size: 11pt; font-weight: 600; line-height: 1.45; margin-top: 0.5mm; }

.qs-foot { display: flex; justify-content: space-between; align-items: center; gap: 6mm; padding-top: 3.5mm; font-size: 9pt; color: ${MUTED}; }
.qs-brand { display: inline-flex; align-items: center; gap: 2mm; font-weight: 700; color: ${INK}; font-size: 10pt; }
.qs-state { font-weight: 600; text-align: right; }
.qs-state.ok { color: #15803d; }

@media print {
  @page { size: A4 portrait; margin: 0; }
  html, body { background: #fff !important; }
  .qr-screen { display: none !important; }
  .qr-print { display: block !important; }
  .qr-print .qs { break-after: page; page-break-after: always; }
  .qr-print .qs:last-child { break-after: auto; page-break-after: auto; }
}
`;

const tr = (lang: Lang, key: string, vars?: Record<string, string | number>) => {
  const raw = nmcMessages[lang][key] ?? nmcMessages.en[key] ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : raw;
};

/** Line pictograms for the capacity row (2 px strokes, same language as the brand illustrations). */
function CarGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 16V11.5l1.8-4.2A2 2 0 0 1 8.6 6h6.8a2 2 0 0 1 1.8 1.3L19 11.5V16" />
      <path d="M4 16h16v2.5H4zM7 18.5V20M17 18.5V20M5 11.5h14" />
    </svg>
  );
}
function BikeGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="5.5" cy="16.5" r="3" />
      <circle cx="18.5" cy="16.5" r="3" />
      <path d="M5.5 16.5 9 10h5l4.5 6.5M14 10l-1.5-3H10M9 10l3 6.5h1.5" />
    </svg>
  );
}
/** The Indian "No Parking" regulatory sign: blue disc, red ring, red diagonal. */
function NoParkingGlyph() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <circle cx="24" cy="24" r="21" fill={BLUE} stroke={RED} strokeWidth="5" />
      <path d="M10 10 38 38" stroke={RED} strokeWidth="5" />
    </svg>
  );
}

/** One A4 sign. Fixed trilingual text (English, हिंदी, मराठी) regardless of the UI language. */
function Sign({ zone, svg, url }: { zone: ZoneDTO; svg: string | undefined; url: string }) {
  const fee = (l: Lang) => (zone.feePerHour ? tr(l, "nmc.qr.fee", { n: zone.feePerHour }) : tr(l, "nmc.qr.feeFree"));
  return (
    <article className="qs" aria-label={zone.nameEn}>
      <header className="qs-top">
        <div>
          <div className="qs-auth-en">{tr("en", "nmc.qr.authority")}</div>
          <div className="qs-auth-in">
            {tr("mr", "nmc.qr.authority")} · {tr("hi", "nmc.qr.authority")}
          </div>
        </div>
        <div className="qs-laneno">
          <small>{tr("en", "nmc.qr.lane")}</small>
          <b>{zone.id}</b>
        </div>
      </header>

      <section className="qs-hero">
        <div className="qs-p" aria-hidden>
          <div className="qs-p-in">P</div>
        </div>
        <div className="qs-head">
          <div className="qs-parking">{tr("en", "nmc.qr.parking")}</div>
          <div className="qs-parking-in">
            {tr("en", "nmc.qr.kicker")}
            <br />
            {tr("hi", "nmc.qr.kicker")} · {tr("mr", "nmc.qr.kicker")}
          </div>
          <dl className="qs-facts">
            <dt>Fee</dt>
            <dd>
              {fee("en")} · {fee("hi")} · {fee("mr")}
            </dd>
            <dt>Hours</dt>
            <dd>{fmtHours(zone.hours)}</dd>
            <dt>{tr("en", "nmc.qr.capacity")}</dt>
            <dd>
              {zone.capacity4w > 0 && (
                <span className="qs-cap">
                  <CarGlyph /> {zone.capacity4w}
                </span>
              )}
              {zone.capacity2w > 0 && (
                <span className="qs-cap">
                  <BikeGlyph /> {zone.capacity2w}
                </span>
              )}
            </dd>
          </dl>
        </div>
      </section>

      <section className="qs-name">
        {zone.joinsMainRoad && <div className="qs-joins">{tr("en", "nmc.qr.joins", { road: zone.joinsMainRoad })}</div>}
        <div className="qs-name-en">{zone.nameEn}</div>
        <div className="qs-name-in">{zone.nameHi}</div>
        {zone.nameMr !== zone.nameHi && <div className="qs-name-in" style={{ marginTop: 0 }}>{zone.nameMr}</div>}
      </section>

      <section className="qs-scan">
        <div className="qs-qr">
          <i />
          <i />
          <i />
          <i />
          {svg ? <div className="qs-qr-code" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="qs-qr-code" style={{ background: "#f4f3ef" }} />}
        </div>
        <div className="qs-steps">
          <div className="qs-step-en">{tr("en", "nmc.qr.scan")}</div>
          <div className="qs-step-in">{tr("hi", "nmc.qr.scan")}</div>
          <div className="qs-step-in" style={{ marginTop: "2mm" }}>{tr("mr", "nmc.qr.scan")}</div>
          <div className="qs-howto">{tr("en", "nmc.qr.howTo")}</div>
          <div className="qs-url">{url.replace(/^https?:\/\//, "")}</div>
        </div>
      </section>

      <section className="qs-warn">
        <NoParkingGlyph />
        <div>
          <div className="qs-warn-en">{tr("en", "nmc.qr.noMain")}</div>
          <div className="qs-warn-in">
            {tr("hi", "nmc.qr.noMain")} · {tr("mr", "nmc.qr.noMain")}
          </div>
        </div>
      </section>

      <footer className="qs-foot">
        <span className="qs-brand">
          <LogoMark size={20} /> GalliPark · {tr("en", "nmc.qr.pilot")}
        </span>
        <span className={`qs-state ${zone.verifiedByNmc ? "ok" : ""}`}>{zone.verifiedByNmc ? tr("en", "nmc.qr.verified") : tr("en", "nmc.qr.proposed")}</span>
      </footer>
    </article>
  );
}

export function QrSigns() {
  const { t, lang } = useI18n();
  const live = useLive<ZonesResponse>("/api/zones?vehicle=4w", 10 * 60000);
  const zones = useMemo(
    () => [...(live.data?.zones ?? [])].sort((a, b) => AREA_ORDER.indexOf(a.areaId) - AREA_ORDER.indexOf(b.areaId) || a.id - b.id),
    [live.data],
  );
  const [origin, setOrigin] = useState("");
  const [qr, setQr] = useState<Record<number, string>>({});
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [printTarget, setPrintTarget] = useState<{ id: number | null; n: number } | null>(null);

  // Origin + deep link (#zone-12 from the dashboard) are only known in the browser.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser-only values once
    setOrigin(window.location.origin);
    const m = window.location.hash.match(/^#zone-(\d+)$/);
    if (m) setSelectedId(Number(m[1]));
  }, []);

  // QR codes as SVG, generated in the browser so they point at whichever host serves this page.
  useEffect(() => {
    if (!origin || !zones.length) return;
    let cancelled = false;
    Promise.all(
      zones.map(async (z) => [z.id, await QRCode.toString(`${origin}/r/${z.id}`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: INK, light: "#ffffff" } })] as const),
    ).then((pairs) => {
      if (!cancelled) setQr(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [origin, zones]);

  useEffect(() => {
    if (!selectedId || !zones.length) return;
    document.getElementById(`zone-${selectedId}`)?.scrollIntoView({ block: "center" });
  }, [selectedId, zones.length]);

  useEffect(() => {
    if (!printTarget) return;
    const raf = requestAnimationFrame(() => window.print());
    return () => cancelAnimationFrame(raf);
  }, [printTarget]);
  useEffect(() => {
    const done = () => setPrintTarget(null);
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, []);

  const ready = zones.length > 0 && zones.every((z) => qr[z.id]);
  const toPrint = printTarget?.id != null ? zones.filter((z) => z.id === printTarget.id) : zones;
  const preview = zones.find((z) => z.id === selectedId) ?? zones[0] ?? null;
  const urlFor = (id: number) => `${origin}/r/${id}`;

  // Group rows by area so the list reads like a print run per ward.
  const groups = AREA_ORDER.map((a) => ({ area: a, zones: zones.filter((z) => z.areaId === a) })).filter((g) => g.zones.length);

  return (
    <>
      <style>{SIGN_CSS}</style>
      <NmcHeader current="qr" />
      <main className="qr-screen mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="gp-kicker text-accent">{t("nmc.qr.eyebrow")}</p>
            <h1 className="gp-display mt-3 text-4xl font-semibold text-ink sm:text-5xl">{t("nmc.qr.title")}</h1>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">{t("nmc.qr.subtitle")}</p>
          </div>
          <Button size="lg" className="gp-press shrink-0" disabled={!ready} onClick={() => setPrintTarget({ id: null, n: Date.now() })}>
            <PrintIcon />
            {t("nmc.qr.printAll", { n: zones.length })}
          </Button>
        </div>

        {live.error && !zones.length && <p className="mt-10 text-[15px] text-full">{t("error.generic")}</p>}

        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            {!zones.length && !live.error && (
              <div className="space-y-px" aria-busy>
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="h-[72px] animate-pulse bg-wash" />
                ))}
              </div>
            )}
            {groups.map((g) => (
              <section key={g.area} className="mb-10 last:mb-0">
                <h2 className="flex items-baseline justify-between border-b border-line-strong pb-2">
                  <span className="text-lg font-semibold text-ink">{t(`area.${g.area}`)}</span>
                  <span className="text-[13px] text-faint">{t("nmc.qr.count", { n: g.zones.length })}</span>
                </h2>
                <ul className="divide-y divide-line">
                  {g.zones.map((z) => {
                    const on = selectedId === z.id || (selectedId == null && preview?.id === z.id);
                    return (
                      <li key={z.id} id={`zone-${z.id}`} className={`relative flex scroll-mt-24 items-center gap-4 py-3 transition-colors ${on ? "bg-accent-soft" : "hover:bg-wash"}`}>
                        {on && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden />}
                        <button type="button" onClick={() => setSelectedId(z.id)} aria-pressed={on} className="flex min-h-12 min-w-0 flex-1 items-center gap-4 pl-3 text-left">
                          <span className="h-12 w-12 shrink-0 bg-white p-1 ring-1 ring-line">
                            {qr[z.id] ? <span className="block h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr[z.id] }} /> : <span className="block h-full w-full bg-wash" />}
                          </span>
                          <span className="min-w-0">
                            <span className={`block truncate text-[16px] font-semibold ${on ? "text-accent-deep" : "text-ink"}`}>{localName(z, lang)}</span>
                            <span className="mt-0.5 block truncate text-[13px] text-muted">
                              <span className="tabular-nums">#{z.id}</span>
                              {z.joinsMainRoad ? ` · ${z.joinsMainRoad}` : ""} ·{" "}
                              <span className={z.verifiedByNmc ? "text-free" : "text-faint"}>{z.verifiedByNmc ? t("badge.nmcVerified") : t("badge.proposed")}</span>
                            </span>
                          </span>
                        </button>
                        <Button
                          variant="secondary"
                          size="md"
                          className="gp-press mr-2 shrink-0"
                          disabled={!qr[z.id]}
                          onClick={() => {
                            setSelectedId(z.id);
                            setPrintTarget({ id: z.id, n: Date.now() });
                          }}
                        >
                          {t("nmc.qr.print")}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          {preview && (
            <div className="hidden lg:block">
              <div className="sticky top-24">
                <div className="mb-3 flex items-baseline justify-between">
                  <span className="gp-kicker text-faint">{t("nmc.qr.preview")}</span>
                  <span className="text-[13px] text-faint">A4 · 210 × 297 mm</span>
                </div>
                {/* A4 at 48 % scale, on a sheet of paper */}
                <div className="overflow-hidden bg-white shadow-float ring-1 ring-line" style={{ width: "calc(210mm * 0.48)", height: "calc(296mm * 0.48)" }}>
                  <div style={{ transform: "scale(0.48)", transformOrigin: "top left" }}>
                    <Sign zone={preview} svg={qr[preview.id]} url={urlFor(preview.id)} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <div className="qr-print" aria-hidden>
        {toPrint.map((z) => (
          <Sign key={z.id} zone={z} svg={qr[z.id]} url={urlFor(z.id)} />
        ))}
      </div>
    </>
  );
}

function PrintIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2" />
      <path d="M6 14h12v7H6z" />
    </svg>
  );
}
