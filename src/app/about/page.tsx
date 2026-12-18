import type { Metadata } from "next";
import { AboutContent } from "@/components/reach/AboutContent";

export const metadata: Metadata = {
  title: "About",
  description: "Why Nagpur's side-lane parking is invisible, how GalliPark makes it visible, and how it grows from 30 lanes to the whole city.",
};

export default function AboutPage() {
  return <AboutContent />;
}
