import type { Metadata } from "next";
import { Suspense } from "react";
import { MitraApp } from "@/components/reach/MitraApp";

export const metadata: Metadata = {
  title: "Lane Mitra",
  description: "For shopkeepers and residents: tell drivers how many spots are free in your lane, in five seconds.",
};

export default function MitraPage() {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-white" />}>
      <MitraApp />
    </Suspense>
  );
}
