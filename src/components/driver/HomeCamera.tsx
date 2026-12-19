"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { CameraStats } from "@/lib/types";
import { ButtonLink } from "@/components/ui/Button";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { LiveLabel } from "@/components/ui/LiveLabel";
import { ChevronIcon } from "./bits";
import { CameraIcon } from "./CameraBits";

const STEPS = [1, 2, 3, 4] as const;

/**
 * The headline of the home page: how a camera node turns an existing camera into a live
 * parking counter, the privacy promise, live network numbers and the two ways in.
 */
export function HomeCameraStory({ stats, failed }: { stats: CameraStats | null; failed: boolean }) {
  const { t } = useI18n();
  return (
    <section id="how" className="mt-16 scroll-mt-20" aria-labelledby="cam-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="gp-kicker text-accent">{t("drv.pipe.kicker")}</p>
          <h2 id="cam-heading" className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">
            {t("drv.pipe.heading")}
          </h2>
        </div>
        <Link href="/about" className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-accent hover:underline">
          {t("drv.pipe.more")}
          <ChevronIcon size={16} />
        </Link>
      </div>

      {/* camera -> counted on the device -> only a number is sent -> drivers see free spots */}
      <ol className="mt-6 divide-y divide-line border-y border-line md:grid md:grid-cols-4 md:divide-y-0 md:border-b-0 md:border-t-2 md:border-t-ink">
        {STEPS.map((n) => (
          <li key={n} className="relative flex items-start gap-4 py-5 md:block md:py-6 md:pr-8">
            <StepDrawing step={n} className="h-[56px] w-[84px] shrink-0 md:h-[72px] md:w-[108px]" />
            <div className="min-w-0 md:mt-4">
              <h3 className="text-lg font-semibold leading-snug text-ink">
                <span className="gp-num mr-2 text-accent">{n}</span>
                {t(`drv.pipe.${n}.title`)}
              </h3>
              <p className="mt-1 text-[15px] leading-relaxed text-muted">{t(`drv.pipe.${n}.body`)}</p>
              {n === 3 && (
                <code className="mt-2 inline-block rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-[13px] text-ink">
                  {'{"cars":3,"bikes":2,"spots":6}'}
                </code>
              )}
            </div>
            {n < 4 && (
              <span className="absolute right-2 top-[42px] hidden text-line-strong md:block" aria-hidden>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12h15M14 6l6 6-6 6" />
                </svg>
              </span>
            )}
          </li>
        ))}
      </ol>

      {/* the privacy promise, in one line */}
      <p className="mt-6 flex items-start gap-3 text-xl font-semibold leading-snug tracking-tight text-ink sm:text-2xl">
        <ShieldIcon />
        <span>
          {t("drv.pipe.privacy")} <span className="text-free">{t("drv.pipe.privacy2")}</span>
        </span>
      </p>

      {/* live numbers from the camera network */}
      <div className="mt-8 border-t-2 border-ink">
        <div className="flex items-center justify-between gap-3 pt-3">
          <LiveLabel>{t("drv.stats.kicker")}</LiveLabel>
          {failed && !stats && <span className="text-[13px] text-faint">{t("drv.home.countsUnavailable")}</span>}
        </div>
        <dl className="grid grid-cols-2 sm:grid-cols-4">
          <Stat value={stats?.online} label={t("drv.stats.online", { total: stats?.total ?? "–" })} />
          <Stat value={stats?.lanesCovered} label={t("drv.stats.lanes", { total: stats?.lanesTotal ?? "–" })} />
          <Stat value={stats?.readingsToday} label={t("drv.stats.readings")} />
          <Stat value={stats ? stats.videoBytesSent : undefined} label={t("drv.stats.video")} tone="text-free" />
        </dl>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/camera" size="lg" variant="secondary" className="sm:w-auto">
          <CameraIcon size={20} className="text-accent" />
          {t("drv.entry.camera")}
        </ButtonLink>
        <ButtonLink href="/nmc" size="lg" variant="secondary" className="sm:w-auto">
          <ChartIcon />
          {t("drv.entry.nmc")}
        </ButtonLink>
      </div>
    </section>
  );
}

/** Secondary: what fills the gaps on lanes with no camera yet. */
export function HomeBackupLayers({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const rows = ["mitra", "taps", "forecast"] as const;
  return (
    <section className={className} aria-labelledby="backup-heading">
      <h2 id="backup-heading" className="text-2xl font-semibold tracking-tight text-ink">
        {t("drv.backup.heading")}
      </h2>
      <p className="mt-1 text-[15px] leading-relaxed text-muted">{t("drv.backup.lead")}</p>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <li key={r} className="py-4">
            <div className="text-[17px] font-semibold text-ink">{t(`drv.backup.${r}.title`)}</div>
            <p className="mt-0.5 text-[15px] leading-relaxed text-muted">{t(`drv.backup.${r}.body`)}</p>
          </li>
        ))}
      </ul>
      <Link href="/mitra" className="mt-2 inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-accent hover:underline">
        {t("drv.backup.mitraLink")}
        <ChevronIcon size={16} />
      </Link>
    </section>
  );
}

