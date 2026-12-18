import type { Metadata } from "next";
import { Leaderboard } from "@/components/platform/Leaderboard";

export const metadata: Metadata = {
  title: "Lane Mitra leaderboard",
  description: "The shopkeepers and residents keeping Nagpur's side-lane parking status up to date, ranked by updates this week.",
};

/** /leaderboard: public Lane Mitra leaderboard (PRD S6). The list polls /api/leaderboard on the client. */
export default function LeaderboardPage() {
  return <Leaderboard />;
}
