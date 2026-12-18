"use client";

import Link from "next/link";
import { GalliScene } from "@/components/brand/GalliScene";
import { PSign } from "@/components/brand/PSign";
import { StepArt } from "@/components/brand/StepArt";
import { fmtInt, fmtPct, fmtSignedPct, relChange } from "@/components/nmc/format";
import { ButtonLink } from "@/components/ui/Button";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { StatusMark } from "@/components/ui/StatusMark";
import { HALF_LIFE_MIN, SOURCE_TRUST } from "@/lib/availability";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { NmcOverview } from "@/lib/server/nmc";
import { useLive } from "@/lib/useLive";

const PARTS = ["find", "report", "guide", "manage"] as const;
const PHASES = ["0", "1", "2", "3"] as const;
const METRICS = ["spillover", "utilisation", "search", "freshness", "repeat", "diversion"] as const;
const DEMOS: { href: string; key: string }[] = [
  { href: "/", key: "home" },
  { href: "/area/sitabuldi", key: "area" },
  { href: "/r/1", key: "qr" },
  { href: "/nmc", key: "nmc" },
  { href: "/nmc/qr", key: "nmcqr" },
  { href: "/sign/sitabuldi", key: "sign" },
  { href: "/bot", key: "bot" },
  { href: "/mitra", key: "mitra" },
  { href: "/leaderboard", key: "leaderboard" },
];

