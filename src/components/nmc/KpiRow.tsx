"use client";

import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { NmcOverview } from "@/lib/server/nmc";
import { fmtInt, fmtNum, fmtPct, fmtSignedPct, fmtSignedPts, relChange } from "./format";

type Tone = "good" | "bad" | "neutral";

const TONE_TEXT: Record<Tone, string> = { good: "text-free", bad: "text-full", neutral: "text-muted" };

/** Small direction mark for a change: ▲ / ▼ drawn as a 2 px stroke, coloured by whether the move is good. */
function Trend({ dir }: { dir: "up" | "down" | null }) {
  if (!dir) return null;
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" className="mr-1 inline-block shrink-0 align-[-1px]" aria-hidden>
      <path d={dir === "up" ? "M6 2.5v7M2.5 6 6 2.5 9.5 6" : "M6 9.5v-7M2.5 6 6 9.5 9.5 6"} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Kpi({ label, value, unit, delta, dir = null, tone = "neutral", note }: {
  label: string; value: string; unit?: string; delta?: string; dir?: "up" | "down" | null; tone?: Tone; note?: string;
}) {
  return (
    <div className="flex flex-col border-t border-line pb-6 pt-5 [&:nth-child(-n+2)]:border-t-0 sm:[&:nth-child(3)]:border-t-0 xl:border-l xl:border-t-0 xl:px-6 xl:first:border-l-0 xl:first:pl-0">
      <div className="text-[13px] font-medium leading-snug text-muted">{label}</div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="gp-num text-[40px] font-semibold text-ink sm:text-[48px]">{value}</span>
        {unit && <span className="text-[15px] text-muted">{unit}</span>}
      </div>
      {delta && (
        <div className={`mt-2.5 text-[13px] font-semibold leading-snug tabular-nums ${TONE_TEXT[tone]}`}>
          <Trend dir={dir} />
          {delta}
        </div>
      )}
      {note && <div className="mt-1 text-[13px] leading-snug text-faint">{note}</div>}
    </div>
  );
}

const dirOf = (v: number | null): "up" | "down" | null => (v == null || Math.abs(v) < 0.005 ? null : v > 0 ? "up" : "down");

/** Six headline numbers separated by hairlines (never boxed), each with its baseline. */
export function KpiRow({ data }: { data: NmcOverview }) {
  const { t, lang } = useI18n();
  const k = data.kpis;

  const spillChange = relChange(k.spillover.value, k.spillover.baseline);
  const searchChange = relChange(k.searchMin.value, k.searchMin.baseline);
  const utilPts = k.utilisation.pilotAvg != null && k.utilisation.baseline != null ? k.utilisation.pilotAvg - k.utilisation.baseline : null;
  const divPts = k.diversion.value != null && k.diversion.baseline != null ? k.diversion.value - k.diversion.baseline : null;
  const tone = (v: number | null, goodWhenUp: boolean): Tone => (v == null || Math.abs(v) < 0.005 ? "neutral" : (v > 0) === goodWhenUp ? "good" : "bad");
  const fresh = k.freshnessMin.value != null && k.freshnessMin.value <= 30;

  return (
    <section aria-label={t("nmc.kpi.title")} className="grid grid-cols-2 gap-x-6 border-t-2 border-ink sm:grid-cols-3 xl:grid-cols-6 xl:gap-x-0">
      <Kpi
        label={t("nmc.kpi.spill")}
        value={fmtInt(k.spillover.value, lang)}
        unit={t("nmc.kpi.spill.unit")}
        delta={t("nmc.kpi.vsBefore", { change: fmtSignedPct(spillChange), base: fmtInt(k.spillover.baseline, lang) })}
        dir={dirOf(spillChange)}
        tone={tone(spillChange, false)}
        note={t("nmc.kpi.spill.note", { n: data.mainStreets })}
      />
      <Kpi
        label={t("nmc.kpi.util")}
        value={fmtPct(k.utilisation.value)}
        unit={t("nmc.kpi.util.unit")}
        delta={t("nmc.kpi.util.delta", { avg: fmtPct(k.utilisation.pilotAvg), pts: fmtSignedPts(k.utilisation.pilotAvg, k.utilisation.baseline) })}
        dir={dirOf(utilPts)}
        tone={tone(utilPts, true)}
        note={t("nmc.kpi.util.note", { base: fmtPct(k.utilisation.baseline) })}
      />
      <Kpi
        label={t("nmc.kpi.search")}
        value={fmtNum(k.searchMin.value, lang)}
        unit={t("nmc.unit.min")}
        delta={t("nmc.kpi.search.delta", { change: fmtSignedPct(searchChange), base: fmtNum(k.searchMin.baseline, lang) })}
        dir={dirOf(searchChange)}
        tone={tone(searchChange, false)}
        note={t("nmc.kpi.search.note")}
      />
      <Kpi
        label={t("nmc.kpi.div")}
        value={fmtPct(k.diversion.value)}
        delta={t("nmc.kpi.div.delta", { pts: fmtSignedPts(k.diversion.value, k.diversion.baseline), base: fmtPct(k.diversion.baseline) })}
        dir={dirOf(divPts)}
        tone={tone(divPts, true)}
        note={t("nmc.kpi.div.note")}
      />
      <Kpi
        label={t("nmc.kpi.fresh")}
        value={fmtInt(k.freshnessMin.value, lang)}
        unit={t("nmc.unit.min")}
        delta={fresh ? t("nmc.kpi.fresh.good") : t("nmc.kpi.fresh.stale")}
        tone={fresh ? "good" : "neutral"}
        note={t("nmc.kpi.fresh.note")}
      />
      <Kpi
        label={t("nmc.kpi.reports")}
        value={fmtInt(k.reportsToday, lang)}
        delta={t("nmc.kpi.reports.delta", { n: fmtInt(k.reportsYesterday, lang) })}
        note={t("nmc.kpi.mitras", { active: k.mitras.active, total: k.mitras.total })}
      />
    </section>
  );
}
