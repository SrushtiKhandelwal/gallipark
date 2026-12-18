import type { Metadata } from "next";
import { BotDemo } from "@/components/reach/BotDemo";

export const metadata: Metadata = {
  title: "SMS / chat bot demo",
  description: "Text PARK SITABULDI and get the top 3 free side lanes, in English, Hindi or Marathi.",
};

export default function BotPage() {
  return <BotDemo />;
}