function Stat({ value, label, tone = "text-ink" }: { value: number | undefined; label: string; tone?: string }) {
  return (
    <div className="flex flex-col-reverse justify-end border-b border-line py-4 pr-4 sm:border-b-0">
      <dt className="mt-1.5 text-[15px] leading-snug text-muted">{label}</dt>
      <dd className={`gp-num text-[40px] font-semibold ${value == null ? "text-line-strong" : tone}`}>
        {value == null ? "–" : <AnimatedNumber value={value} />}
      </dd>
    </div>
  );
}

function ShieldIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6L12 3Z" />
      <path d="m8.8 12.2 2.3 2.3 4.3-4.6" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1f4fd1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}

// ---- Step drawings: flat, geometric, same language as the brand art ----

const INK = "#18181b";
const BLUE = "#1f4fd1";
const FREE = "#16a34a";
const LINE = "#d6d3d1";

function StepDrawing({ step, className = "" }: { step: 1 | 2 | 3 | 4; className?: string }) {
  return (
    <svg viewBox="0 0 108 72" className={className} aria-hidden>
      {step === 1 && (
        <>
          {/* shop gate camera on a bracket, watching the parking strip */}
          <rect x="6" y="6" width="4" height="62" rx="1" fill={INK} />
          <path d="M10 14h8" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
          <g transform="rotate(18 26 15)">
            <rect x="16" y="9" width="24" height="11" rx="2.5" fill={BLUE} />
            <circle cx="37" cy="14.5" r="2.4" fill="#fff" />
          </g>
          <path d="M40 22 L102 50 L102 68 L30 68 Z" fill={BLUE} opacity="0.1" />
          <rect x="40" y="56" width="18" height="10" rx="3" fill={INK} />
          <rect x="62" y="56" width="18" height="10" rx="3" fill="none" stroke={FREE} strokeWidth="1.8" strokeDasharray="3 2.5" />
          <rect x="84" y="56" width="18" height="10" rx="3" fill={INK} />
        </>
      )}
      {step === 2 && (
        <>
          {/* old phone counting: a box around each vehicle */}
          <rect x="30" y="2" width="48" height="68" rx="7" fill="#fff" stroke={INK} strokeWidth="2.2" />
          <rect x="35" y="10" width="38" height="44" rx="2" fill="#f4f3ef" />
          <rect x="38" y="16" width="14" height="9" rx="2.5" fill={INK} />
          <rect x="36" y="14" width="18" height="13" rx="1.5" fill="none" stroke={BLUE} strokeWidth="1.6" />
          <rect x="56" y="34" width="14" height="9" rx="2.5" fill={INK} />
          <rect x="54" y="32" width="18" height="13" rx="1.5" fill="none" stroke={BLUE} strokeWidth="1.6" />
          <rect x="39" y="37" width="8" height="5" rx="2" fill={INK} />
          <rect x="37.5" y="35.5" width="11" height="8" rx="1.5" fill="none" stroke={BLUE} strokeWidth="1.4" />
          <rect x="44" y="59" width="20" height="4" rx="2" fill={LINE} />
        </>
      )}
      {step === 3 && (
        <>
          {/* the phone sends only a tiny message; the video is crossed out and stays */}
          <rect x="4" y="16" width="26" height="40" rx="5" fill="#fff" stroke={INK} strokeWidth="2.2" />
          <path d="M34 36h30" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 6" />
          <path d="M60 31l6 5-6 5" fill="none" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="70" y="26" width="34" height="20" rx="4" fill={BLUE} />
          <text x="87" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" fontFamily="ui-monospace, monospace">
            3·2·6
          </text>
          <rect x="9" y="27" width="16" height="12" rx="2" fill="none" stroke="#a8a29e" strokeWidth="1.6" />
          <path d="M7 44 27 24" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {step === 4 && (
        <>
          {/* the driver's lane row: a green free count */}
          <rect x="22" y="2" width="64" height="68" rx="8" fill="#fff" stroke={INK} strokeWidth="2.2" />
          <rect x="28" y="12" width="3" height="22" rx="1.5" fill={FREE} />
          <rect x="35" y="14" width="26" height="5" rx="2.5" fill={INK} />
          <rect x="35" y="24" width="18" height="4" rx="2" fill={LINE} />
          <text x="78" y="32" textAnchor="end" fontSize="20" fontWeight="700" fill={FREE} fontFamily="ui-sans-serif, system-ui">
            3
          </text>
          <rect x="28" y="42" width="3" height="20" rx="1.5" fill="#d97706" />
          <rect x="35" y="44" width="22" height="5" rx="2.5" fill={INK} />
          <rect x="35" y="54" width="14" height="4" rx="2" fill={LINE} />
          <text x="78" y="61" textAnchor="end" fontSize="20" fontWeight="700" fill="#b45309" fontFamily="ui-sans-serif, system-ui">
            1
          </text>
        </>
      )}
    </svg>
  );
}
