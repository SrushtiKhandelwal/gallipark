"use client";

import { setWorkerUrl } from "maplibre-gl";

// Point MapLibre at the worker copied into /public by scripts/copy-maplibre-worker.mjs.
if (typeof window !== "undefined") {
  setWorkerUrl(`${window.location.origin}/maplibre-gl-worker.mjs`);
}
