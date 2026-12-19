"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import { ConflictList, ExportLinks, FlagReviewQueue } from "@/components/platform/FlagReviewQueue";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { NmcOverview } from "@/lib/server/nmc";
import type { Vehicle, ZonesResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { fmtDay, fmtPct, fmtTime, relChange } from "./format";
import { CameraNetwork } from "./CameraNetwork";
import { KpiRow } from "./KpiRow";
import { NmcCharts } from "./NmcCharts";
import { NmcHeader } from "./NmcHeader";
import { Recommendations } from "./Recommendations";
import { SpilloverForm } from "./SpilloverForm";
import { ZonePanel } from "./ZonePanel";
import { ZoneTable } from "./ZoneTable";

const ZoneMap = dynamic(() => import("@/components/map/ZoneMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-canvas" />,
});

const AREAS = ["all", "sitabuldi", "dharampeth", "sadar"] as const;

function Section({ id, index, title, sub, children, aside }: { id: string; index: number; title: string; sub?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section id={id} className="mt-20 scroll-mt-24 sm:mt-24">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <div className="gp-num text-[13px] font-semibold text-accent">{String(index).padStart(2, "0")}</div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">{title}</h2>
          {sub && <p className="mt-2 text-[15px] leading-relaxed text-muted">{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** One editorial sentence with the outcome numbers set in colour. Only shown when spillover actually fell. */
function Headline({ data }: { data: NmcOverview }) {
  const { t } = useI18n();
  const k = data.kpis;
  const change = relChange(k.spillover.value, k.spillover.baseline);
  if (change == null || change >= 0 || k.utilisation.pilotAvg == null || k.utilisation.baseline == null) return null;
  const vars = { pct: fmtPct(-change), before: fmtPct(k.utilisation.baseline), after: fmtPct(k.utilisation.pilotAvg) };
  const marked = t("nmc.headline", { pct: "\u0000pct\u0000", before: "\u0000before\u0000", after: "\u0000after\u0000" });
  return (
    <p className="gp-display max-w-4xl text-[26px] font-semibold text-ink sm:text-[34px]">
      {marked.split("\u0000").map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className={`tabular-nums ${part === "pct" ? "text-free" : part === "after" ? "text-accent" : "text-muted"}`}>
            {vars[part as keyof typeof vars]}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </p>
  );
}

/** Segmented text control with hairline separators (no pills). */
function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex w-full shrink-0 self-start overflow-hidden rounded-xl border border-line-strong bg-white text-[14px] sm:inline-flex sm:w-auto sm:text-[15px] lg:self-auto">
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`gp-press h-11 min-w-0 flex-1 px-2 font-medium sm:flex-none sm:px-4 transition-colors ${i > 0 ? "border-l border-line" : ""} ${value === o.value ? "bg-accent-soft text-accent-deep" : "text-muted hover:bg-wash hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function NmcDashboard() {
  const { t, lang } = useI18n();
  const [area, setArea] = useState<(typeof AREAS)[number]>("all");
  const [vehicle, setVehicle] = useState<Vehicle>("4w");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [pulse, setPulse] = useState<{ busy: boolean; text: string | null }>({ busy: false, text: null });
  const mapRef = useRef<HTMLDivElement>(null);

  const areaQ = area === "all" ? "" : `area=${area}&`;
  const overview = useLive<NmcOverview>(`/api/nmc/overview?${areaQ}`.replace(/[?&]$/, ""), 30000);
  const live = useLive<ZonesResponse>(`/api/zones?${areaQ}vehicle=${vehicle}`, 15000);

  const data = overview.data;
  const zones = useMemo(() => live.data?.zones ?? [], [live.data]);
  const stats = useMemo(() => new Map((data?.zoneStats ?? []).map((s) => [s.id, s])), [data]);
  const selected = zones.find((z) => z.id === selectedId) ?? null;

  const refreshAll = () => {
    overview.refresh();
    live.refresh();
  };

  const select = (id: number, scroll = false) => {
    setSelectedId(id);
    if (scroll && mapRef.current) {
      const r = mapRef.current.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) mapRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const simulate = async () => {
    setPulse({ busy: true, text: null });
    try {
      const res = await fetch("/api/demo/pulse", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setPulse({ busy: false, text: t("nmc.pulse.done", { n: json.inserted ?? 0 }) });
        refreshAll();
      } else {
        setPulse({ busy: false, text: res.status === 429 ? t("nmc.pulse.wait", { s: json.retryAfter ?? 60 }) : (json.error ?? t("error.generic")) });
      }
    } catch {
      setPulse({ busy: false, text: t("error.generic") });
    }
  };

  const areaOptions = AREAS.map((a) => ({ value: a, label: a === "all" ? t("nmc.area.all") : t(`area.${a}`) }));

  const jumps = [
    { id: "cameras", label: t("nmc.jump.cameras") },
    { id: "impact", label: t("nmc.jump.impact") },
    { id: "live", label: t("nmc.jump.live") },
    { id: "actions", label: t("nmc.jump.recs") },
    { id: "method", label: t("nmc.jump.method") },
  ];

  return (
    <>
      <NmcHeader current="dashboard" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-10 sm:px-6 sm:pt-14">
        {/* Title + filters */}
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="gp-kicker text-accent">{t("nmc.eyebrow")}</p>
            <h1 className="gp-display mt-3 text-4xl font-semibold text-ink sm:text-[52px]">{t("nmc.title")}</h1>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">{t("nmc.subtitle")}</p>
          </div>
          <Segmented value={area} options={areaOptions} onChange={(v) => { setArea(v); setSelectedId(null); }} label={t("nmc.area.label")} />
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-line py-3.5 text-[13px] text-muted">
          <span className="inline-flex items-center gap-2 font-medium text-ink">
            <span className="gp-live-dot text-free-paint" aria-hidden />
            {data ? t("nmc.updated", { time: fmtTime(data.at, lang) }) : t("loading")}
          </span>
          {data?.launchDay && <span>{t("nmc.launch", { date: fmtDay(data.launchDay, lang) })}</span>}
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full border-[1.5px] border-dashed border-faint" aria-hidden />
            {t("nmc.simulated")}
          </span>
          <span className="inline-flex items-center gap-3 sm:ml-auto">
            {pulse.text && <span className="text-muted" role="status">{pulse.text}</span>}
            <button
              type="button"
              onClick={simulate}
              disabled={pulse.busy}
              className="gp-press inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-white px-3 text-[13px] font-semibold text-ink hover:bg-wash disabled:text-faint"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 12h4l3 7 4-14 3 7h4" />
              </svg>
              {pulse.busy ? t("loading") : t("nmc.pulse.button")}
            </button>
          </span>
        </div>

        {overview.error && !data && <p className="mt-10 text-[15px] text-full">{t("error.generic")} ({overview.error})</p>}

        <nav aria-label={t("nmc.jump.label")} className="no-print mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px]">
          <span className="text-[13px] text-faint">{t("nmc.jump.label")}</span>
          {jumps.map((j, i) => (
            <a key={j.id} href={`#${j.id}`} className="inline-flex min-h-11 items-center gap-2 font-medium text-ink underline decoration-line-strong underline-offset-[6px] hover:text-accent hover:decoration-accent">
              <span className="gp-num text-[13px] text-faint">{String(i + 1).padStart(2, "0")}</span>
              {j.label}
            </a>
          ))}
        </nav>

        {/* Headline feature: camera nodes */}
        <Section id="cameras" index={1} title={t("nmc.section.cameras")} sub={t("nmc.section.cameras.sub")}>
          <CameraNetwork />
        </Section>

        {/* Is it working? Outcome sentence, impact numbers, before/after */}
        <Section id="impact" index={2} title={t("nmc.section.impact")} sub={t("nmc.section.impact.sub")}>
          {data ? <Headline data={data} /> : <div className="h-20 max-w-3xl animate-pulse rounded-xl bg-wash" aria-busy />}
          <div className="mt-10">
            {data ? <KpiRow data={data} /> : <div className="h-[180px] animate-pulse border-t-2 border-ink bg-wash" aria-busy />}
          </div>
          <div className="mt-14">
            {data ? <NmcCharts data={data} /> : <div className="h-[560px] animate-pulse rounded-2xl bg-wash" aria-busy />}
          </div>
        </Section>

        {/* Live map + lane details */}
        <Section
          id="live"
          index={3}
          title={t("nmc.section.live")}
          sub={t("nmc.section.live.sub")}
          aside={<Segmented value={vehicle} options={[{ value: "4w" as Vehicle, label: t("vehicle.4w") }, { value: "2w" as Vehicle, label: t("vehicle.2w") }]} onChange={setVehicle} label={t("nmc.vehicle.label")} />}
        >
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div ref={mapRef} className="h-[380px] scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-wash sm:h-[520px]">
              <ZoneMap zones={zones} selectedId={selectedId} onSelect={(id) => setSelectedId(id)} />
            </div>
            <aside aria-live="polite" className="lg:pt-1">
              <ZonePanel zone={selected} zones={zones} stat={selected ? stats.get(selected.id) : undefined} vehicle={vehicle} onClose={() => setSelectedId(null)} onSaved={refreshAll} />
            </aside>
          </div>
          <div className="mt-12">
            {zones.length ? <ZoneTable zones={zones} stats={stats} selectedId={selectedId} onSelect={(id) => select(id, true)} /> : <div className="h-64 animate-pulse rounded-xl bg-wash" aria-busy />}
          </div>
        </Section>

        {/* Recommendations */}
        <Section id="actions" index={4} title={t("nmc.section.recs")} sub={t("nmc.section.recs.sub")}>
          {data ? <Recommendations recs={data.recommendations} onSelect={(id) => select(id, true)} /> : <div className="h-48 animate-pulse rounded-xl bg-wash" aria-busy />}
        </Section>

        {/* Definitions */}
        <Section id="method" index={5} title={t("nmc.section.method")} sub={t("nmc.section.method.sub")}>
          <dl className="grid gap-x-14 sm:grid-cols-2 lg:grid-cols-3">
            {["camera", "spill", "util", "search", "div", "fresh"].map((k) => (
              <div key={k} className="border-t border-line pb-7 pt-5">
                <dt className="text-[17px] font-semibold text-ink">{t(`nmc.method.${k}.title`)}</dt>
                <dd className="mt-2 text-[15px] leading-relaxed text-muted">{t(`nmc.method.${k}`)}</dd>
              </div>
            ))}
          </dl>
        </Section>

        {/* Staff tools, collapsed: officer spot count, resident flags, conflicting reports, CSV export */}
        <details className="group mt-16 border-y border-line">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
            <span>
              {t("nmc.staff.title")}
              <span className="mt-1 block text-[13px] font-normal text-muted">{t("nmc.staff.sub")}</span>
            </span>
            <svg className="shrink-0 text-muted transition-transform group-open:rotate-180" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div className="pb-10">
            <div id="spot-count" className="scroll-mt-24 pt-6">
              <h3 className="text-[20px] font-semibold tracking-tight text-ink">{t("nmc.section.spill")}</h3>
              <p className="mb-6 mt-1 max-w-3xl text-[15px] leading-relaxed text-muted">{t("nmc.section.spill.sub")}</p>
              {data && <SpilloverForm key={area} areas={data.areas} defaultArea={area === "all" ? null : area} onSaved={overview.refresh} />}
            </div>
            <div id="flags" className="mt-14 scroll-mt-24">
              <h3 className="text-[20px] font-semibold tracking-tight text-ink">{t("nmc.section.quality")}</h3>
              <p className="mb-6 mt-1 max-w-3xl text-[15px] leading-relaxed text-muted">{t("nmc.section.quality.sub")}</p>
              <div className="grid gap-x-14 gap-y-12 border-t-2 border-ink pt-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <FlagReviewQueue />
                <div>
                  <ConflictList hours={3} />
                  <ExportLinks className="mt-12 border-t border-line pt-6" />
                </div>
              </div>
            </div>
          </div>
        </details>
      </main>
    </>
  );
}
