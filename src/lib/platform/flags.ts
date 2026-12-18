// Resident flags (PRD S5): shared constants and API shapes. Safe on client and server.

export const FLAG_KINDS = ["blocking_gate", "no_parking_here", "unsafe", "wrong_info", "other"] as const;
export type FlagKind = (typeof FLAG_KINDS)[number];

export const FLAG_STATUSES = ["open", "reviewed", "dismissed"] as const;
export type FlagStatus = (typeof FLAG_STATUSES)[number];

export const FLAG_NOTE_MAX = 280;

export type FlagDTO = {
  id: number;
  zoneId: number;
  zone: { nameEn: string; nameHi: string; nameMr: string; areaId: string };
  kind: FlagKind;
  note: string | null;
  status: FlagStatus;
  createdAt: string;
  reviewedAt: string | null;
  /** Open flags on the same lane (including this one if open) */
  laneOpenFlags: number;
};

export type FlagsResponse = { flags: FlagDTO[]; counts: Record<FlagStatus, number> };
