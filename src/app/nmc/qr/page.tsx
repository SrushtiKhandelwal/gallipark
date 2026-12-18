import type { Metadata } from "next";
import { QrSigns } from "@/components/nmc/QrSigns";

export const metadata: Metadata = {
  title: "Printable QR lane signs",
  description: "One A4 sign per GalliPark lane: scan to see free spaces or report in one tap.",
};

/** /nmc/qr — printable A4 QR signs, one per lane. */
export default function QrPage() {
  return <QrSigns />;
}
