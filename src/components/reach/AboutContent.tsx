"use client";

import Link from "next/link";
import { GalliScene } from "@/components/brand/GalliScene";
import { fmtInt, fmtNum, fmtPct, fmtSignedPct, relChange } from "@/components/nmc/format";
import { ButtonLink } from "@/components/ui/Button";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { StatusMark } from "@/components/ui/StatusMark";
import { HALF_LIFE_MIN, SOURCE_TRUST } from "@/lib/availability";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { NmcOverview } from "@/lib/server/nmc";
import type { CamerasResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";

const PHASES = ["1", "2", "3"] as const;
const OTHER: { href: string; key: string }[] = [
  { href: "/sign/sitabuldi", key: "sign" },
  { href: "/r/1", key: "qr" },
  { href: "/bot", key: "bot" },
  { href: "/mitra", key: "mitra" },
  { href: "/nmc/qr", key: "nmcqr" },
];

/** The example payload a camera node sends: this is the whole message, no video. */
const PAYLOAD = { cars: 3, bikes: 2, spots: 6 };
/** Free spots for that payload: a two-wheeler takes ~0.35 of a car space. */
const PAYLOAD_FREE = Math.floor(PAYLOAD.spots - PAYLOAD.cars - 0.35 * PAYLOAD.bikes);

/** /about: "How it works" for judges. Editorial: a numbered left rail, big type, hairlines. */
export function AboutContent() {
  const { t } = useI18n();
  const { data: overview } = useLive<NmcOverview>("/api/nmc/overview", 120000);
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
            <ButtonLink href="/" size="lg">
              {t("about.cta.driver")}
            </ButtonLink>
            <ButtonLink href="/camera" size="lg" variant="secondary">
              <CameraIcon />
              {t("about.cta.camera")}
            </ButtonLink>
            <ButtonLink href="/nmc" size="lg" variant="ghost">
              {t("about.cta.nmc")}
            </ButtonLink>
          </div>
          <GalliScene tone="onLight" className="mt-14 h-auto w-full md:mt-16" />
        </section>

        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <Problem data={overview} />
          <CameraNode />
          <Layers />
          <Grow />
          <Proof data={overview} />
          <Other />

          <p className="mt-24 border-t border-line pt-6 text-[15px] leading-relaxed text-faint md:mt-32">{t("about.team")}</p>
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

function Stat({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="flex flex-col-reverse justify-end border-b border-line py-5 sm:border-b-0 sm:border-l sm:px-6 sm:first:border-l-0 sm:first:pl-0">
      <dt className="mt-3 text-[15px] leading-snug text-muted">{label}</dt>
      <dd className={`gp-num text-[56px] font-semibold ${tone}`}>{value}</dd>
    </div>
  );
}

/** 01 · The problem in one line, with the pre-pilot numbers from the dashboard API. */
function Problem({ data }: { data: NmcOverview | null }) {
  const { t, lang } = useI18n();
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
      <SimNote />
      <p className="!mt-8 max-w-2xl font-medium text-ink">{t("about.problem.p")}</p>
    </Section>
  );
}

function SimNote() {
  const { t } = useI18n();
  return (
    <p className="flex items-center gap-2 text-[13px] text-faint">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-dashed border-faint" aria-hidden />
      {t("about.stat.note")}
    </p>
  );
}

/** 02 · The headline feature: camera -> counted on the device -> a number -> drivers. */
function CameraNode() {
  const { t, lang } = useI18n();
  const { data } = useLive<CamerasResponse>("/api/cameras", 30000);
  const s = data?.stats;
  const showLive = !!s && s.total > 0;

  const steps = [
    { key: "s1", art: <GateCameraArt /> },
    { key: "s2", art: <CountArt /> },
    { key: "s3", art: <PayloadArt /> },
    { key: "s4", art: <DriverArt /> },
  ];

  return (
    <Section n={2} title={t("about.node.h")}>
      <p className="max-w-2xl">{t("about.node.p")}</p>

      <figure aria-label={t("about.node.label")} className="!mt-10">
        <ol className="grid gap-y-6 border-t-2 border-ink pt-8 lg:grid-cols-4 lg:gap-x-10">
          {steps.map((s, i) => (
            <li key={s.key} className="relative">
              <div className="flex h-[112px] items-end">{s.art}</div>
              <div className="gp-num mt-5 text-[13px] font-semibold text-accent">{String(i + 1).padStart(2, "0")}</div>
              <h3 className="mt-1 text-[19px] font-semibold leading-snug tracking-tight text-ink">{t(`about.node.${s.key}.h`)}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{t(`about.node.${s.key}.p`)}</p>
              {i < steps.length - 1 && <StepArrow />}
            </li>
          ))}
        </ol>
      </figure>

      {/* The privacy promise */}
      <div className="!mt-12 border-l-[3px] border-accent py-1 pl-5">
        <p className="text-[24px] font-semibold leading-snug tracking-tight text-ink sm:text-[28px]">{t("about.node.privacy")}</p>
        <p className="mt-1 text-[24px] font-semibold leading-snug tracking-tight text-free sm:text-[28px]">{t("about.node.zero")}</p>
      </div>

      {showLive && (
        <div className="!mt-10">
          <p className="gp-kicker inline-flex items-center gap-2 text-free">
            <span className="gp-live-dot text-free-paint" aria-hidden />
            {t("about.node.live")}
          </p>
          <dl className="mt-4 grid border-t-2 border-ink sm:grid-cols-2 lg:grid-cols-4">
            <ProofStat value={fmtInt(s.online, lang)} tone="text-ink" label={t("about.node.live.online")} />
            <ProofStat value={fmtInt(s.lanesCovered, lang)} tone="text-ink" label={t("about.node.live.lanes")} />
            <ProofStat value={fmtInt(s.readingsToday, lang)} tone="text-ink" label={t("about.node.live.readings")} />
            <ProofStat value={fmtInt(s.videoBytesSent, lang)} tone="text-free" label={t("about.node.live.video")} />
          </dl>
        </div>
      )}
    </Section>
  );
}

/** Between steps: points down on phones, right on desktop. */
function StepArrow() {
  return (
    <>
      <svg className="mx-auto mt-6 block h-7 w-6 lg:hidden" viewBox="0 0 24 28" fill="none" aria-hidden>
        <path d="M12 2v22M5 17l7 7 7-7" stroke="#a8a29e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg className="absolute -right-9 top-[46px] hidden h-6 w-8 lg:block" viewBox="0 0 32 24" fill="none" aria-hidden>
        <path d="M2 12h26M21 5l7 7-7 7" stroke="#a8a29e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </>
  );
}

/** 03 · Three layers of data, most trusted first. */
function Layers() {
  const { t } = useI18n();
  const w = SOURCE_TRUST;
  const rows = [
    { key: "camera", weight: `×${w.camera}`, sub: t("about.layer.camera.p"), mark: <span className="gp-live-dot text-accent" aria-hidden /> },
    {
      key: "people",
      weight: `×${w.driver}–${w.officer}`,
      sub: t("about.layer.people.p", { mitra: w.mitra, officer: w.officer, driver: w.driver, qr: w.qr }),
      mark: <span className="gp-live-dot text-free-paint" aria-hidden />,
    },
    {
      key: "predict",
      weight: t("about.layer.predict.weight"),
      sub: t("about.layer.predict.p"),
      mark: <span className="h-2.5 w-2.5 shrink-0 rounded-full border-[1.5px] border-dashed border-faint" aria-hidden />,
    },
  ];
  return (
    <Section n={3} title={t("about.layers.h")}>
      <p className="max-w-2xl">{t("about.layers.p")}</p>
      <div className="!mt-8 border-t-2 border-ink">
        <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_80px_minmax(0,1fr)] gap-6 border-b border-line py-3 text-[13px] font-medium text-faint md:grid">
          <span>{t("about.layers.col.layer")}</span>
          <span>{t("about.layers.col.when")}</span>
          <span>{t("about.layers.col.weight")}</span>
          <span>{t("about.layers.col.shows")}</span>
        </div>
        {rows.map((r, i) => (
          <div key={r.key} className="grid gap-x-6 gap-y-2 border-b border-line py-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_80px_minmax(0,1fr)]">
            <div>
              <div className="flex items-baseline gap-3">
                <span className="gp-num text-[13px] font-semibold text-accent">{i + 1}</span>
                <span className="text-[19px] font-semibold text-ink">{t(`about.layer.${r.key}.name`)}</span>
              </div>
              <p className="mt-1 pl-[22px] text-[15px] leading-relaxed text-muted">{r.sub}</p>
            </div>
            <span className="pl-[22px] text-[15px] text-ink md:pl-0 md:pt-1">{t(`about.layer.${r.key}.when`)}</span>
            <span className="pl-[22px] text-[15px] font-semibold tabular-nums text-ink md:pl-0 md:pt-1">{r.weight}</span>
            <span className="inline-flex items-center gap-2 pl-[22px] text-[15px] font-medium text-ink md:items-start md:pl-0 md:pt-1">
              <span className="inline-flex h-[22px] items-center">{r.mark}</span>
              {t(`about.layer.${r.key}.shows`)}
            </span>
          </div>
        ))}
      </div>
      <p className="!mt-6 max-w-3xl">{t("about.layers.blend", { half: HALF_LIFE_MIN })}</p>
    </Section>
  );
}

