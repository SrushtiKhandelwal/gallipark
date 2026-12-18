"use client";

import type { Availability, ZoneStatus } from "@/lib/availability";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { useNow } from "@/lib/useNow";
import { STATUS_COLOR, STATUS_TEXT_CLASS } from "./statusColors";

export { STATUS_COLOR, STATUS_TEXT_CLASS };

/** Status as a coloured dot + word (no pill badge). */
export function StatusMark({ status, size = "md", className = "" }: { status: ZoneStatus; size?: "sm" | "md" | "lg"; className?: string }) {
  const { t } = useI18n();
  const dot = size === "lg" ? "h-3 w-3" : size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5";
  const text = size === "lg" ? "text-xl" : size === "sm" ? "text-[13px]" : "text-[15px]";
  return (
    <span className={`inline-flex items-center gap-2 font-semibold ${STATUS_TEXT_CLASS[status]} ${text} ${className}`}>
      <span className={`${dot} shrink-0 rounded-full`} style={{ background: STATUS_COLOR[status] }} aria-hidden />
      {t(`status.${status}`)}
    </span>
  );
}

/**
 * Thin road-paint bar for a lane or area. Like a fuel gauge, the painted part is the share
 * still FREE (1 - occupancy), in the status colour, on a quiet track. Pass occupancy 0..1.
 */
export function OccupancyBar({ occupancy, status, className = "" }: { occupancy: number; status: ZoneStatus; className?: string }) {
  const pct = Math.round((1 - Math.min(1, Math.max(0, occupancy))) * 100);
  return (
    <span className={`relative block h-1 overflow-hidden rounded-full bg-wash ${className}`} aria-hidden>
      <span
        className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${Math.max(pct, 3)}%`, background: STATUS_COLOR[status] }}
      />
    </span>
  );
}

/** "Live · 4 min ago" / "Predicted" line under a status. Live gets the calm pulse dot. */
export function ConfidenceLine({ availability, className = "" }: { availability: Availability; className?: string }) {
  const { t } = useI18n();
  const ago = useTimeAgo(availability.lastReportAt);
  const live = availability.confidence === "high";
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] text-muted ${className}`}>
      {live ? (
        <span className="gp-live-dot text-free-paint" aria-hidden />
      ) : (
        <span
          className={`h-2 w-2 shrink-0 rounded-full border-[1.5px] ${availability.confidence === "medium" ? "border-muted" : "border-dashed border-faint"}`}
          aria-hidden
        />
      )}
      <span>
        {t(`confidence.${availability.confidence}`)}
        {availability.lastReportAt && availability.confidence !== "low" ? ` · ${ago}` : ""}
      </span>
    </span>
  );
}

export function useTimeAgo(iso: string | null) {
  const { t } = useI18n();
  const now = useNow();
  if (!iso || !now) return "";
  const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (min < 1) return t("time.justNow");
  if (min < 60) return t("time.minAgo", { n: min });
  return t("time.hrAgo", { n: Math.round(min / 60) });
}
