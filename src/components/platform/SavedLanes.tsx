"use client";

// Saved lanes (PRD D9):
//   <SaveLaneButton zoneId={7} names={zone} />  star toggle, stores in localStorage gp.saved
//   <SavedLanes vehicle="4w" />                 compact list of starred lanes with live status
//                                               (renders nothing when no lanes are saved)

import Link from "next/link";
import { StatusMark } from "@/components/ui/StatusMark";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import type { AreaForecastResponse } from "@/lib/platform/forecast";
import { useSavedLanes, type SavedLaneNames } from "@/lib/platform/storage";
import type { Vehicle } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import { StarIcon } from "./icons";

export function SaveLaneButton({
  zoneId,
  names,
  showLabel = false,
  className = "",
}: {
  zoneId: number;
  /** Lane names (pass the zone object) so the offline page and saved list can show them. */
  names?: SavedLaneNames;
  showLabel?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const { isSaved, toggle } = useSavedLanes();
  const saved = isSaved(zoneId);
  const pickNames = names ? { nameEn: names.nameEn, nameHi: names.nameHi, nameMr: names.nameMr, areaId: names.areaId } : undefined;
  return (
    <button
      type="button"
      onClick={(e) => {
        // Lanes are often inside a clickable row; don't open it.
        e.preventDefault();
        e.stopPropagation();
        toggle(zoneId, pickNames);
      }}
      aria-pressed={saved}
      aria-label={saved ? t("plt.save.remove") : t("plt.save.add")}
      title={saved ? t("plt.save.remove") : t("plt.save.add")}
      className={`inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium transition-colors hover:bg-wash ${
        saved ? "text-filling" : "text-muted hover:text-ink"
      } ${className}`}
    >
      <StarIcon filled={saved} />
      {showLabel && <span>{saved ? t("plt.save.saved") : t("plt.save.add")}</span>}
    </button>
  );
}

export function SavedLanes({ vehicle = "4w", className = "" }: { vehicle?: Vehicle; className?: string }) {
  const { t, lang } = useI18n();
  const { lanes } = useSavedLanes();
  const ids = lanes.map((l) => l.id).join(",");
  const { data } = useLive<AreaForecastResponse>(ids ? `/api/zones/forecast?ids=${ids}&in=0&vehicle=${vehicle}` : null, 30000);
  if (!lanes.length) return null;
  const live = new Map((data?.zones ?? []).map((z) => [z.zoneId, z]));

  return (
    <section className={className} aria-labelledby="gp-saved-title">
      <h2 id="gp-saved-title" className="text-sm font-semibold text-ink">
        {t("plt.saved.title")}
      </h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {lanes.map((l) => {
          const z = live.get(l.id);
          const name = z ? localName(z, lang) : l.nameEn ? localName({ nameEn: l.nameEn, nameHi: l.nameHi ?? l.nameEn, nameMr: l.nameMr ?? l.nameEn }, lang) : t("plt.saved.lane", { id: l.id });
          return (
            <li key={l.id} className="flex items-center gap-2">
              <Link href={`/zone/${l.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-3 py-3 hover:text-accent">
                <span className="truncate font-medium">{name}</span>
                {z ? (
                  <span className="flex shrink-0 items-center gap-2">
                    <StatusMark status={z.status} size="sm" />
                    <span className="text-xs tabular-nums text-muted">{t("spots.free", { n: z.freeSpots })}</span>
                  </span>
                ) : null}
              </Link>
              <SaveLaneButton zoneId={l.id} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export { useSavedLanes } from "@/lib/platform/storage";
