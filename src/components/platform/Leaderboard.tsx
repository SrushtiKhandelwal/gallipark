"use client";

// Lane Mitra leaderboard (PRD S6), body of /leaderboard. A clean ranked list, not cards:
// rank, Mitra + shop, lane, updates. Top 3 get the "NMC certificate of appreciation" line.

import Link from "next/link";
import { useState } from "react";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import type { LeaderboardResponse } from "@/lib/platform/leaderboard";
import { useLive } from "@/lib/useLive";
import { useAgo } from "./time";

const WINDOWS = [7, 30] as const;

function Rosette({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <circle cx="12" cy="9" r="5.5" />
      <path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5" />
    </svg>
  );
}

export function Leaderboard() {
  const { t, lang } = useI18n();
  const ago = useAgo();
  const [days, setDays] = useState<(typeof WINDOWS)[number]>(7);
  const { data, loading, error } = useLive<LeaderboardResponse>(`/api/leaderboard?days=${days}`, 60000);
  const rows = data?.days === days ? data.mitras : null;
  const active = rows?.filter((r) => r.reports > 0).length ?? 0;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-20 pt-10">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{t("plt.lb.title")}</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted">{t("plt.lb.subtitle", { d: days })}</p>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <p className="text-sm text-muted">{rows ? t("plt.lb.total", { n: data!.totalReports, m: active }) : "\u00a0"}</p>
          <div className="flex items-center gap-3 text-sm" role="radiogroup" aria-label={t("plt.lb.window")}>
            {WINDOWS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={days === d}
                onClick={() => setDays(d)}
                className={`font-medium transition-colors ${days === d ? "text-accent" : "text-muted hover:text-ink"}`}
              >
                {t("plt.lb.days", { n: d })}
              </button>
            ))}
          </div>
        </div>

        {!rows ? (
          loading || !error ? (
            <ul className="divide-y divide-line" aria-busy>
              {Array.from({ length: 5 }, (_, i) => (
                <li key={i} className="flex items-center gap-5 py-5">
                  <span className="h-7 w-7 animate-pulse rounded bg-wash" />
                  <span className="h-5 flex-1 animate-pulse rounded bg-wash" />
                  <span className="h-5 w-16 animate-pulse rounded bg-wash" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-muted">{t("error.generic")}</p>
          )
        ) : rows.length === 0 ? (
          <p className="py-8 text-muted">{t("plt.lb.empty")}</p>
        ) : (
          <ol className="divide-y divide-line">
            {rows.map((r) => {
              const top = r.rank <= 3 && r.reports > 0;
              return (
                <li key={r.mitraId} className="flex items-start gap-4 py-5 sm:gap-6">
                  <span className={`w-8 shrink-0 text-right text-2xl font-semibold tabular-nums leading-7 ${top ? "text-accent" : "text-faint"}`}>{r.rank}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-semibold leading-7 text-ink">
                      {r.name}
                      {r.shopName && <span className="font-normal text-muted"> · {r.shopName}</span>}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      <Link href={`/zone/${r.zone.id}`} className="underline-offset-4 hover:text-accent hover:underline">
                        {localName(r.zone, lang)}
                      </Link>
                      {" · "}
                      {t(`area.${r.zone.areaId}`)}
                    </p>
                    {top && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
                        <Rosette />
                        {t("plt.lb.cert")}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-lg font-semibold tabular-nums leading-7 text-ink">{t("plt.lb.updates", { n: r.reports })}</p>
                    <p className="mt-0.5 text-xs text-muted">{r.reports > 0 ? t("plt.lb.activeDays", { n: r.activeDays }) : t("plt.lb.none")}</p>
                    {r.lastReportAt && <p className="text-xs text-faint">{t("plt.lb.last", { ago: ago(r.lastReportAt) })}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <section className="mt-12 border-t border-line pt-6">
          <p className="flex max-w-2xl items-start gap-2 text-muted">
            <Rosette className="mt-1 h-4 w-4 shrink-0 text-accent" />
            {t("plt.lb.certNote")}
          </p>
          <Link href="/mitra" className="mt-4 inline-block font-medium text-accent underline-offset-4 hover:underline">
            {t("plt.lb.become")} →
          </Link>
          {data?.includesSimulated && <p className="mt-6 text-xs text-faint">{t("simulated.note")}</p>}
        </section>
      </main>
    </>
  );
}
