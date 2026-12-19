import type { Metadata } from "next";
import { AboutContent } from "@/components/reach/AboutContent";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "GalliPark turns cameras already on Nagpur's shop gates and street poles into live parking counters. Cars are counted on the device and only a number is sent, never video.",
};

export default function AboutPage() {
  return <AboutContent />;
}
