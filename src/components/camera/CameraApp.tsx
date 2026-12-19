"use client";

import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { loadCamera, saveCamera, type SavedCamera } from "@/lib/camera/counting";
import { loadDetector } from "@/lib/camera/detector";
import { SetupScreen } from "./SetupScreen";
import { LiveScreen } from "./LiveScreen";

/** /camera: set up a camera node once, then it counts the lane and sends only numbers. */
export function CameraApp() {
  const [ready, setReady] = useState(false);
  const [camera, setCamera] = useState<SavedCamera | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time resume from browser storage
    setCamera(loadCamera());
    setReady(true);
    // Start fetching the on-device model (about 20 MB, cached after the first time) while the user sets up.
    loadDetector().catch(() => {});
  }, []);

  function onRegistered(c: SavedCamera) {
    saveCamera(c);
    setCamera(c);
    window.scrollTo({ top: 0 });
  }

  function onReset() {
    saveCamera(null);
    setCamera(null);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        {!ready ? (
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-busy />
        ) : camera ? (
          <LiveScreen camera={camera} onReset={onReset} />
        ) : (
          <SetupScreen onRegistered={onRegistered} />
        )}
      </main>
    </div>
  );
}
