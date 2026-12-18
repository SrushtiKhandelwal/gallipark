import type { Metadata } from "next";
import { NmcDashboard } from "@/components/nmc/NmcDashboard";

export const metadata: Metadata = {
  title: "City dashboard for NMC & Traffic Police",
  description: "Side-lane utilisation, main-street spillover, search time and report freshness for the GalliPark pilot in Sitabuldi, Dharampeth and Sadar.",
};

/** /nmc — city dashboard. Thin server shell; the dashboard polls its JSON APIs on the client. */
export default function NmcPage() {
  return <NmcDashboard />;
}
