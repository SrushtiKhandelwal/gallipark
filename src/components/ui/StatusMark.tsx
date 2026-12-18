"use client";

import type { Availability, ZoneStatus } from "@/lib/availability";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { useNow } from "@/lib/useNow";

export const STATUS_COLOR: Record<ZoneStatus | "unknown", string> = {
  free: "#15803d",
  filling: "#b45309",
  full: "#b91c1c",
  unknown: "#a1a1aa",
};

const TEXT_CLASS: Record<ZoneStatus, string> = { free: "text-free", filling: "text-filling", full: "text-full" };

/** Status as a coloured dot + word (no pill badge). */
export function StatusMark({ status, size = "md" }: { status: ZoneStatus; size?: "sm" | "md" | "lg" }) {
  const { t } = useI18n();
  const dot = size === "lg" ? "h-3.5 w-3.5" : size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5";
  const text = size === "lg" ? "text-xl" : size === "sm" ? "text-xs" : "text-sm";
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${TEXT_CLASS[status]} ${text}`}>
      <span className={`${dot} rounded-full`} style={{ background: STATUS_COLOR[status] }} aria-hidden />
      {t(`status.${status}`)}
    </span>
  );
}

/** "Live · 4 min ago" / "Predicted" line under a status. */
export function ConfidenceLine({ availability, className = "" }: { availability: Availability; className?: string }) {
  const { t } = useI18n();
  const ago = useTimeAgo(availability.lastReportAt);
  return (
    <span className={`text-xs text-muted ${className}`}>
      {t(`confidence.${availability.confidence}`)}
      {availability.lastReportAt && availability.confidence !== "low" ? ` · ${ago}` : ""}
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
