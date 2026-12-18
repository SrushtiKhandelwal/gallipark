import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SignBoard } from "@/components/reach/SignBoard";

const AREAS = ["sitabuldi", "dharampeth", "sadar"] as const;
type Area = (typeof AREAS)[number];

export function generateStaticParams() {
  return AREAS.map((area) => ({ area }));
}

export const metadata: Metadata = {
  title: "Chowk signboard",
  description: "Full-screen live side-lane parking sign for a TV or LED panel at a junction.",
};

type Params = Promise<{ area: string }>;

export default function SignPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-white" />}>
      <Sign params={params} />
    </Suspense>
  );
}

async function Sign({ params }: { params: Params }) {
  const { area } = await params;
  if (!(AREAS as readonly string[]).includes(area)) notFound();
  return <SignBoard area={area as Area} />;
}
