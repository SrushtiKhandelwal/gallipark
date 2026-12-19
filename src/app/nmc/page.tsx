import type { Metadata } from "next";
import { NmcDashboard } from "@/components/nmc/NmcDashboard";

export const metadata: Metadata = {
  title: "City dashboard for NMC & Traffic Police",
  description: "Live camera-node network (counts only, no video) plus side-lane utilisation, main-street spillover and search time for the GalliPark pilot in Sitabuldi, Dharampeth and Sadar.",
};

/** /nmc — city dashboard. Thin server shell; the dashboard polls its JSON APIs on the client. */
export default function NmcPage() {
  return <NmcDashboard />;
}
