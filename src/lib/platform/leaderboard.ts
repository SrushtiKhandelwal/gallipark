// Lane Mitra leaderboard (PRD S6): API response shape, shared by the route and the page.

export type LeaderboardRow = {
  rank: number;
  mitraId: number;
  name: string;
  shopName: string | null;
  trust: number;
  since: string;
  zone: { id: number; nameEn: string; nameHi: string; nameMr: string; areaId: string };
  /** Mitra updates on this lane in the window */
  reports: number;
  /** Distinct days (IST) with at least one update */
  activeDays: number;
  lastReportAt: string | null;
  simulatedReports: number;
};

export type LeaderboardResponse = {
  days: number;
  at: string;
  totalReports: number;
  includesSimulated: boolean;
  mitras: LeaderboardRow[];
};
