"use client";

import { OccupancyBar, StatusMark } from "@/components/ui/StatusMark";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import type { ZoneStat } from "@/lib/server/nmc";
import type { ZoneDTO } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { fmtPct, minutesSince } from "./format";

export function useAgo() {
  const { t } = useI18n();
  const now = useNow(30000);
  return (iso: string | null) => {
    const min = minutesSince(iso, now);
    if (min == null) return "–";
    if (min < 1) return t("time.justNow");
    if (min < 60) return t("time.minAgo", { n: min });
    if (min < 48 * 60) return t("time.hrAgo", { n: Math.round(min / 60) });
    return t("nmc.time.daysAgo", { n: Math.round(min / 1440) });
  };
}

/** All lanes with live status. Clicking a row selects the lane on the map. */
export function ZoneTable({ zones, stats, selectedId, onSelect }: { zones: ZoneDTO[]; stats: Map<number, ZoneStat>; selectedId: number | null; onSelect: (id: number) => void }) {
  const { t, lang } = useI18n();
  const ago = useAgo();

  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[900px] border-collapse text-[15px]">
        <thead>
          <tr className="border-b-2 border-ink text-left text-[13px] font-medium text-muted">
            <th className="py-2.5 pl-4 pr-3 font-medium sm:pl-0">{t("nmc.table.lane")}</th>
            <th className="px-3 py-2.5 font-medium">{t("nmc.table.area")}</th>
            <th className="px-3 py-2.5 font-medium">{t("nmc.table.status")}</th>
            <th className="px-3 py-2.5 text-right font-medium">{t("nmc.table.occ")}</th>
            <th className="px-3 py-2.5 text-right font-medium">{t("nmc.table.free")}</th>
            <th className="px-3 py-2.5 font-medium">{t("nmc.table.last")}</th>
            <th className="px-3 py-2.5 text-right font-medium">{t("nmc.table.today")}</th>
            <th className="py-2.5 pl-3 pr-4 font-medium sm:pr-0">{t("nmc.table.nmc")}</th>
          </tr>
        </thead>
        <tbody>
          {zones.map((z) => {
            const s = stats.get(z.id);
            const selected = z.id === selectedId;
            return (
              <tr
                key={z.id}
                onClick={() => onSelect(z.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(z.id))}
                tabIndex={0}
                aria-selected={selected}
                className={`cursor-pointer border-b border-line transition-colors ${selected ? "bg-accent-soft" : "hover:bg-wash"}`}
              >
                <td className="py-3.5 pl-4 pr-3 sm:pl-0">
                  <div className={`font-semibold ${selected ? "text-accent-deep" : "text-ink"}`}>{localName(z, lang)}</div>
                  {z.landmark && <div className="mt-0.5 text-[13px] text-faint">{z.joinsMainRoad ?? z.landmark}</div>}
                  {z.camera && (
                    <div className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent">
                      <span className={`h-1.5 w-1.5 rounded-full ${z.camera.online ? "bg-free-paint" : "bg-faint"}`} aria-hidden />
                      {t(`nmc.cam.kind.${z.camera.kind}`)}
                    </div>
                  )}
                </td>
                <td className="px-3 py-3 text-muted">{t(`area.${z.areaId}`)}</td>
                <td className="px-3 py-3"><StatusMark status={z.availability.status} size="sm" /></td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">{fmtPct(z.availability.occupancy)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">
                  {z.availability.freeSpots}
                  <span className="text-faint"> / {z.availability.capacity}</span>
                  {/* bar = free share, in the status colour */}
                  <OccupancyBar occupancy={z.availability.occupancy} status={z.availability.status} className="ml-auto mt-1.5 w-16" />
                </td>
                <td className="px-3 py-3 text-muted">{ago(s?.lastReportAt ?? z.availability.lastReportAt)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">{s?.reportsToday ?? 0}</td>
                <td className={`py-3 pl-3 pr-4 sm:pr-0 ${z.verifiedByNmc ? "text-ink" : "text-muted"}`}>
                  {z.verifiedByNmc ? t("badge.nmcVerified") : t("badge.proposed")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
