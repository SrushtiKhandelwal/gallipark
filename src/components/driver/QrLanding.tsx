"use client";

import Link from "next/link";
import { use, useState } from "react";
import type { ZoneStatus } from "@/lib/availability";
import { useVehicle } from "@/lib/driver/store";
import { useI18n, localName } from "@/lib/i18n/LanguageProvider";
import type { ZoneDetailResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { Button } from "@/components/ui/Button";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { StatusMark } from "@/components/ui/StatusMark";
import { PSign } from "@/components/brand/PSign";
import { CheckIcon, ChevronIcon, ErrorState, OfflineNote, ParkedBanner, VehicleToggle } from "./bits";
import { ParkButton, ReportButtons } from "./LaneActions";

/** What a QR sign at the lane entrance opens: one tap to say Free / Filling / Full. */
export function QrLanding({ params }: { params: Promise<{ zoneId: string }> }) {
  const { zoneId: raw } = use(params);
  const zoneId = Number(raw);
  const valid = Number.isInteger(zoneId) && zoneId > 0;
  const { t, lang } = useI18n();
  const [vehicle] = useVehicle();
  const { data, error, loading, refresh } = useLive<ZoneDetailResponse>(valid ? `/api/zones/${zoneId}?vehicle=${vehicle}` : null);
  const [reported, setReported] = useState<ZoneStatus | null>(null);
  const zone = data?.zone ?? null;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <ParkedBanner />
      <OfflineNote />
      <main className="mx-auto w-full max-w-md flex-1 px-5 pb-16 pt-6">
        {!valid || (error && !data && /not found|invalid/i.test(error)) ? (
          <div className="py-16 text-center">
            <h1 className="text-2xl font-semibold text-ink">{t("drv.zone.notFound")}</h1>
            <Link href="/" className="mt-6 inline-flex min-h-11 items-center font-medium text-accent">
              {t("drv.area.allAreas")}
            </Link>
          </div>
        ) : loading && !data ? (
          <div className="space-y-3 py-4" aria-busy="true" aria-label={t("loading")}>
            <div className="h-8 w-3/4 rounded-md bg-wash" />
            <div className="h-5 w-1/2 rounded-md bg-wash" />
            <div className="mt-8 h-24 rounded-2xl bg-wash" />
            <div className="h-24 rounded-2xl bg-wash" />
            <div className="h-24 rounded-2xl bg-wash" />
          </div>
        ) : error && !data ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : zone ? (
          <>
            <div className="flex items-start gap-4">
              <PSign size={44} className="mt-1 shrink-0" />
              <div className="min-w-0">
                <p className="text-[15px] text-muted">{t(`area.${zone.areaId}`)}{zone.landmark ? ` · ${zone.landmark}` : ""}</p>
                <h1 className="mt-0.5 text-3xl font-semibold leading-tight tracking-tight text-ink">{localName(zone, lang)}</h1>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-line py-3">
              <StatusMark status={zone.availability.status} size="lg" />
              <span className="text-xl font-medium tabular-nums text-ink">
                {t("spots.ofCapacity", { free: zone.availability.freeSpots, cap: zone.availability.capacity })}
              </span>
            </div>

            {reported ? (
              <section className="mt-10" aria-live="polite">
                <CheckIcon size={64} className="-ml-2 text-free" />
                <h2 className="mt-3 text-4xl font-semibold tracking-tight text-ink">{t("drv.qr.thanks")}</h2>
                <p className="mt-2 text-xl text-muted">{t("drv.qr.thanksBody")}</p>
                <p className="mt-6 text-[15px] text-muted">{t("drv.qr.youSaid")}</p>
                <StatusMark status={reported} size="lg" />
                <div className="mt-8 flex flex-col gap-3">
                  <Button variant="secondary" size="lg" onClick={() => setReported(null)}>
                    {t("drv.qr.again")}
                  </Button>
                  <Link href={`/area/${zone.areaId}`} className="inline-flex min-h-11 items-center justify-center gap-1 text-[15px] font-medium text-accent">
                    {t("drv.zone.allLanesIn", { area: t(`area.${zone.areaId}`) })}
                    <ChevronIcon size={16} />
                  </Link>
                </div>
              </section>
            ) : (
              <section className="mt-10">
                <h2 className="mb-5 text-[28px] font-semibold leading-tight tracking-tight text-ink">{t("drv.qr.ask")}</h2>
                <ReportButtons
                  zoneId={zone.id}
                  source="qr"
                  size="huge"
                  onDone={(s) => {
                    setReported(s);
                    refresh();
                  }}
                />
              </section>
            )}

            <section className="mt-10 border-t border-line pt-6">
              <h2 className="text-lg font-semibold text-ink">{t("drv.qr.parking")}</h2>
              <VehicleToggle className="mt-3 w-full" large />
              <div className="mt-3">
                <ParkButton zone={zone} onChange={refresh} size="xl" />
              </div>
              <Link href={`/zone/${zone.id}`} className="mt-4 inline-flex min-h-11 items-center gap-1 text-[15px] font-medium text-accent">
                {t("drv.qr.details")}
                <ChevronIcon size={16} />
              </Link>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
