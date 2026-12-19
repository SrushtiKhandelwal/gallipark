"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { OccupancyBar, STATUS_COLOR, StatusMark } from "@/components/ui/StatusMark";
import { statusFromOccupancy } from "@/lib/availability";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { Lang } from "@/lib/i18n/types";
import type { CameraDetailResponse, CameraDTO, CameraKind, CamerasResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { useNow } from "@/lib/useNow";
import { fmtInt, fmtPct } from "./format";

const laneName = (c: CameraDTO, lang: Lang) => (lang === "hi" ? c.zoneNameHi : lang === "mr" ? c.zoneNameMr : c.zoneNameEn) || c.zoneNameEn;

/** "40 s ago" / "3 min ago" / "2 h ago" for a camera's last reading. */
function useSeenAgo() {
  const { t } = useI18n();
  const now = useNow(5000);
  return (iso: string | null) => {
    if (!iso || !now) return "–";
    const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
    if (s < 60) return t("nmc.cam.secAgo", { n: Math.max(s, 1) });
    if (s < 3600) return t("time.minAgo", { n: Math.round(s / 60) });
    if (s < 48 * 3600) return t("time.hrAgo", { n: Math.round(s / 3600) });
    return t("nmc.time.daysAgo", { n: Math.round(s / 86400) });
  };
}

/** Line drawings for the data-flow strip. 2 px strokes, no tinted backgrounds. */
function FlowIcon({ step }: { step: number }) {
  const common = { width: 28, height: 28, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (step) {
    case 0: // CCTV camera on a pole
      return (
        <svg {...common}>
          <path d="M3 7.5 15.5 4l1.5 5L4.5 12.5z" />
          <path d="m17 6.5 3.5-1v4l-3 .9" />
          <path d="M8 11.5 9 15H4v5" />
        </svg>
      );
    case 1: // chip: counted on the device
      return (
        <svg {...common}>
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <path d="M9 2.5v3.5M15 2.5v3.5M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5" />
          <path d="M9.5 12h5" />
        </svg>
      );
    case 2: // numbers only
      return (
        <svg {...common}>
          <path d="M7 4c-2 0-2 1.5-2 3v2c0 1.5-1 2.5-2 3 1 .5 2 1.5 2 3v2c0 1.5 0 3 2 3M17 4c2 0 2 1.5 2 3v2c0 1.5 1 2.5 2 3-1 .5-2 1.5-2 3v2c0 1.5 0 3-2 3" />
          <path d="M10 9.5h1.5V15M10 15h3" />
        </svg>
      );
    case 3: // GalliPark: the P sign
      return (
        <svg {...common}>
          <rect x="4" y="3" width="16" height="18" rx="3" />
          <path d="M10 16.5v-9h3a2.6 2.6 0 0 1 0 5.2h-3" />
        </svg>
      );
    default: // drivers and the city
      return (
        <svg {...common}>
          <path d="M5 16.5h14M6.5 16.5l1.2-4.3A2 2 0 0 1 9.6 10.7h4.8a2 2 0 0 1 1.9 1.5l1.2 4.3M7 16.5V19M17 16.5V19" />
          <path d="M8 4.5h8M12 4.5v3.5" />
        </svg>
      );
  }
}

/** Camera → on-device count → numbers only → GalliPark → drivers & NMC. */
function DataFlow({ sample }: { sample: string }) {
  const { t } = useI18n();
  const steps = [0, 1, 2, 3, 4];
  return (
    <ol className="grid gap-0 border-y border-line lg:grid-cols-5">
      {steps.map((i) => (
        <li key={i} className={`relative flex gap-4 py-5 lg:flex-col lg:gap-3 lg:px-5 lg:first:pl-0 ${i > 0 ? "border-t border-line lg:border-l lg:border-t-0" : ""}`}>
          <div className={`shrink-0 ${i === 1 ? "text-accent" : "text-ink"}`}>
            <FlowIcon step={i} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="gp-num text-[13px] font-semibold text-faint">{i + 1}</span>
              <span className="text-[15px] font-semibold leading-snug text-ink">{t(`nmc.cam.flow.${i}`)}</span>
            </div>
            <p className="mt-1 text-[13px] leading-snug text-muted">{t(`nmc.cam.flow.${i}.sub`)}</p>
            {i === 2 && <code className="mt-2 inline-block max-w-full break-all rounded-md border border-line bg-white px-2 py-1 font-mono text-[12px] text-ink">{sample}</code>}
          </div>
          {i < 4 && (
            <svg className="absolute -bottom-2.5 left-3 z-10 rotate-90 bg-canvas text-faint lg:-right-2.5 lg:bottom-auto lg:left-auto lg:top-6 lg:rotate-0" width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path d="M5 9h8M10 5.5 13.5 9 10 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </li>
      ))}
    </ol>
  );
}

function Stat({ label, value, unit, note }: { label: string; value: string; unit?: string; note?: string }) {
  return (
    <div className="flex flex-col border-t border-line pb-6 pt-5 [&:nth-child(-n+2)]:border-t-0 lg:border-l lg:border-t-0 lg:px-6 lg:first:border-l-0 lg:first:pl-0">
      <div className="text-[13px] font-medium leading-snug text-muted">{label}</div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="gp-num text-[36px] font-semibold text-ink sm:text-[44px]">{value}</span>
        {unit && <span className="text-[15px] text-muted">{unit}</span>}
      </div>
      {note && <div className="mt-1.5 text-[13px] leading-snug text-faint">{note}</div>}
    </div>
  );
}

/** Tiny occupancy trend from the camera's recent readings (newest last). */
function Sparkline({ id, online }: { id: number; online: boolean }) {
  const { t } = useI18n();
  const detail = useLive<CameraDetailResponse>(`/api/cameras/${id}`, 60000);
  const pts = (detail.data?.readings ?? []).slice(-36);
  if (pts.length < 2) return <span className="block h-7 w-24" aria-hidden />;
  const W = 96;
  const H = 28;
  const xy = pts.map((r, i) => [(i / (pts.length - 1)) * W, 2 + (1 - Math.min(1, Math.max(0, r.occupancy))) * (H - 4)] as const);
  const last = pts[pts.length - 1];
  const color = online ? STATUS_COLOR[statusFromOccupancy(last.occupancy)] : STATUS_COLOR.unknown;
  return (
    <svg width={W} height={H} viewBox={`-2 0 ${W + 4} ${H}`} className="block overflow-visible" role="img" aria-label={t("nmc.cam.trend", { n: pts.length })}>
      <line x1={0} x2={W} y1={H - 2} y2={H - 2} stroke="#e7e5e4" strokeWidth={1} />
      <polyline points={xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} fill="none" stroke="#a8a29e" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r={2.75} fill={color} />
    </svg>
  );
}

const KIND_ORDER: Record<CameraKind, number> = { city: 0, shop: 1, phone: 2 };

function CameraRow({ c }: { c: CameraDTO }) {
  const { t, lang } = useI18n();
  const ago = useSeenAgo();
  const r = c.last;
  const status = r ? statusFromOccupancy(r.occupancy) : null;
  const who = [t(`nmc.cam.kind.${c.kind}`), c.host ?? t("nmc.cam.volunteer")].join(" · ");
  return (
    <li>
      <Link
        href={`/zone/${c.zoneId}`}
        className={`group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 transition-colors hover:bg-wash sm:-mx-3 sm:px-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1.1fr)_minmax(0,1fr)_150px_104px_96px] ${c.online ? "" : "opacity-70"}`}
      >
        {/* Camera */}
        <div className="col-span-2 flex min-w-0 items-start gap-3 lg:col-span-1">
          <span className="mt-[7px] flex h-2.5 w-2.5 shrink-0 items-center justify-center" title={c.online ? t("nmc.cam.online") : t("nmc.cam.offline")}>
            {c.online ? <span className="gp-live-dot text-free-paint" aria-hidden /> : <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-faint" aria-hidden />}
          </span>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold leading-snug text-ink group-hover:text-accent">{c.name}</div>
            <div className="truncate text-[13px] text-muted">
              {who}
              {!c.simulated && <span className="font-semibold text-accent"> · {t("nmc.cam.real")}</span>}
            </div>
            <span className="sr-only">{c.online ? t("nmc.cam.online") : t("nmc.cam.offline")}</span>
          </div>
        </div>

        {/* Lane */}
        <div className="col-span-2 min-w-0 pl-[22px] lg:col-span-1 lg:pl-0">
          <div className="text-[15px] leading-snug text-ink">{laneName(c, lang)}</div>
          <div className="text-[13px] text-faint">{t(`area.${c.areaId}`)}</div>
        </div>

        {/* Count */}
        <div className="min-w-0 pl-[22px] lg:pl-0">
          {r ? (
            <>
              <div className="text-[15px] font-semibold tabular-nums text-ink">
                {t(r.cars === 1 ? "nmc.cam.car1" : "nmc.cam.carN", { n: r.cars })} · {t(r.twoWheelers === 1 ? "nmc.cam.bike1" : "nmc.cam.bikeN", { n: r.twoWheelers })}
              </div>
              <div className="text-[13px] text-faint">{t("nmc.cam.inSpots", { n: c.spotsInView })}</div>
            </>
          ) : (
            <div className="text-[13px] text-faint">{t("nmc.cam.noReading")}</div>
          )}
        </div>

        {/* Status + bar */}
        <div className="min-w-[120px] lg:min-w-0">
          {r && status ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <StatusMark status={status} size="sm" />
                <span className="text-[13px] tabular-nums text-muted">{t("nmc.cam.taken", { pct: fmtPct(r.occupancy) })}</span>
              </div>
              <OccupancyBar occupancy={r.occupancy} status={status} className="mt-2" />
            </>
          ) : (
            <span className="text-[13px] text-faint">–</span>
          )}
        </div>

        {/* Trend */}
        <div className="hidden lg:block">
          <Sparkline id={c.id} online={c.online} />
        </div>

        {/* Last seen */}
        <div className="col-span-2 pl-[22px] text-[13px] tabular-nums text-muted lg:col-span-1 lg:pl-0 lg:text-right">
          {c.lastSeenAt ? t("nmc.cam.seen", { ago: ago(c.lastSeenAt) }) : t("nmc.cam.never")}
        </div>
      </Link>
    </li>
  );
}

/** The headline section: live camera nodes, privacy proof, data flow, and every camera as a row. */
export function CameraNetwork() {
  const { t, lang } = useI18n();
  const live = useLive<CamerasResponse>("/api/cameras", 15000);
  const s = live.data?.stats;

  const cameras = useMemo(
    () =>
      [...(live.data?.cameras ?? [])].sort(
        (a, b) => Number(b.online) - Number(a.online) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.name.localeCompare(b.name),
      ),
    [live.data],
  );

  // A real payload from a live camera, so the "numbers only" claim is shown, not just told.
  const sampleCam = cameras.find((c) => c.online && c.last) ?? cameras.find((c) => c.last);
  const sample = sampleCam?.last
    ? `{"cars":${sampleCam.last.cars},"bikes":${sampleCam.last.twoWheelers},"spots":${sampleCam.spotsInView}}`
    : `{"cars":3,"bikes":2,"spots":6}`;
  const bytes = s?.avgPayloadBytes ? Math.round(s.avgPayloadBytes) : null;

  return (
    <div>
      {/* Privacy proof: the one number that matters most to a city */}
      <div className="grid gap-6 rounded-2xl bg-free-soft px-5 py-6 sm:px-8 sm:py-7 lg:grid-cols-[minmax(0,auto)_minmax(0,1fr)] lg:items-center lg:gap-12">
        <div>
          <div className="text-[13px] font-semibold text-free">{t("nmc.cam.video.label")}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="gp-num text-[64px] font-semibold leading-none text-free sm:text-[80px]">0</span>
            <span className="text-[22px] font-semibold text-free">{t("nmc.cam.bytes")}</span>
          </div>
        </div>
        <div className="max-w-2xl">
          <p className="text-[17px] font-semibold leading-snug text-ink">{t("nmc.cam.video.title")}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            {t("nmc.cam.video.body", { bytes: bytes != null ? fmtInt(bytes, lang) : "~100" })}
          </p>
        </div>
      </div>

      {/* Network numbers */}
      <div className="mt-10 grid grid-cols-2 gap-x-6 border-t-2 border-ink lg:grid-cols-5 lg:gap-x-0">
        {s ? (
          <>
            <Stat label={t("nmc.cam.stat.online")} value={`${s.online}/${s.total}`} note={t("nmc.cam.stat.online.note")} />
            <Stat label={t("nmc.cam.stat.lanes")} value={`${s.lanesCovered}/${s.lanesTotal}`} note={t("nmc.cam.stat.lanes.note")} />
            <Stat label={t("nmc.cam.stat.capacity")} value={fmtPct(s.capacityCovered)} note={t("nmc.cam.stat.capacity.note")} />
            <Stat label={t("nmc.cam.stat.readings")} value={fmtInt(s.readingsToday, lang)} note={t("nmc.cam.stat.readings.note")} />
            <Stat label={t("nmc.cam.stat.payload")} value={fmtInt(s.avgPayloadBytes, lang)} unit={t("nmc.cam.bytes")} note={t("nmc.cam.stat.payload.note")} />
          </>
        ) : live.error ? (
          <p className="col-span-full py-6 text-[15px] text-muted">{t("nmc.cam.error")}</p>
        ) : (
          <div className="col-span-full my-5 h-[120px] animate-pulse rounded-xl bg-wash" aria-busy />
        )}
      </div>

      {/* How the data flows */}
      <div className="mt-14">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h3 className="text-[20px] font-semibold tracking-tight text-ink">{t("nmc.cam.flow.title")}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">{t("nmc.cam.flow.sub")}</p>
          </div>
          <ButtonLink href="/camera" size="lg" className="w-full rounded-xl px-6 sm:w-auto">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
            {t("nmc.cam.add")}
          </ButtonLink>
        </div>
        <DataFlow sample={sample} />
      </div>

      {/* Every camera node */}
      <div className="mt-14">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="text-[20px] font-semibold tracking-tight text-ink">{t("nmc.cam.list.title")}</h3>
          <span className="text-[13px] text-muted">{t("nmc.cam.list.sub")}</span>
        </div>
        <div className="hidden grid-cols-[minmax(0,1.35fr)_minmax(0,1.1fr)_minmax(0,1fr)_150px_104px_96px] gap-x-4 border-b-2 border-ink pb-2.5 text-[13px] font-medium text-muted lg:grid">
          <span className="pl-[22px]">{t("nmc.cam.col.camera")}</span>
          <span>{t("nmc.table.lane")}</span>
          <span>{t("nmc.cam.col.count")}</span>
          <span>{t("nmc.table.status")}</span>
          <span>{t("nmc.cam.col.trend")}</span>
          <span className="text-right">{t("nmc.cam.col.seen")}</span>
        </div>
        {cameras.length ? (
          <ul className="divide-y divide-line border-b border-line border-t-2 border-t-ink lg:border-t-0">
            {cameras.map((c) => (
              <CameraRow key={c.id} c={c} />
            ))}
          </ul>
        ) : live.data ? (
          <div className="border-y border-line py-8">
            <p className="text-[15px] text-muted">{t("nmc.cam.empty")}</p>
          </div>
        ) : (
          <div className="h-64 animate-pulse rounded-xl bg-wash" aria-busy />
        )}
      </div>
    </div>
  );
}
