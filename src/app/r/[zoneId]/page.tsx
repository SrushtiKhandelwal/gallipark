import type { Metadata } from "next";
import { Suspense } from "react";
import { QrLanding } from "@/components/driver/QrLanding";
import { DriverPageFallback } from "@/components/driver/Fallback";

export const metadata: Metadata = { title: "Update this lane" };

export default function QrPage({ params }: { params: Promise<{ zoneId: string }> }) {
  return (
    <Suspense fallback={<DriverPageFallback />}>
      <QrLanding params={params} />
    </Suspense>
  );
}
