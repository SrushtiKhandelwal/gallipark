"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { Lang } from "@/lib/i18n/types";
import type { DailyPoint, NmcOverview } from "@/lib/server/nmc";
import { CHART, fmtDay, fmtInt, fmtNum, fmtPct, fmtSignedPct, fmtSignedPts, relChange } from "./format";

const SOURCES = ["driver", "qr", "mitra", "officer"] as const;
const HEIGHT = 220;
const MARGIN = { top: 26, right: 10, bottom: 0, left: -10 };

const axisTick = { fill: CHART.faint, fontSize: 12 };
const tooltipStyle = {
  contentStyle: { background: "#fff", border: `1px solid ${CHART.line}`, borderRadius: 12, fontSize: 13, padding: "10px 12px", boxShadow: "0 1px 2px rgb(28 25 23 / 0.05), 0 10px 30px -10px rgb(28 25 23 / 0.18)" },
  labelStyle: { color: CHART.ink, fontWeight: 600, marginBottom: 4 },
  itemStyle: { color: CHART.ink, padding: 0 },
  cursor: { stroke: CHART.line, strokeWidth: 1 },
};

/** Chart title row: name + caption on the left, the headline change on the right. */
function ChartBlock({ title, sub, stat, statTone = "neutral", statLabel, children, legend }: {
  title: string; sub: string; stat?: string; statTone?: "good" | "bad" | "neutral"; statLabel?: string; children: React.ReactNode; legend?: React.ReactNode;
}) {
  return (
    <figure className="min-w-0 border-t border-line pt-5">
      <figcaption className="mb-2 flex items-start justify-between gap-6">
        <div className="min-w-0">
          <div className="text-[17px] font-semibold text-ink">{title}</div>
          <div className="mt-1 text-[13px] leading-snug text-muted">{sub}</div>
          {legend}
        </div>
        {stat && (
          <div className="shrink-0 text-right">
            <div className={`gp-num text-[28px] font-semibold ${statTone === "good" ? "text-free" : statTone === "bad" ? "text-full" : "text-ink"}`}>{stat}</div>
            {statLabel && <div className="mt-1 text-[13px] text-faint">{statLabel}</div>}
          </div>
        )}
      </figcaption>
      {children}
    </figure>
  );
}

/** Shaded pilot period + a dashed launch rule with its label on top. */
function pilotMarks(data: { day: string }[], launchDay: string | null, label: string) {
  if (!launchDay || !data.length) return null;
  const last = data[data.length - 1].day;
  return [
    <ReferenceArea key="area" x1={launchDay} x2={last} fill={CHART.accentSoft} fillOpacity={0.7} ifOverflow="extendDomain" />,
    <ReferenceLine
      key="line"
      x={launchDay}
      stroke={CHART.accent}
      strokeDasharray="4 4"
      strokeWidth={1}
      label={{ value: `${label} →`, position: "insideTopLeft", fill: CHART.accent, fontSize: 12, fontWeight: 600, offset: 8, dy: -20 }}
    />,
  ];
}

function baselineLine(y: number | null, label: string) {
  if (y == null) return null;
  return <ReferenceLine y={y} stroke={CHART.before} strokeDasharray="2 4" strokeWidth={1} label={{ value: label, position: "insideBottomLeft", fill: CHART.muted, fontSize: 12, dy: -2 }} />;
}

function xAxis(lang: Lang) {
  return <XAxis dataKey="day" tick={axisTick} tickLine={false} axisLine={{ stroke: CHART.line }} tickFormatter={(d: string) => fmtDay(d, lang)} minTickGap={32} interval="preserveStartEnd" tickMargin={8} />;
}

/**
 * Split one series into "before" (grey) and "pilot" (blue) so the change reads at a glance.
 * The last pre-pilot point is shared so the two lines join.
 */
function splitSeries(data: DailyPoint[], key: "spillover" | "utilisation" | "searchMin") {
  return data.map((d, i) => {
    const v = d[key];
    const nextIsPilot = data[i + 1]?.pilot ?? false;
    return { day: d.day, before: !d.pilot ? v : null, after: d.pilot || nextIsPilot ? v : null };
  });
}

