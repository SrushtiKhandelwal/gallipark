import type { Metadata } from "next";
import { Suspense } from "react";
import { ZoneView } from "@/components/driver/ZoneView";
import { DriverPageFallback } from "@/components/driver/Fallback";

export const metadata: Metadata = { title: "Lane" };

export default function ZonePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<DriverPageFallback />}>
      <ZoneView params={params} />
    </Suspense>
  );
}