/** /about: the case for judges. Editorial: a numbered left rail, big type, hairlines, the brand illustration. */
export function AboutContent() {
  const { t } = useI18n();
  return (
    <>
      <SiteHeader />
      <main className="flex-1 pb-28">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pt-12 sm:px-8 md:pt-20">
          <p className="gp-kicker text-accent">{t("about.kicker")}</p>
          <h1 className="gp-display mt-5 max-w-4xl text-[40px] font-semibold text-ink sm:text-[56px] lg:text-[68px]">{t("about.title")}</h1>
          <p className="mt-6 max-w-2xl text-xl leading-relaxed text-muted">{t("about.lead")}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/" size="lg" className="gp-press">
              {t("about.cta.driver")}
            </ButtonLink>
            <ButtonLink href="/nmc" size="lg" variant="secondary" className="gp-press">
              {t("about.cta.nmc")}
            </ButtonLink>
          </div>
          <GalliScene tone="onLight" className="mt-14 h-auto w-full md:mt-16" />
        </section>

        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <Problem />

          <Section n={2} title={t("about.solution.h")}>
            <p className="max-w-2xl">{t("about.solution.p")}</p>
            <ol className="mt-10 grid gap-x-12 sm:grid-cols-2">
              {PARTS.map((p, i) => (
                <li key={p} className="border-t border-line pb-8 pt-6">
                  <div className="flex items-start justify-between gap-6">
                    <div>
                      <span className="gp-num text-[13px] font-semibold text-accent">{String(i + 1).padStart(2, "0")}</span>
                      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-ink">{t(`about.part.${p}.h`)}</h3>
                    </div>
                    <PartArt part={p} />
                  </div>
                  <p className="mt-3 text-[17px] leading-relaxed text-muted">{t(`about.part.${p}.p`)}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section n={3} title={t("about.engine.h")}>
            <p className="max-w-2xl">{t("about.engine.p")}</p>
            <EngineDiagram />
            <ul className="mt-10 max-w-3xl space-y-3 text-[15px]">
              <li>{t("about.engine.reports", { half: HALF_LIFE_MIN, driver: SOURCE_TRUST.driver, qr: SOURCE_TRUST.qr, mitra: SOURCE_TRUST.mitra, officer: SOURCE_TRUST.officer })}</li>
              <li>{t("about.engine.checkins")}</li>
              <li>{t("about.engine.predict")}</li>
            </ul>
            <p className="mt-6 max-w-3xl font-medium text-ink">{t("about.engine.honest")}</p>
          </Section>

          <Section n={4} title={t("about.reach.h")}>
            <p className="max-w-3xl">{t("about.reach.p")}</p>
            <div className="mt-8 flex flex-wrap items-baseline gap-x-10 gap-y-2 text-ink" aria-hidden>
              <span className="text-[34px] font-semibold tracking-tight">English</span>
              <span className="text-[34px] font-semibold" lang="hi">हिंदी</span>
              <span className="text-[34px] font-semibold" lang="mr">मराठी</span>
            </div>
          </Section>

          <Section n={5} title={t("about.rollout.h")}>
            <p className="max-w-2xl">{t("about.rollout.p")}</p>
            <ol className="relative mt-12 grid gap-y-10 lg:grid-cols-4 lg:gap-x-8">
              {/* the road the phases sit on */}
              <span className="absolute left-[7px] top-2 bottom-2 w-[2px] bg-line-strong lg:left-0 lg:right-0 lg:top-[7px] lg:bottom-auto lg:h-[2px] lg:w-auto" aria-hidden />
              {PHASES.map((p, i) => (
                <li key={p} className="relative pl-10 lg:pl-0 lg:pt-10">
                  <span
                    className={`absolute left-0 top-0.5 h-4 w-4 rounded-full border-2 lg:top-0 ${i === 0 ? "border-accent bg-accent" : "border-line-strong bg-canvas"}`}
                    aria-hidden
                  />
                  <h3 className="text-xl font-semibold tracking-tight text-ink">{t(`about.phase.${p}.name`)}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink">{t(`about.phase.${p}.scope`)}</p>
                  <dl className="mt-4 space-y-3 text-[15px] leading-relaxed">
                    <div>
                      <dt className="text-[13px] font-medium text-faint">{t("about.rollout.col.data")}</dt>
                      <dd className="text-muted">{t(`about.phase.${p}.data`)}</dd>
                    </div>
                    <div>
                      <dt className="text-[13px] font-medium text-faint">{t("about.rollout.col.cost")}</dt>
                      <dd className="font-medium text-ink">{t(`about.phase.${p}.cost`)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ol>
          </Section>

          <Section n={6} title={t("about.metrics.h")}>
            <p className="max-w-2xl">{t("about.metrics.p")}</p>
            <div className="mt-8 border-t-2 border-ink">
              <div className="hidden grid-cols-[1.1fr_1fr_1.4fr] gap-8 border-b border-line py-3 text-[13px] font-medium text-faint md:grid">
                <span>{t("about.metrics.col.metric")}</span>
                <span>{t("about.metrics.col.shows")}</span>
                <span>{t("about.metrics.col.how")}</span>
              </div>
              {METRICS.map((m) => (
                <div key={m} className="grid gap-1 border-b border-line py-5 md:grid-cols-[1.1fr_1fr_1.4fr] md:gap-8">
                  <span className="text-[17px] font-semibold text-ink">{t(`about.metric.${m}.name`)}</span>
                  <span className="text-[15px] text-ink">{t(`about.metric.${m}.shows`)}</span>
                  <span className="text-[15px] text-muted">{t(`about.metric.${m}.how`)}</span>
                </div>
              ))}
            </div>
            <Link href="/nmc" className="mt-6 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-accent hover:text-accent-hover">
              {t("about.demo.nmc")} <Arrow />
            </Link>
          </Section>

          <Section n={7} title={t("about.data.h")}>
            <p className="max-w-3xl">{t("about.data.p1")}</p>
            <p className="max-w-3xl">{t("about.data.p2")}</p>
            <p className="max-w-3xl border-l-[3px] border-filling-paint py-1 pl-5 font-medium text-ink">{t("about.data.disclaimer")}</p>
          </Section>

          <Section n={8} title={t("about.try.h")}>
            <p className="max-w-2xl">{t("about.try.sub")}</p>
            <ul className="mt-8 grid gap-x-12 sm:grid-cols-2">
              {DEMOS.map((d) => (
                <li key={d.href} className="border-t border-line">
                  <Link href={d.href} className="group flex items-start justify-between gap-6 py-5">
                    <span className="min-w-0">
                      <span className="block text-[19px] font-semibold text-ink group-hover:text-accent">{t(`about.demo.${d.key}`)}</span>
                      <span className="mt-1 block text-[15px] leading-relaxed text-muted">{t(`about.demo.${d.key}.p`)}</span>
                      <span className="mt-2 block font-mono text-[13px] text-faint group-hover:text-accent">{d.href}</span>
                    </span>
                    <span className="mt-1.5 shrink-0 text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent">
                      <Arrow size={22} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>

          <Section n={9} title={t("about.team.h")}>
            <p className="max-w-2xl">{t("about.team.p")}</p>
          </Section>
        </div>
      </main>
    </>
  );
}

/** A numbered section: number + heading on a left rail (desktop), content on the right. */
function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-24 grid gap-6 border-t border-line pt-8 md:mt-32 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12">
      <div>
        <div className="gp-num text-[13px] font-semibold text-accent">{String(n).padStart(2, "0")}</div>
        <h2 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-ink">{title}</h2>
      </div>
      <div className="min-w-0 space-y-5 text-[17px] leading-relaxed text-muted">{children}</div>
    </section>
  );
}

/** The problem in one line, with the pre-pilot numbers from the dashboard API. */
function Problem() {
  const { t, lang } = useI18n();
  const { data } = useLive<NmcOverview>("/api/nmc/overview", 120000);
  const k = data?.kpis;
  const kerb = k?.spillover.baseline ?? null;
  const empty = k?.utilisation.baseline != null ? 1 - k.utilisation.baseline : null;
  const drop = k ? relChange(k.spillover.value, k.spillover.baseline) : null;

  const vars = { kerb: fmtInt(kerb, lang), streets: String(data?.mainStreets ?? 6), empty: fmtPct(empty) };
  const marked = t("about.line", { kerb: "\u0000kerb\u0000", streets: "\u0000streets\u0000", empty: "\u0000empty\u0000" });

  return (
    <Section n={1} title={t("about.problem.h")}>
      {data ? (
        <p className="gp-display text-[30px] font-semibold text-ink sm:text-[40px]">
          {marked.split("\u0000").map((part, i) =>
            i % 2 === 1 ? (
              <span key={i} className={`tabular-nums ${part === "kerb" ? "text-full" : part === "empty" ? "text-free" : ""}`}>
                {vars[part as keyof typeof vars]}
              </span>
            ) : (
              <span key={i}>{part}</span>
            ),
          )}
        </p>
      ) : (
        <div className="h-32 animate-pulse rounded-xl bg-wash" aria-busy />
      )}

      <dl className="!mt-10 grid border-t-2 border-ink sm:grid-cols-3">
        <Stat value={fmtInt(kerb, lang)} tone="text-full" label={t("about.stat.kerb")} />
        <Stat value={fmtPct(empty)} tone="text-free" label={t("about.stat.empty")} />
        <Stat value={fmtSignedPct(drop)} tone="text-accent" label={t("about.stat.drop")} />
      </dl>
      <p className="text-[13px] text-faint">{t("about.stat.note")}</p>

      <div className="!mt-10 grid gap-6 md:grid-cols-2 md:gap-10">
        <p>{t("about.problem.p1")}</p>
        <p>{t("about.problem.p2")}</p>
      </div>
    </Section>
  );
}

function Stat({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="flex flex-col-reverse justify-end border-b border-line py-5 sm:border-b-0 sm:border-l sm:px-6 sm:first:border-l-0 sm:first:pl-0">
      <dt className="mt-3 text-[15px] leading-snug text-muted">{label}</dt>
      <dd className={`gp-num text-[56px] font-semibold ${tone}`}>{value}</dd>
    </div>
  );
}

/** Small art per part: the brand StepArt for find / report / guide, a matching chart drawing for manage. */
function PartArt({ part }: { part: (typeof PARTS)[number] }) {
  const cls = "h-auto w-24 shrink-0 sm:w-28";
  if (part === "find") return <StepArt step={1} className={cls} />;
  if (part === "report") return <StepArt step={3} className={cls} />;
  if (part === "guide") return <StepArt step={2} className={cls} />;
  return (
    <svg viewBox="0 0 120 72" className={cls} aria-hidden fill="none">
      <rect x="0" y="50" width="120" height="14" fill="#e7e5e4" />
      <path d="M0 57h120" stroke="#fff" strokeWidth="1.5" strokeDasharray="6 5" />
      <path d="M14 40V10M14 40h92" stroke="#d6d3d1" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M20 16l12 3 12-2 12 4" stroke="#a8a29e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M56 21l12 7 12 3 12 5 10 1" stroke="#1f4fd1" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M56 8v32" stroke="#1f4fd1" strokeWidth="1.25" strokeDasharray="2 3" />
      <circle cx="102" cy="37" r="3" fill="#1f4fd1" />
    </svg>
  );
}

/** Three inputs -> engine -> one lane status. HTML for the words (so it translates), SVG only for the connectors. */
function EngineDiagram() {
  const { t } = useI18n();
  const inputs = [
    { key: "reports", sub: t("about.engine.in.reports.sub", { half: HALF_LIFE_MIN }), mark: <ReportsMark /> },
    { key: "checkins", sub: t("about.engine.in.checkins.sub"), mark: <CheckinMark /> },
    { key: "predict", sub: t("about.engine.in.predict.sub"), mark: <PredictMark /> },
  ];
  return (
    <figure aria-label={t("about.engine.label")} className="!mt-10 grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_64px_minmax(0,0.9fr)_48px_minmax(0,0.9fr)] lg:gap-0">
      <ul className="border-t-2 border-ink">
        {inputs.map((i) => (
          <li key={i.key} className="flex items-start gap-4 border-b border-line py-4">
            <span className="mt-1 shrink-0">{i.mark}</span>
            <span>
              <span className="block text-[17px] font-semibold text-ink">{t(`about.engine.in.${i.key}`)}</span>
              <span className="mt-0.5 block text-[15px] leading-snug text-muted">{i.sub}</span>
            </span>
          </li>
        ))}
      </ul>

      <Connector kind="merge" />

      <div className="flex flex-col justify-center rounded-2xl border border-accent-line bg-accent-soft px-6 py-7">
        <PSign size={36} />
        <div className="mt-4 text-xl font-semibold tracking-tight text-accent-deep">{t("about.engine.node")}</div>
        <div className="mt-1 text-[15px] leading-snug text-accent-deep/80">{t("about.engine.node.sub")}</div>
      </div>

      <Connector kind="straight" />

      <div className="flex flex-col justify-center rounded-2xl border border-line bg-surface px-6 py-7">
        <div className="text-[13px] font-medium text-faint">{t("about.engine.out")}</div>
        <div className="mt-3">
          <StatusMark status="free" size="lg" />
        </div>
        <div className="mt-3 text-[28px] font-semibold leading-tight tracking-tight text-ink">{t("about.engine.out.spots", { n: 6 })}</div>
        <div className="mt-3 inline-flex items-center gap-2 text-[13px] text-muted">
          <span className="gp-live-dot text-free-paint" aria-hidden />
          {t("confidence.high")} · {t("time.minAgo", { n: 3 })}
        </div>
      </div>
    </figure>
  );
}

function Connector({ kind }: { kind: "merge" | "straight" }) {
  return (
    <>
      {/* desktop: horizontal */}
      <svg className="hidden h-full w-full lg:block" viewBox="0 0 64 300" preserveAspectRatio="none" aria-hidden fill="none">
        {kind === "merge" ? (
          <>
            {[50, 150, 250].map((y) => (
              <path key={y} d={`M0 ${y} C 36 ${y}, 28 150, 64 150`} stroke="#d6d3d1" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            ))}
          </>
        ) : (
          <path d="M0 150H64" stroke="#d6d3d1" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {/* mobile: a short downward arrow */}
      <svg className="mx-auto block h-8 w-6 lg:hidden" viewBox="0 0 24 32" aria-hidden fill="none">
        <path d="M12 2v26M5 21l7 7 7-7" stroke="#a8a29e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </>
  );
}

function ReportsMark() {
  return (
    <svg width="28" height="20" viewBox="0 0 28 20" aria-hidden>
      <circle cx="5" cy="10" r="4" fill="#16a34a" />
      <circle cx="14" cy="10" r="4" fill="#d97706" />
      <circle cx="23" cy="10" r="4" fill="#dc2626" />
    </svg>
  );
}
function CheckinMark() {
  return (
    <svg width="28" height="20" viewBox="0 0 28 20" fill="none" aria-hidden>
      <rect x="1" y="4" width="26" height="12" rx="1.5" fill="#e7e5e4" />
      <rect x="4" y="6" width="7" height="8" rx="2" fill="#18181b" />
      <rect x="13.5" y="6.5" width="6" height="7" rx="1.5" stroke="#16a34a" strokeWidth="1.25" strokeDasharray="2 1.5" />
    </svg>
  );
}
function PredictMark() {
  return (
    <svg width="28" height="20" viewBox="0 0 28 20" fill="none" aria-hidden>
      <path d="M2 16c4 0 5-10 9-10s5 7 9 7 4-5 6-5" stroke="#1f4fd1" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 3.5" />
      <path d="M2 18h24" stroke="#d6d3d1" strokeWidth="1.5" />
    </svg>
  );
}

function Arrow({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