function SplitLine({ data, dataKey, launchDay, launchLabel, baseline, baselineLabel, yFormat, tipFormat, tipName, beforeName }: {
  data: DailyPoint[]; dataKey: "spillover" | "utilisation" | "searchMin"; launchDay: string | null; launchLabel: string; baseline: number | null; baselineLabel: string;
  yFormat: (v: number) => string; tipFormat: (v: number) => string; tipName: string; beforeName: string;
}) {
  const { lang } = useI18n();
  const rows = splitSeries(data, dataKey);
  return (
    <ResponsiveContainer width="100%" height={HEIGHT}>
      <LineChart data={rows} margin={MARGIN}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        {pilotMarks(rows, launchDay, launchLabel)}
        {xAxis(lang)}
        <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={yFormat} width={48} domain={[0, "auto"]} />
        <Tooltip
          {...tooltipStyle}
          labelFormatter={(d) => fmtDay(String(d), lang)}
          formatter={(v, name) => [tipFormat(Number(v)), name === "before" ? beforeName : tipName]}
        />
        {baselineLine(baseline, baselineLabel)}
        <Line type="monotone" dataKey="before" stroke={CHART.before} strokeWidth={1.75} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} connectNulls={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="after" stroke={CHART.accent} strokeWidth={2.25} dot={false} activeDot={{ r: 4.5, stroke: "#fff", strokeWidth: 2 }} connectNulls={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

const tone = (v: number | null, goodWhenUp: boolean) => (v == null || Math.abs(v) < 0.005 ? "neutral" : (v > 0) === goodWhenUp ? "good" : "bad") as "good" | "bad" | "neutral";

/** Before/after charts: 28 days, pre-pilot in grey, pilot in blue on a light band. */
export function NmcCharts({ data }: { data: NmcOverview }) {
  const { t, lang } = useI18n();
  const launchLabel = t("nmc.chart.launch");
  const beforeName = t("nmc.chart.beforePilot");
  const k = data.kpis;
  const sourceName = (s: (typeof SOURCES)[number]) => t(`nmc.source.${s}`);

  const spillChange = relChange(k.spillover.value, k.spillover.baseline);
  const searchChange = relChange(k.searchMin.value, k.searchMin.baseline);
  const utilPts = k.utilisation.pilotAvg != null && k.utilisation.baseline != null ? k.utilisation.pilotAvg - k.utilisation.baseline : null;
  const vsBefore = t("nmc.chart.vsBefore");

  return (
    <div className="grid gap-x-14 gap-y-14 lg:grid-cols-2">
      <ChartBlock title={t("nmc.chart.spill")} sub={t("nmc.chart.spill.sub", { n: data.mainStreets })} stat={fmtSignedPct(spillChange)} statTone={tone(spillChange, false)} statLabel={vsBefore}>
        <SplitLine
          data={data.daily}
          dataKey="spillover"
          launchDay={data.launchDay}
          launchLabel={launchLabel}
          baseline={k.spillover.baseline}
          baselineLabel={t("nmc.chart.before", { v: fmtInt(k.spillover.baseline, lang) })}
          yFormat={(v) => fmtInt(v, lang)}
          tipFormat={(v) => fmtInt(v, lang)}
          tipName={t("nmc.chart.spill.tip")}
          beforeName={beforeName}
        />
      </ChartBlock>

      <ChartBlock
        title={t("nmc.chart.util")}
        sub={t("nmc.chart.util.sub")}
        stat={utilPts == null ? undefined : `${fmtSignedPts(k.utilisation.pilotAvg, k.utilisation.baseline)} ${t("nmc.unit.pts")}`}
        statTone={tone(utilPts, true)}
        statLabel={vsBefore}
      >
        <SplitLine
          data={data.daily}
          dataKey="utilisation"
          launchDay={data.launchDay}
          launchLabel={launchLabel}
          baseline={k.utilisation.baseline}
          baselineLabel={t("nmc.chart.before", { v: fmtPct(k.utilisation.baseline) })}
          yFormat={(v) => fmtPct(v)}
          tipFormat={(v) => fmtPct(v)}
          tipName={t("nmc.chart.util.tip")}
          beforeName={beforeName}
        />
      </ChartBlock>

      <ChartBlock title={t("nmc.chart.search")} sub={t("nmc.chart.search.sub")} stat={fmtSignedPct(searchChange)} statTone={tone(searchChange, false)} statLabel={t("nmc.chart.vsLaunchWeek")}>
        <SplitLine
          data={data.daily}
          dataKey="searchMin"
          launchDay={data.launchDay}
          launchLabel={launchLabel}
          baseline={k.searchMin.baseline}
          baselineLabel={t("nmc.chart.launchWeek", { v: `${fmtNum(k.searchMin.baseline, lang)} ${t("nmc.unit.min")}` })}
          yFormat={(v) => fmtInt(v, lang)}
          tipFormat={(v) => `${fmtNum(v, lang)} ${t("nmc.unit.min")}`}
          tipName={t("nmc.chart.search.tip")}
          beforeName={beforeName}
        />
      </ChartBlock>

      <ChartBlock
        title={t("nmc.chart.sources")}
        sub={t("nmc.chart.sources.sub")}
        legend={
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted">
            {SOURCES.map((s) => (
              <li key={s} className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: CHART.source[s] }} aria-hidden />
                {sourceName(s)}
              </li>
            ))}
          </ul>
        }
      >
        <ResponsiveContainer width="100%" height={HEIGHT}>
          <BarChart data={data.daily.map((d) => ({ day: d.day, ...d.reports }))} margin={MARGIN} barCategoryGap={3}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            {pilotMarks(data.daily, data.launchDay, launchLabel)}
            {xAxis(lang)}
            <YAxis tick={axisTick} tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => fmtInt(v, lang)} />
            <Tooltip {...tooltipStyle} cursor={{ fill: "#f4f3ef" }} labelFormatter={(d) => fmtDay(String(d), lang)} formatter={(v, name) => [fmtInt(Number(v), lang), sourceName(name as (typeof SOURCES)[number])]} />
            {SOURCES.map((s, i) => (
              <Bar key={s} dataKey={s} stackId="r" fill={CHART.source[s]} stroke="#fff" strokeWidth={1} radius={i === SOURCES.length - 1 ? [2, 2, 0, 0] : 0} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </ChartBlock>
    </div>
  );
}

/** Language and voice share of searches since launch: one 100% bar, direct labels. */
export function LanguageShare({ data }: { data: NmcOverview }) {
  const { t, lang } = useI18n();
  const { en, hi, mr, voice, total } = data.langs;
  if (!total) return <p className="text-[15px] text-muted">{t("nmc.lang.none")}</p>;
  const parts = [
    { key: "en", label: "English", n: en, color: CHART.lang.en },
    { key: "hi", label: "हिंदी", n: hi, color: CHART.lang.hi },
    { key: "mr", label: "मराठी", n: mr, color: CHART.lang.mr },
  ];
  return (
    <div>
      <div className="flex h-2.5 w-full gap-[3px] overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label} ${fmtPct(p.n / total)}`).join(", ")}>
        {parts.map((p) => (
          <div key={p.key} style={{ width: `${(p.n / total) * 100}%`, background: p.color }} title={`${p.label}: ${fmtInt(p.n, lang)}`} />
        ))}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-y-5 sm:grid-cols-4">
        {parts.map((p) => (
          <div key={p.key}>
            <dt className="inline-flex items-center gap-2 text-[13px] text-muted">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: p.color }} aria-hidden />
              {p.label}
            </dt>
            <dd className="gp-num mt-1.5 text-[32px] font-semibold text-ink">{fmtPct(p.n / total)}</dd>
          </div>
        ))}
        <div className="sm:border-l sm:border-line sm:pl-6">
          <dt className="text-[13px] text-muted">{t("nmc.lang.voice")}</dt>
          <dd className="gp-num mt-1.5 text-[32px] font-semibold text-accent">{fmtPct(voice / total)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-[13px] text-faint">{t("nmc.lang.sub", { n: fmtInt(total, lang) })}</p>
    </div>
  );
}
