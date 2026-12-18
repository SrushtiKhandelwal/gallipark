import type { Metadata } from "next";
import { OfflineView } from "@/components/platform/OfflineView";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false },
};

/** /offline: static fallback the service worker shows when there's no network (EN / HI / MR). */
export default function OfflinePage() {
  return <OfflineView />;
}