/** 04 · Start small, then scale: three phases on a road. */
function Grow() {
  const { t } = useI18n();
  return (
    <Section n={4} title={t("about.grow.h")}>
      <p className="max-w-2xl">{t("about.grow.p")}</p>
      <ol className="relative !mt-12 grid gap-y-10 lg:grid-cols-3 lg:gap-x-10">
        {/* the road the phases sit on */}
        <span className="absolute bottom-2 left-[7px] top-2 w-[2px] bg-line-strong lg:bottom-auto lg:left-0 lg:right-0 lg:top-[7px] lg:h-[2px] lg:w-auto" aria-hidden />
        {PHASES.map((p, i) => (
          <li key={p} className="relative pl-10 lg:pl-0 lg:pt-10">
            <span
              className={`absolute left-0 top-0.5 h-4 w-4 rounded-full border-2 lg:top-0 ${i === 0 ? "border-accent bg-accent" : "border-line-strong bg-canvas"}`}
              aria-hidden
            />
            <p className={`text-[13px] font-semibold ${i === 0 ? "text-accent" : "text-faint"}`}>{t(`about.phase.${p}.when`)}</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight text-ink">{t(`about.phase.${p}.name`)}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{t(`about.phase.${p}.what`)}</p>
            <dl className="mt-4 space-y-3 text-[15px] leading-relaxed">
              <div>
                <dt className="text-[13px] font-medium text-faint">{t("about.grow.col.who")}</dt>
                <dd className="text-ink">{t(`about.phase.${p}.who`)}</dd>
              </div>
              <div>
                <dt className="text-[13px] font-medium text-faint">{t("about.grow.col.cost")}</dt>
                <dd className="font-semibold text-ink">{t(`about.phase.${p}.cost`)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/** 05 · The dashboard KPIs, in brief. */
function Proof({ data }: { data: NmcOverview | null }) {
  const { t, lang } = useI18n();
  const k = data?.kpis;
  const fresh = k?.freshnessMin.value;
  const showFresh = fresh != null && fresh <= 60;

  return (
    <Section n={5} title={t("about.proof.h")}>
      <p className="max-w-2xl">{t("about.proof.p")}</p>
      {k ? (
        <dl className={`!mt-8 grid border-t-2 border-ink sm:grid-cols-2 ${showFresh ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          <ProofStat value={fmtSignedPct(relChange(k.spillover.value, k.spillover.baseline))} tone="text-free" label={t("about.proof.spill")} />
          <ProofStat value={fmtPct(k.utilisation.value)} tone="text-accent" label={t("about.proof.util", { base: fmtPct(k.utilisation.baseline) })} />
          <ProofStat value={fmtNum(k.searchMin.value, lang)} tone="text-accent" label={t("about.proof.search", { base: fmtNum(k.searchMin.baseline, lang) })} />
          {showFresh && <ProofStat value={fmtInt(fresh, lang)} tone="text-ink" label={t("about.proof.fresh")} />}
        </dl>
      ) : (
        <div className="!mt-8 h-32 animate-pulse rounded-xl bg-wash" aria-busy />
      )}
      <SimNote />
      <Link href="/nmc" className="inline-flex min-h-11 items-center gap-2 text-[17px] font-semibold text-accent hover:text-accent-hover">
        {t("about.proof.link")} <Arrow />
      </Link>
    </Section>
  );
}

/** Like Stat, but laid out for a 2-up (tablet) / 3–4-up (desktop) row. */
function ProofStat({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="flex flex-col-reverse justify-end border-b border-line py-5 sm:pr-6 lg:border-b-0 lg:border-l lg:px-5 lg:first:border-l-0 lg:first:pl-0">
      <dt className="mt-3 text-[15px] leading-snug text-muted">{label}</dt>
      <dd className={`gp-num text-[40px] font-semibold xl:text-[48px] ${tone}`}>{value}</dd>
    </div>
  );
}

/** 06 · Secondary channels, compact. */
function Other() {
  const { t } = useI18n();
  return (
    <Section n={6} title={t("about.other.h")}>
      <p className="max-w-2xl">{t("about.other.p")}</p>
      <ul className="!mt-6 divide-y divide-line border-y border-line">
        {OTHER.map((d) => (
          <li key={d.href}>
            <Link href={d.href} className="group grid min-h-11 items-start gap-x-6 gap-y-1 py-4 md:grid-cols-[220px_minmax(0,1fr)_auto]">
              <span className="text-[17px] font-semibold text-ink group-hover:text-accent">{t(`about.other.${d.key}`)}</span>
              <span className="text-[15px] leading-relaxed text-muted">{t(`about.other.${d.key}.p`)}</span>
              <span className="hidden items-center gap-3 pt-0.5 font-mono text-[13px] text-faint group-hover:text-accent md:inline-flex">
                {d.href}
                <Arrow size={18} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ---------- Pipeline drawings: flat, 1.5–2.5px strokes, brand colours ---------- */

const INK = "#18181b";
const ROAD = "#e7e5e4";
const STONE = "#d6d3d1";
const ACCENT = "#1f4fd1";
const FREE = "#16a34a";

/** 1 · A CCTV camera on a shop gate, looking down at the lane's parking strip. */
function GateCameraArt() {
  return (
    <svg viewBox="0 0 160 104" className="h-[104px] w-auto" fill="none" aria-hidden>
      {/* shop front + shutter */}
      <rect x="4" y="8" width="44" height="72" fill={STONE} />
      <path d="M10 30h32M10 38h32M10 46h32M10 54h32M10 62h32M10 70h32" stroke="#fff" strokeWidth="1.5" />
      {/* bracket + camera */}
      <path d="M48 18h10" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <g transform="rotate(24 58 18)">
        <rect x="56" y="12" width="26" height="12" rx="3" fill={INK} />
        <rect x="82" y="14.5" width="5" height="7" rx="1.5" fill={INK} />
      </g>
      <circle cx="61" cy="17" r="1.6" fill="#dc2626" />
      {/* field of view onto the strip */}
      <path d="M82 34L60 84M82 34l74 50" stroke={ACCENT} strokeWidth="1.5" strokeDasharray="3 3" />
      {/* lane + parking strip */}
      <rect x="0" y="84" width="160" height="20" fill={ROAD} />
      <rect x="64" y="88" width="20" height="12" rx="3" fill={INK} />
      <rect x="90" y="88" width="20" height="12" rx="3" fill={INK} />
      <rect x="116" y="88" width="20" height="12" rx="3" stroke={FREE} strokeWidth="1.5" strokeDasharray="3 2.5" />
      <rect x="142" y="88" width="14" height="12" rx="3" stroke={FREE} strokeWidth="1.5" strokeDasharray="3 2.5" />
    </svg>
  );
}

/** 2 · An old phone counting: boxes around each vehicle, the count beside it. */
function CountArt() {
  return (
    <svg viewBox="0 0 160 104" className="h-[104px] w-auto" fill="none" aria-hidden>
      <rect x="8" y="2" width="58" height="100" rx="9" fill="#fff" stroke={INK} strokeWidth="2" />
      <rect x="14" y="12" width="46" height="80" rx="2" fill={ROAD} />
      {/* car, car, bike, bike, free */}
      <rect x="20" y="17" width="22" height="11" rx="3" fill={INK} />
      <rect x="17" y="14.5" width="28" height="16" rx="2" stroke={ACCENT} strokeWidth="1.5" />
      <rect x="20" y="35" width="22" height="11" rx="3" fill={INK} />
      <rect x="17" y="32.5" width="28" height="16" rx="2" stroke={ACCENT} strokeWidth="1.5" />
      <rect x="20" y="54" width="7" height="11" rx="2" fill={INK} />
      <rect x="31" y="54" width="7" height="11" rx="2" fill={INK} />
      <rect x="17" y="51.5" width="24" height="16" rx="2" stroke={ACCENT} strokeWidth="1.5" />
      <rect x="20" y="73" width="22" height="11" rx="3" stroke={FREE} strokeWidth="1.5" strokeDasharray="3 2.5" />
      {/* tally */}
      <path d="M76 52h12" stroke="#a8a29e" strokeWidth="2" strokeLinecap="round" />
      <rect x="96" y="20" width="60" height="22" rx="4" fill="none" stroke={ACCENT} strokeWidth="1.5" />
      <rect x="102" y="27" width="14" height="8" rx="2" fill={INK} />
      <text x="124" y="36" fontSize="13" fontWeight="600" fill={INK} fontFamily="ui-monospace, monospace">3</text>
      <rect x="96" y="48" width="60" height="22" rx="4" fill="none" stroke={ACCENT} strokeWidth="1.5" />
      <rect x="102" y="55" width="5" height="8" rx="1.5" fill={INK} />
      <rect x="110" y="55" width="5" height="8" rx="1.5" fill={INK} />
      <text x="124" y="64" fontSize="13" fontWeight="600" fill={INK} fontFamily="ui-monospace, monospace">2</text>
      <rect x="96" y="76" width="60" height="22" rx="4" fill="none" stroke={FREE} strokeWidth="1.5" strokeDasharray="3 2.5" />
      <text x="124" y="92" fontSize="13" fontWeight="600" fill={FREE} fontFamily="ui-monospace, monospace">6</text>
      <path d="M102 87h14" stroke={FREE} strokeWidth="1.5" strokeDasharray="3 2.5" />
    </svg>
  );
}

/** 3 · The entire message, as text. */
function PayloadArt() {
  return (
    <div>
      <pre className="rounded-xl border border-line bg-surface px-4 py-3 font-mono text-[14px] leading-[1.45] text-ink">
        {"{\n"}
        {"  "}
        <span className="text-accent">&quot;cars&quot;</span>: 3,{"\n"}
        {"  "}
        <span className="text-accent">&quot;bikes&quot;</span>: 2,{"\n"}
        {"  "}
        <span className="text-accent">&quot;spots&quot;</span>: 6{"\n"}
        {"}"}
      </pre>
    </div>
  );
}

/** 4 · What a driver sees for that payload. */
function DriverArt() {
  const { t } = useI18n();
  return (
    <div className="w-full max-w-[240px] border-l-[3px] border-free-paint pl-4">
      <StatusMark status="free" size="md" />
      <div className="mt-1 text-[24px] font-semibold leading-tight tracking-tight text-ink">{t("about.node.s4.spots", { n: PAYLOAD_FREE })}</div>
      <div className="mt-1.5 inline-flex items-center gap-2 text-[13px] font-medium text-muted">
        <span className="gp-live-dot text-accent" aria-hidden />
        {t("about.layer.camera.shows")}
      </div>
    </div>
  );
}

function CameraIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 7h12a2 2 0 0 1 2 2v1l4-2v8l-4-2v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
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
