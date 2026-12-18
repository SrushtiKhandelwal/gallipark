"use client";

// NMC side of resident flags (PRD S5) and trust checks (S4), plus CSV export links (N7):
//   <FlagReviewQueue />     open / reviewed / dismissed flags with Mark reviewed / Dismiss
//   <ConflictList />        lanes with Free-vs-Full clashes from different phones
//   <ExportLinks />         "Download data" CSV links

import Link from "next/link";
import { useState } from "react";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import { FLAG_STATUSES, type FlagStatus, type FlagsResponse } from "@/lib/platform/flags";
import type { ZoneConflict } from "@/lib/platform/trust";
import { useLive } from "@/lib/useLive";
import { DownloadIcon } from "./icons";
import { useAgo } from "./time";

export function FlagReviewQueue({ className = "" }: { className?: string }) {
  const { t, lang } = useI18n();
  const ago = useAgo();
  const [tab, setTab] = useState<FlagStatus>("open");
  const { data, loading, error, refresh } = useLive<FlagsResponse>(`/api/flags?status=${tab}&limit=50`, 30000);
  // Flags acted on in this session, hidden immediately (optimistic) until the next refresh.
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<number | null>(null);

  async function setStatus(id: number, status: FlagStatus) {
    setBusy(id);
    try {
      const res = await fetch(`/api/flags/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
      if (res.ok) setHidden((h) => new Set(h).add(id));
      await refresh();
    } finally {
      setBusy(null);
    }
  }

  const flags = (data?.flags ?? []).filter((f) => f.status === tab && !hidden.has(f.id));

  return (
    <section className={className} aria-labelledby="gp-flags-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="gp-flags-title" className="text-lg font-semibold text-ink">
            {t("plt.queue.title")}
          </h2>
          <p className="mt-1 max-w-xl text-sm text-muted">{t("plt.queue.subtitle")}</p>
        </div>
        <div role="tablist" className="flex items-center gap-4 text-sm">
          {FLAG_STATUSES.map((s) => (
            <button
              key={s}
              role="tab"
              type="button"
              aria-selected={tab === s}
              onClick={() => {
                setTab(s);
                setHidden(new Set());
              }}
              className={`border-b-2 pb-1 font-medium transition-colors ${tab === s ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"}`}
            >
              {t(`plt.queue.status.${s}`)}
              {data?.counts && <span className="ml-1.5 tabular-nums text-faint">{data.counts[s]}</span>}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <p className="mt-4 text-sm text-muted">{t("loading")}</p>
      ) : error && !data ? (
        <p className="mt-4 text-sm text-full">{t("error.generic")}</p>
      ) : flags.length === 0 ? (
        <p className="mt-4 border-y border-line py-6 text-sm text-muted">{tab === "open" ? t("plt.queue.empty.open") : t("plt.queue.empty.other")}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {flags.map((f) => (
            <li key={f.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-ink">{t(`plt.flag.kind.${f.kind}`)}</p>
                <p className="mt-0.5 text-sm text-muted">
                  <Link href={`/zone/${f.zoneId}`} className="text-ink underline-offset-4 hover:text-accent hover:underline">
                    {localName(f.zone, lang)}
                  </Link>
                  {" · "}
                  {t(`area.${f.zone.areaId}`)}
                  {" · "}
                  {ago(f.createdAt)}
                </p>
                {f.note && <p className="mt-2 max-w-prose border-l-2 border-line pl-3 text-sm text-ink">{f.note}</p>}
                {f.laneOpenFlags > 1 && <p className="mt-2 text-xs font-medium text-filling">{t("plt.queue.repeat", { n: f.laneOpenFlags })}</p>}
              </div>
              <div className="flex shrink-0 gap-2">
                {f.status === "open" ? (
                  <>
                    <button
                      type="button"
                      disabled={busy === f.id}
                      onClick={() => setStatus(f.id, "reviewed")}
                      className="h-9 rounded-lg bg-accent px-3 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                    >
                      {t("plt.queue.markReviewed")}
                    </button>
                    <button
                      type="button"
                      disabled={busy === f.id}
                      onClick={() => setStatus(f.id, "dismissed")}
                      className="h-9 rounded-lg border border-line px-3 text-sm font-medium text-muted hover:bg-wash hover:text-ink disabled:opacity-50"
                    >
                      {t("plt.queue.dismiss")}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy === f.id}
                    onClick={() => setStatus(f.id, "open")}
                    className="h-9 rounded-lg border border-line px-3 text-sm font-medium text-muted hover:bg-wash hover:text-ink disabled:opacity-50"
                  >
                    {t("plt.queue.reopen")}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ConflictsResponse = {
  hours: number;
  conflicts: (ZoneConflict & { zone: { id: number; nameEn: string; nameHi: string; nameMr: string; areaId: string } | null })[];
  reputation: { devices: number; lowTrust: number; averageScore: number | null };
};

export function ConflictList({ hours = 3, className = "" }: { hours?: number; className?: string }) {
  const { t, lang } = useI18n();
  const ago = useAgo();
  const { data } = useLive<ConflictsResponse>(`/api/flags/conflicts?hours=${hours}`, 60000);
  return (
    <section className={className} aria-labelledby="gp-conf-title">
      <h2 id="gp-conf-title" className="text-lg font-semibold text-ink">
        {t("plt.conf.title")}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("plt.conf.subtitle")}</p>
      {!data ? (
        <p className="mt-4 text-sm text-muted">{t("loading")}</p>
      ) : data.conflicts.length === 0 ? (
        <p className="mt-4 border-y border-line py-6 text-sm text-muted">{t("plt.conf.empty", { h: data.hours })}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {data.conflicts.map((c) => (
            <li key={c.zoneId} className="flex items-baseline justify-between gap-3 py-3">
              <Link href={`/zone/${c.zoneId}`} className="min-w-0 truncate font-medium text-ink hover:text-accent">
                {c.zone ? localName(c.zone, lang) : `#${c.zoneId}`}
              </Link>
              <span className="shrink-0 text-sm text-muted">
                {t("plt.conf.row", { pairs: c.pairs, devices: c.devices })} · {ago(c.lastAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {data && data.reputation.devices > 0 && (
        <p className="mt-3 text-xs text-faint">{t("plt.conf.summary", { n: data.reputation.devices, low: data.reputation.lowTrust })}</p>
      )}
    </section>
  );
}

export function ExportLinks({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const links = [
    { href: "/api/export/zones.csv", label: t("plt.export.zones") },
    { href: "/api/export/reports.csv?days=7", label: t("plt.export.reports7") },
    { href: "/api/export/reports.csv?days=30", label: t("plt.export.reports30") },
  ];
  return (
    <section className={className} aria-labelledby="gp-export-title">
      <h2 id="gp-export-title" className="text-sm font-semibold text-ink">
        {t("plt.export.title")}
      </h2>
      <ul className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
        {links.map((l) => (
          <li key={l.href}>
            {/* Plain <a>: route handlers are downloads, not client navigations. */}
            <a href={l.href} download className="inline-flex items-center gap-1.5 text-sm font-medium text-accent underline-offset-4 hover:underline">
              <DownloadIcon />
              {l.label}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-faint">{t("plt.export.note")}</p>
    </section>
  );
}
