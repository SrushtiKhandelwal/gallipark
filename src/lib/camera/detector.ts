"use client";

import type { ObjectDetector } from "@mediapipe/tasks-vision";
import { CATEGORY_ALLOWLIST, CATEGORY_KIND, dedupe, inStrip, type Detection, type Strip } from "./counting";

/**
 * On-device vehicle detector (MediaPipe Tasks Vision, EfficientDet-Lite0, COCO labels).
 * The model and the WASM runtime are downloaded once; every frame is analysed inside the
 * browser and never leaves the device.
 */

const VERSION = "1.5.0";
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite";

type Mode = "VIDEO" | "IMAGE";

export type VehicleDetector = {
  /** Analyse one frame. Returns detections normalised to 0..1, already de-duplicated and marked counted/not. */
  detect: (source: HTMLVideoElement | HTMLImageElement, strip: Strip) => Promise<Detection[]>;
  close: () => void;
};

let shared: Promise<VehicleDetector> | null = null;

/** Load once per page; later calls reuse the same detector. */
export function loadDetector(): Promise<VehicleDetector> {
  if (!shared) {
    shared = create().catch((e) => {
      shared = null;
      throw e;
    });
  }
  return shared;
}

async function create(): Promise<VehicleDetector> {
  const { FilesetResolver, ObjectDetector } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO" as Mode,
    scoreThreshold: 0.3,
    maxResults: 30,
    categoryAllowlist: CATEGORY_ALLOWLIST,
  });

  let det: ObjectDetector;
  try {
    det = await ObjectDetector.createFromOptions(fileset, options("GPU"));
  } catch {
    det = await ObjectDetector.createFromOptions(fileset, options("CPU"));
  }

  let mode: Mode = "VIDEO";
  let lastTs = 0;

  return {
    async detect(source, strip) {
      const isVideo = source instanceof HTMLVideoElement;
      const width = isVideo ? source.videoWidth : source.naturalWidth;
      const height = isVideo ? source.videoHeight : source.naturalHeight;
      if (!width || !height) return [];

      const want: Mode = isVideo ? "VIDEO" : "IMAGE";
      if (want !== mode) {
        await det.setOptions({ runningMode: want });
        mode = want;
      }

      let result;
      if (isVideo) {
        // VIDEO mode needs strictly increasing timestamps.
        const ts = Math.max(performance.now(), lastTs + 1);
        lastTs = ts;
        result = det.detectForVideo(source, ts);
      } else {
        result = det.detect(source);
      }

      const list: Detection[] = [];
      for (const d of result.detections) {
        const cat = d.categories[0];
        const box = d.boundingBox;
        if (!cat || !box) continue;
        const kind = CATEGORY_KIND[cat.categoryName];
        if (!kind) continue;
        const x = Math.max(0, box.originX / width);
        const y = Math.max(0, box.originY / height);
        const w = Math.min(1 - x, box.width / width);
        const h = Math.min(1 - y, box.height / height);
        list.push({ kind, x, y, w, h, score: cat.score, counted: false });
      }
      return dedupe(list).map((d) => ({ ...d, counted: d.kind !== "person" && inStrip(d, strip) }));
    },
    close() {
      det.close();
      shared = null;
    },
  };
}
