"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { use, useEffect, useMemo, useState } from "react";
import { AREA_CENTRES, isAreaId, parseNear, sortLanes } from "@/lib/driver/areas";
import { useVehicle } from "@/lib/driver/store";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import type { ZonesResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { useTimeAgo } from "@/components/ui/StatusMark";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { LiveLabel } from "@/components/ui/LiveLabel";
import { EmptyLanes } from "@/components/brand/EmptyLanes";
import { ArriveInPicker, useAreaForecast, useArrivalOffset } from "@/components/platform/ForecastStrip";
import { ChevronIcon, ErrorState, LazyZoneMap, OfflineNote, ParkedBanner, SkeletonRows, VehicleToggle } from "./bits";
import { LaneDetail, LaneRow } from "./Lane";

export function AreaView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const searchParams = useSearchParams();
  const near = useMemo(() => parseNear(searchParams.get("near")), [searchParams]);
  const { t } = useI18n();
  const [vehicle] = useVehicle();
  const known = isAreaId(slug);
  const { data, error, loading, refresh } = useLive<ZonesResponse>(known ? `/api/zones?area=${slug}&vehicle=${vehicle}` : null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const updatedAgo = useTimeAgo(data?.at ?? null);

  // "Arriving in 20 min": show and sort by the predicted availability at arrival.
  const [arriveIn] = useArrivalOffset();
  const atArrival = useAreaForecast(known ? slug : null, vehicle, arriveIn);
  const zones = useMemo(
    () =>
      (data?.zones ?? []).map((z) => {
        const f = atArrival?.get(z.id);
        return f ? { ...z, availability: { ...z.availability, status: f.status, freeSpots: f.freeSpots, occupancy: f.occupancy } } : z;
      }),
    [data, atArrival],
  );
  const lanes = useMemo(() => sortLanes(zones, near), [zones, near]);
  const selected = lanes.find((l) => l.zone.id === selectedId) ?? null;

  // Esc closes the lane panel.
  useEffect(() => {
    if (selectedId == null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelectedId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  if (!known) {
    return (
      <Shell>
        <div className="mx-auto max-w-xl px-5 py-16 text-center">
          <h1 className="text-2xl font-semibold text-ink">{t("drv.area.notFound")}</h1>
          <p className="mt-2 text-muted">{t("drv.home.noMatch")}</p>
          <Link href="/" className="mt-6 inline-flex min-h-11 items-center font-medium text-accent">
            {t("drv.area.allAreas")}
          </Link>
        </div>
      </Shell>
    );
  }

  const areaName = t(`area.${slug}`);
  const freeLanes = lanes.filter((l) => l.zone.availability.status === "free").length;
  const freeSpots = lanes.reduce((s, l) => s + l.zone.availability.freeSpots, 0);

  return (
    <Shell>
      <main className="mx-auto w-full max-w-6xl flex-1 lg:grid lg:grid-cols-[440px_minmax(0,1fr)]">
        {/* Map: on top on phones, right side on desktop */}
        <div className="relative h-[42vh] min-h-64 border-b border-line lg:sticky lg:top-16 lg:order-2 lg:h-[calc(100dvh-4rem)] lg:border-b-0">
          <LazyZoneMap
            zones={zones}
            selectedId={selectedId}
            onSelect={setSelectedId}
            center={near ?? AREA_CENTRES[slug]}
            focus={near ? { ...near, label: t("drv.area.you") } : null}
          />
        </div>

        <section className="bg-canvas lg:order-1 lg:border-r lg:border-line">
          <div className="px-4 pb-5 pt-4 sm:px-5">
            <Link href="/" className="-ml-1 inline-flex min-h-11 items-center gap-1 text-[15px] font-medium text-muted hover:text-ink">
              <ChevronIcon dir="left" size={16} />
              {t("drv.area.allAreas")}
            </Link>
            <div className="mt-1 flex items-end justify-between gap-4">
              <div className="min-w-0">
                <LiveLabel>{updatedAgo ? t("drv.area.updated", { ago: updatedAgo }) : t("confidence.high")}</LiveLabel>
                <h1 className="mt-1.5 text-[34px] font-semibold leading-tight tracking-tight text-ink">{areaName}</h1>
              </div>
              <div className="shrink-0 pb-1 text-right" aria-live="polite">
                <div className="gp-num text-[40px] font-semibold text-free">{data ? <AnimatedNumber value={freeSpots} /> : <span className="text-line-strong">–</span>}</div>
                <div className="mt-1 text-[13px] text-muted">{t("drv.area.free")}</div>
              </div>
            </div>
            <p className="mt-2 text-[15px] text-muted">
              {data ? t("drv.area.lanesFree", { n: freeLanes, total: lanes.length }) : t("drv.area.loading")}
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <VehicleToggle className="w-full sm:w-auto" />
              <ArriveInPicker showHint />
            </div>
            <p className="mt-4 text-sm text-muted">{near ? t("drv.area.sortedFromYou") : t("drv.area.sortedFromCentre", { area: areaName })}</p>
          </div>

          <OfflineNote />

          {loading && !data ? (
            <div className="border-t border-line">
              <SkeletonRows />
            </div>
          ) : error && !data ? (
            <ErrorState message={error} onRetry={refresh} />
          ) : lanes.length === 0 ? (
            <div className="flex flex-col items-center border-t border-line px-4 py-12 text-center">
              <EmptyLanes className="h-20 w-auto" />
              <p className="mt-4 text-lg text-muted">{t("drv.area.empty")}</p>
            </div>
          ) : (
            <>
              {error && <p className="border-t border-line px-4 py-2 text-sm text-filling">{t("drv.area.stale")}</p>}
              <ul className="divide-y divide-line border-y border-line bg-canvas">
                {lanes.map(({ zone, walk }) => (
                  <LaneRow key={zone.id} zone={zone} walk={walk} selected={zone.id === selectedId} onSelect={() => setSelectedId(zone.id)} />
                ))}
              </ul>
            </>
          )}
          <p className="px-4 py-6 text-xs text-faint">{t("simulated.note")}</p>
        </section>
      </main>

      {selected && (
        <>
          <button
            type="button"
            aria-label={t("action.close")}
            onClick={() => setSelectedId(null)}
            className="fixed inset-0 z-40 animate-fade-in bg-ink/20 lg:hidden"
          />
          <div
            role="dialog"
            aria-modal="false"
            aria-label={t("drv.area.laneDetails")}
            className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] animate-sheet-up overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-surface px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-3 shadow-sheet lg:inset-x-auto lg:bottom-0 lg:left-[max(0px,calc((100%-72rem)/2))] lg:top-16 lg:max-h-none lg:w-[440px] lg:animate-fade-in lg:rounded-none lg:border-0 lg:border-r lg:px-6 lg:pt-5 lg:shadow-none"
          >
            <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-line-strong lg:hidden" aria-hidden />
            <LaneDetail
              key={selected.zone.id}
              zone={selected.zone}
              vehicle={vehicle}
              walk={selected.walk}
              walkText={near ? t("drv.detail.walkFromYou", { n: selected.walk }) : t("drv.detail.walkFromCentre", { n: selected.walk, area: areaName })}
              onClose={() => setSelectedId(null)}
              onChanged={refresh}
            />
          </div>
        </>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <ParkedBanner />
      {children}
    </div>
  );
}
