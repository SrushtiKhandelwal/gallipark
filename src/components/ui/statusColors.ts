import type { ZoneStatus } from "@/lib/availability";

/**
 * Status "paint" colours for marks: dots, bars, map lines, chart series (>= 3:1 on white).
 * Same values as the --color-*-paint tokens in globals.css. Plain module, safe in server components.
 */
export const STATUS_COLOR: Record<ZoneStatus | "unknown", string> = {
  free: "#16a34a",
  filling: "#d97706",
  full: "#dc2626",
  unknown: "#a8a29e",
};

/** Text colour classes (AA on white). */
export const STATUS_TEXT_CLASS: Record<ZoneStatus, string> = { free: "text-free", filling: "text-filling", full: "text-full" };
