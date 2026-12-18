"use client";

// Arrival forecast UI (PRD D8):
//   <ForecastStrip zoneId={7} vehicle="4w" />  a row of 20-minute slots for the next 3 hours
//   <ArriveInPicker />                         "Arriving: Now / 20 min / 40 min / 1 h"
// The picker writes localStorage gp.arriveIn (see useArrivalOffset); the strip highlights
// that slot, and area lists can sort with useAreaForecast(area, vehicle, offset).

import type { ZoneStatus } from "@/lib/availability";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { ARRIVAL_OPTIONS, type ArrivalOffset } from "@/lib/platform/forecast";
import { useArrivalOffset } from "@/lib/platform/storage";
import { useZoneForecast } from "@/lib/platform/useForecast";
import type { Vehicle } from "@/lib/types";
import { clockIst, offsetLabel } from "./time";

const BAR: Record<ZoneStatus, string> = { free: "bg-free-paint", filling: "bg-filling-paint", full: "bg-full-paint" };
const TEXT: Record<ZoneStatus, string> = { free: "text-free", filling: "text-filling", full: "text-full" };

export function ForecastStrip({ zoneId, vehicle, className = "" }: { zoneId: number; vehicle: Vehicle; className?: string }) {
  const { t, lang } = useI18n();
  const { data, error, loading } = useZoneForecast(zoneId, vehicle);
  const [arriveIn] = useArrivalOffset();
  const points = data?.zoneId === zoneId && data.vehicle === vehicle ? data.points : null;
  const arrival = points?.find((p) => p.inMin === arriveIn);

  return (
    <section className={className} aria-labelledby={`fc-${zoneId}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`fc-${zoneId}`} className="text-sm font-semibold text-ink">
          {t("plt.fc.title")}
        </h3>
        {arrival && arriveIn > 0 && (
          <span className={`text-sm font-medium ${TEXT[arrival.status]}`}>{t("plt.fc.atArrival", { n: arrival.freeSpots })}</span>
        )}
      </div>

      {!points && !loading && error ? (
        <p className="mt-3 text-sm text-muted">{t("plt.fc.unavailable")}</p>
      ) : (
        <div className="-mx-1 mt-3 overflow-x-auto pb-1 [scrollbar-width:none]">
          <ol className="flex min-w-max items-end gap-1.5 px-1" aria-busy={!points}>
            {(points ?? Array.from({ length: 10 }, () => null)).map((p, i) => {
              if (!p) {
                return (
                  <li key={i} className="flex w-12 flex-col items-center gap-1.5">
                    <span className="h-16 w-7 animate-pulse rounded-md bg-wash" />
                    <span className="h-3 w-6 animate-pulse rounded bg-wash" />
                    <span className="h-3 w-8 animate-pulse rounded bg-wash" />
                  </li>
                );
              }
              const isArrival = p.inMin === arriveIn;
              const when = offsetLabel(t, p.inMin);
              // Bar height = how full the lane is expected to be (min 10% so "free" still shows).
              const h = Math.max(10, Math.round(p.occupancy * 100));
              return (
                <li
                  key={p.inMin}
                  className="flex w-12 flex-col items-center gap-1.5"
                  title={clockIst(p.at, lang)}
                  aria-label={t("plt.fc.slotLabel", { when, status: t(`status.${p.status}`), n: p.freeSpots })}
                >
                  <span className={`relative flex h-16 w-7 items-end overflow-hidden rounded-md bg-wash ${isArrival ? "ring-2 ring-accent ring-offset-2" : ""}`}>
                    <span className={`w-full rounded-md ${BAR[p.status]} ${p.inMin === 0 ? "" : "opacity-80"}`} style={{ height: `${h}%` }} />
                  </span>
                  <span className={`text-sm font-semibold tabular-nums leading-none ${TEXT[p.status]}`}>{p.freeSpots}</span>
                  <span className={`whitespace-nowrap text-[11px] leading-none ${isArrival ? "font-semibold text-accent" : "text-muted"}`}>{when}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      <p className="mt-2 text-xs text-faint">{t("plt.fc.note")}</p>
    </section>
  );
}

/** "Arriving: Now / 20 min / 40 min / 1 h" segmented control. Saves to localStorage gp.arriveIn. */
export function ArriveInPicker({ className = "", showHint = false }: { className?: string; showHint?: boolean }) {
  const { t } = useI18n();
  const [value, setValue] = useArrivalOffset();
  return (
    <div className={className}>
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted" id="gp-arrive-label">
          {t("plt.arrive.label")}
        </span>
        <div role="radiogroup" aria-labelledby="gp-arrive-label" className="inline-flex gap-1 rounded-xl border border-line-strong bg-surface p-1 text-sm">
          {ARRIVAL_OPTIONS.map((m: ArrivalOffset) => {
            const active = value === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setValue(m)}
                className={`h-9 whitespace-nowrap rounded-[9px] px-3 font-semibold transition-colors ${active ? "bg-accent text-white" : "text-muted hover:bg-wash hover:text-ink"}`}
              >
                {t(`plt.arrive.${m}`)}
              </button>
            );
          })}
        </div>
      </div>
      {showHint && value > 0 && <p className="mt-2 text-xs text-muted">{t("plt.arrive.hint")}</p>}
    </div>
  );
}

export { useArrivalOffset } from "@/lib/platform/storage";
export { useAreaForecast } from "@/lib/platform/useForecast";
