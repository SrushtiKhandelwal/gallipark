import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaView } from "@/components/driver/AreaView";
import { DriverPageFallback } from "@/components/driver/Fallback";
import { AREA_IDS } from "@/lib/driver/areas";

export const metadata: Metadata = { title: "Side-lane parking" };

export function generateStaticParams() {
  return AREA_IDS.map((slug) => ({ slug }));
}

export default function AreaPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<DriverPageFallback />}>
      <AreaView params={params} />
    </Suspense>
  );
}
