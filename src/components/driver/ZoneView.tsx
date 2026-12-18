"use client";

import Link from "next/link";
import { use, useState } from "react";
import { laneWalkMin } from "@/lib/driver/areas";
import { useVehicle } from "@/lib/driver/store";
import { useI18n, localName } from "@/lib/i18n/LanguageProvider";
import type { ZoneDetailResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { Button } from "@/components/ui/Button";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { StatusMark, useTimeAgo } from "@/components/ui/StatusMark";
import { ChevronIcon, ErrorState, LazyZoneMap, OfflineNote, ParkedBanner, SkeletonRows, VehicleToggle } from "./bits";
import { LaneDetail } from "./Lane";

type Recent = ZoneDetailResponse["recent"][number];

export function ZoneView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const zoneId = Number(id);
  const valid = Number.isInteger(zoneId) && zoneId > 0;
  const { t, lang } = useI18n();
  const [vehicle] = useVehicle();
  const { data, error, loading, refresh } = useLive<ZoneDetailResponse>(valid ? `/api/zones/${zoneId}?vehicle=${vehicle}` : null);
  const zone = data?.zone ?? null;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <ParkedBanner />
      <OfflineNote />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-4">
        <Link href={zone ? `/area/${zone.areaId}` : "/"} className="-ml-1 inline-flex min-h-11 items-center gap-1 text-[15px] font-medium text-muted hover:text-ink">
          <ChevronIcon dir="left" size={16} />
          {zone ? t("drv.zone.allLanesIn", { area: t(`area.${zone.areaId}`) }) : t("drv.area.allAreas")}
        </Link>

        {!valid || (error && !data && /not found|invalid/i.test(error)) ? (
          <NotFound />
        ) : loading && !data ? (
          <div className="mt-4 border-t border-line">
            <SkeletonRows rows={3} />
          </div>
        ) : error && !data ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : zone ? (
          <>
            <div className="relative mt-3 h-60 overflow-hidden rounded-2xl border border-line sm:h-80">
              <LazyZoneMap zones={[zone]} selectedId={zone.id} center={zone.entry} />
              <div className="absolute right-3 top-3 z-10">
                <ShareButton title={localName(zone, lang)} />
              </div>
            </div>
            <VehicleToggle className="mt-4 w-full sm:w-auto" />
            <div className="mt-6">
              <LaneDetail
                zone={zone}
                vehicle={vehicle}
                walk={laneWalkMin(zone, null)}
                walkText={t("drv.detail.walkFromCentre", { n: laneWalkMin(zone, null), area: t(`area.${zone.areaId}`) })}
                mitra={data?.mitra}
                onChanged={refresh}
                showPageLink={false}
              />
            </div>
            <section className="mt-12">
              <h2 className="gp-kicker text-muted">{t("drv.zone.recent")}</h2>
              {data?.recent.length ? (
                <ul className="mt-3 divide-y divide-line border-y border-line">
                  {data.recent.slice(0, 10).map((r, i) => (
                    <RecentItem key={`${r.createdAt}-${i}`} r={r} />
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[15px] text-muted">{t("drv.zone.noRecent")}</p>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

function RecentItem({ r }: { r: Recent }) {
  const { t } = useI18n();
  const ago = useTimeAgo(r.createdAt);
  return (
    <li className="flex items-center gap-3 py-3 text-[15px]">
      <StatusMark status={r.status} />
      <span className="flex-1 text-muted">{t(`drv.source.${r.source}`)}</span>
      <span className="text-sm tabular-nums text-faint">{ago}</span>
    </li>
  );
}

function NotFound() {
  const { t } = useI18n();
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-semibold text-ink">{t("drv.zone.notFound")}</h1>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center font-medium text-accent">
        {t("drv.area.allAreas")}
      </Link>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}

function ShareButton({ title }: { title: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href.split("?")[0];
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* user cancelled */
    }
  }
  return (
    <Button variant="secondary" onClick={share} className="border-transparent shadow-float">
      <ShareIcon />
      {copied ? t("drv.zone.copied") : t("drv.zone.share")}
    </Button>
  );
}
