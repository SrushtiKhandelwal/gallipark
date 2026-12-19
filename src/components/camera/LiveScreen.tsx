"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { OccupancyBar, StatusMark, STATUS_TEXT_CLASS } from "@/components/ui/StatusMark";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import type { CameraReadingResponse } from "@/lib/types";
import { loadDetector, type VehicleDetector } from "@/lib/camera/detector";
import {
  FULL_STRIP,
  MIN_GAP_MS,
  SEND_EVERY_MS,
  countFrame,
  freeSpotsOf,
  loadStrip,
  median,
  occupancyOf,
  saveStrip,
  statusOf,
  type Detection,
  type ReadingBody,
  type SavedCamera,
  type Strip,
} from "@/lib/camera/counting";
import { drawOverlay, OVERLAY, type OverlayLabels } from "./overlay";
import { KindIcon } from "./art";
import { PrivacyPanel, type SentReading } from "./PrivacyPanel";

type Source = { type: "camera" } | { type: "video"; url: string } | { type: "photo"; url: string } | null;
type ModelState = "loading" | "ready" | "error";
type SendState = "idle" | "sending" | "sent" | "tooSoon" | "badKey" | "error";

/** How many recent frames smooth the on-screen readout. */
const SMOOTH = 5;
/** Detection pace: about 3 checks a second is plenty for parked cars and easy on cheap phones. */
const TICK_MS = 330;

export function LiveScreen({ camera, onReset }: { camera: SavedCamera; onReset: () => void }) {
  const { t, lang } = useI18n();

  const [source, setSource] = useState<Source>(null);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [model, setModel] = useState<ModelState>("loading");
  const [strip, setStrip] = useState<Strip>(FULL_STRIP);
  const [editing, setEditing] = useState(false);
  const [live, setLive] = useState({ cars: 0, bikes: 0, people: 0 });
  const [windowFrames, setWindowFrames] = useState(0);
  const [framesTotal, setFramesTotal] = useState(0);
  const [bytesTotal, setBytesTotal] = useState(0);
  const [last, setLast] = useState<SentReading | null>(null);
  const [sendState, setSendState] = useState<SendState>("idle");
  const [now, setNow] = useState(0);
  const [nextAt, setNextAt] = useState(0);
  const [lastSentAt, setLastSentAt] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const detectorRef = useRef<VehicleDetector | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const urlRef = useRef<string | null>(null);
  const detsRef = useRef<Detection[]>([]);
  const stripRef = useRef<Strip>(FULL_STRIP);
  const editingRef = useRef(false);
  const draftRef = useRef<{ x0: number; y0: number; s: Strip } | null>(null);
  const labelsRef = useRef<OverlayLabels>({ car: "Car", bike: "2-wheeler", person: "Hidden", strip: "Parking strip" });
  const windowRef = useRef({ cars: [] as number[], bikes: [] as number[], scores: [] as number[], frames: 0 });
  const recentRef = useRef<{ cars: number; bikes: number }[]>([]);
  const nextAtRef = useRef(0);
  const sendingRef = useRef(false);
  const sendRef = useRef<() => void>(() => {});

  const zoneName = localName({ nameEn: camera.zoneNameEn, nameHi: camera.zoneNameHi, nameMr: camera.zoneNameMr }, lang);

  // ---- overlay drawing -----------------------------------------------------
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = draftRef.current?.s ?? stripRef.current;
    drawOverlay(ctx, W, H, detsRef.current, s, editingRef.current, labelsRef.current);
  }, []);

  useEffect(() => {
    labelsRef.current = { car: t("cam.det.car"), bike: t("cam.det.bike"), person: t("cam.det.person"), strip: t("cam.det.strip") };
    draw();
  }, [t, draw]);

  useEffect(() => {
    const s = loadStrip();
    stripRef.current = s;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time resume from browser storage
    setStrip(s);
  }, []);

  useEffect(() => {
    stripRef.current = strip;
    editingRef.current = editing;
    draw();
  }, [strip, editing, draw]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(stage);
    return () => ro.disconnect();
  }, [draw, dims]);

  // ---- model ---------------------------------------------------------------
  useEffect(() => {
    let alive = true;
    loadDetector()
      .then((d) => {
        if (!alive) return;
        detectorRef.current = d;
        setModel("ready");
      })
      .catch((e) => {
        console.error("Camera node: model failed to load", e);
        if (alive) setModel("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  // ---- sources -------------------------------------------------------------
  const stopSource = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    const v = videoRef.current;
    if (v) {
      v.pause();
      v.srcObject = null;
      v.removeAttribute("src");
    }
  }, []);

  useEffect(() => stopSource, [stopSource]);

  function resetWindow() {
    windowRef.current = { cars: [], bikes: [], scores: [], frames: 0 };
    recentRef.current = [];
    detsRef.current = [];
    setWindowFrames(0);
    setLive({ cars: 0, bikes: 0, people: 0 });
    const at = Date.now() + SEND_EVERY_MS;
    nextAtRef.current = at;
    setNextAt(at);
  }

  async function startCamera() {
    setSourceError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setSourceError(t("cam.err.https"));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      stopSource();
      streamRef.current = stream;
      setDims(null);
      setSource({ type: "camera" });
      resetWindow();
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        v.play().catch(() => {});
      }
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setSourceError(
        name === "NotAllowedError" || name === "SecurityError"
          ? t("cam.err.denied")
          : name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError"
            ? t("cam.err.none")
            : t("cam.err.generic"),
      );
    }
  }

  function pickFile(file: File | undefined, type: "video" | "photo") {
    if (!file) return;
    setSourceError(null);
    stopSource();
    const url = URL.createObjectURL(file);
    urlRef.current = url;
    setDims(null);
    setSource({ type, url });
    resetWindow();
    if (type === "video") {
      const v = videoRef.current;
      if (v) {
        v.src = url;
        v.play().catch(() => {});
      }
    }
  }

  // ---- detection loop --------------------------------------------------------
  useEffect(() => {
    if (!source || model !== "ready") return;
    let stopped = false;
    let first = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      if (stopped) return;
      if (first) {
        // The 30 s window starts when counting really starts (the model may have been loading).
        first = false;
        windowRef.current = { cars: [], bikes: [], scores: [], frames: 0 };
        const at = Date.now() + SEND_EVERY_MS;
        nextAtRef.current = at;
        setNextAt(at);
      }
      const det = detectorRef.current;
      const el = source.type === "photo" ? imgRef.current : videoRef.current;
      const ok =
        el instanceof HTMLVideoElement
          ? el.readyState >= 2 && el.videoWidth > 0
          : el instanceof HTMLImageElement
            ? el.complete && el.naturalWidth > 0
            : false;
      if (det && el && ok) {
        try {
          const dets = await det.detect(el, stripRef.current);
          if (stopped) return;
          detsRef.current = dets;
          draw();
          const c = countFrame(dets);
          const w = windowRef.current;
          w.cars.push(c.cars);
          w.bikes.push(c.twoWheelers);
          w.scores.push(...c.scores);
          w.frames += 1;
          const r = recentRef.current;
          r.push({ cars: c.cars, bikes: c.twoWheelers });
          if (r.length > SMOOTH) r.shift();
          setLive({
            cars: median(r.map((x) => x.cars)),
            bikes: median(r.map((x) => x.bikes)),
            people: dets.filter((d) => d.kind === "person").length,
          });
          setWindowFrames(w.frames);
          setFramesTotal((n) => n + 1);
        } catch (e) {
          console.warn("Camera node: detection failed on a frame", e);
        }
      }
      if (!stopped) timer = setTimeout(tick, TICK_MS);
    };
    timer = setTimeout(tick, 50);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [source, model, draw]);

  // ---- sending -------------------------------------------------------------
  const send = useCallback(async () => {
    if (sendingRef.current) return;
    const w = windowRef.current;
    if (w.frames === 0) return;
    const scores = w.scores;
    const confidence = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0.6;
    const body: ReadingBody = {
      cars: median(w.cars),
      twoWheelers: median(w.bikes),
      spotsInView: camera.spotsInView,
      confidence: Math.round(confidence * 100) / 100,
      frames: w.frames,
    };
    const json = JSON.stringify(body);
    const bytes = new TextEncoder().encode(json).length;
    sendingRef.current = true;
    setSendState("sending");
    try {
      const res = await fetch(`/api/cameras/${camera.id}/readings`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-camera-key": camera.key },
        body: json,
      });
      const at = Date.now();
      if (res.ok) {
        const data = (await res.json()) as CameraReadingResponse;
        windowRef.current = { cars: [], bikes: [], scores: [], frames: 0 };
        setWindowFrames(0);
        setLastSentAt(at);
        setLast({ json: JSON.stringify(body, null, 2), bytes, at, response: data });
        setBytesTotal((b) => b + bytes);
        setSendState("sent");
        nextAtRef.current = at + SEND_EVERY_MS;
      } else if (res.status === 429) {
        setSendState("tooSoon");
        nextAtRef.current = at + MIN_GAP_MS;
      } else if (res.status === 401 || res.status === 403 || res.status === 404) {
        setSendState("badKey");
        nextAtRef.current = Number.MAX_SAFE_INTEGER;
      } else {
        setSendState("error");
        nextAtRef.current = at + 15_000;
      }
    } catch {
      setSendState("error");
      nextAtRef.current = Date.now() + 15_000;
    } finally {
      sendingRef.current = false;
      setNextAt(nextAtRef.current);
    }
  }, [camera.id, camera.key, camera.spotsInView]);

  useEffect(() => {
    sendRef.current = () => void send();
  }, [send]);

  // One clock: drives the countdown and the automatic send.
  useEffect(() => {
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (nextAtRef.current && n >= nextAtRef.current && windowRef.current.frames > 0 && !sendingRef.current) sendRef.current();
    }, 500);
    return () => clearInterval(id);
  }, []);

  // ---- strip editing ---------------------------------------------------------
  function point(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  }
  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!editingRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = point(e);
    draftRef.current = { x0: p.x, y0: p.y, s: { x: p.x, y: p.y, w: 0, h: 0 } };
    draw();
  }
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = draftRef.current;
    if (!d) return;
    const p = point(e);
    d.s = { x: Math.min(d.x0, p.x), y: Math.min(d.y0, p.y), w: Math.abs(p.x - d.x0), h: Math.abs(p.y - d.y0) };
    draw();
  }
  function onPointerUp() {
    const d = draftRef.current;
    draftRef.current = null;
    if (!d) return;
    if (d.s.w > 0.04 && d.s.h > 0.04) {
      setStrip(d.s);
      saveStrip(d.s);
      setEditing(false);
    } else draw();
  }
  function wholeFrame() {
    setStrip(FULL_STRIP);
    saveStrip(FULL_STRIP);
    setEditing(false);
  }

  // ---- derived -------------------------------------------------------------
  const spots = camera.spotsInView;
  const vehicles = live.cars + live.bikes;
  const status = statusOf(live.cars, live.bikes, spots);
  const occ = occupancyOf(live.cars, live.bikes, spots);
  const free = freeSpotsOf(live.cars, live.bikes, spots);
  const counting = !!source && model === "ready";
  const secondsLeft = nextAt && now ? Math.max(0, Math.ceil((nextAt - now) / 1000)) : SEND_EVERY_MS / 1000;
  const waitGap = now && lastSentAt ? Math.max(0, Math.ceil((lastSentAt + MIN_GAP_MS - now) / 1000)) : 0;
  const ar = dims ? dims.w / dims.h : 4 / 3;
  const isFullStrip = strip.x <= 0.001 && strip.y <= 0.001 && strip.w >= 0.999 && strip.h >= 0.999;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 sm:pt-8">
      {/* Node identity */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="gp-kicker flex items-center gap-2 text-accent">
            <KindIcon kind={camera.kind} className="h-4 w-4" />
            {t("cam.live.kicker", { id: camera.id })}
          </p>
          <h1 className="mt-1.5 text-[28px] font-semibold leading-tight tracking-tight sm:text-[34px]">{zoneName}</h1>
          <p className="mt-0.5 text-[15px] text-muted">
            {camera.name || t(`cam.kind.${camera.kind}.defaultName`)} · {t("cam.live.spotsInView", { n: spots })}
          </p>
        </div>
        <Button variant="secondary" size="md" onClick={onReset}>
          {t("cam.live.change")}
        </Button>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {/* ---- left: the frame ---- */}
        <div className="min-w-0">
          <div className="relative overflow-hidden rounded-2xl bg-ink">
            <div
              ref={stageRef}
              className="relative mx-auto"
              style={{ aspectRatio: String(ar), width: `min(100%, calc(64vh * ${ar.toFixed(4)}))` }}
            >
              <video
                ref={videoRef}
                className={`absolute inset-0 h-full w-full object-fill ${source && source.type !== "photo" ? "" : "hidden"}`}
                muted
                playsInline
                loop
                autoPlay
                onLoadedMetadata={(e) => setDims({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
              />
              {source?.type === "photo" && (
                // eslint-disable-next-line @next/next/no-img-element -- local object URL, analysed on device
                <img
                  ref={imgRef}
                  src={source.url}
                  alt=""
                  className="absolute inset-0 h-full w-full object-fill"
                  onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                />
              )}
              {source && (
                <canvas
                  ref={canvasRef}
                  className={`absolute inset-0 h-full w-full ${editing ? "cursor-crosshair touch-none" : ""}`}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
              )}

              {/* Empty state: pick a source */}
              {!source && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white sm:gap-4">
                  <p className="max-w-sm text-[17px] font-semibold sm:text-xl">{t("cam.src.prompt")}</p>
                  <Button variant="inverse" size="lg" onClick={startCamera} className="min-w-56">
                    {t("cam.src.camera")}
                  </Button>
                  <div className="flex flex-wrap justify-center gap-x-2 text-[15px]">
                    <button
                      type="button"
                      className="min-h-11 px-2 font-semibold text-[#b9cbff] underline-offset-4 hover:underline"
                      onClick={() => videoInput.current?.click()}
                    >
                      {t("cam.src.video")}
                    </button>
                    <span className="self-center text-[#a8a29e]">·</span>
                    <button
                      type="button"
                      className="min-h-11 px-2 font-semibold text-[#b9cbff] underline-offset-4 hover:underline"
                      onClick={() => photoInput.current?.click()}
                    >
                      {t("cam.src.photo")}
                    </button>
                  </div>
                </div>
              )}

              {/* Status chip on the frame */}
              {source && (
                <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-2 rounded-lg bg-black/65 px-2.5 py-1.5 text-[13px] font-semibold text-white">
                  {model === "loading" ? (
                    <>
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#b9cbff]" aria-hidden />
                      {t("cam.model.loading")}
                    </>
                  ) : model === "error" ? (
                    <span className="text-[#fca5a5]">{t("cam.model.error")}</span>
                  ) : (
                    <>
                      <span className="gp-live-dot text-[#7ee2a8]" aria-hidden />
                      {t("cam.model.onDevice")}
                    </>
                  )}
                </div>
              )}
              {editing && (
                <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
                  <span className="rounded-lg bg-white px-3 py-1.5 text-center text-[15px] font-semibold text-ink">{t("cam.strip.hint")}</span>
                </div>
              )}
            </div>
          </div>

          <input ref={videoInput} type="file" accept="video/*" className="hidden" onChange={(e) => pickFile(e.target.files?.[0], "video")} />
          <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => pickFile(e.target.files?.[0], "photo")} />

          {sourceError && (
            <p className="mt-3 rounded-xl border border-full/20 bg-full-soft px-4 py-3 text-[15px] text-full" role="alert">
              {sourceError}
            </p>
          )}

          {/* Legend */}
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border-2" style={{ borderColor: OVERLAY.car }} aria-hidden />
              {t("cam.legend.car")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border-2" style={{ borderColor: OVERLAY.bike }} aria-hidden />
              {t("cam.legend.bike")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-dashed" style={{ borderColor: OVERLAY.ignored }} aria-hidden />
              {t("cam.legend.outside")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-ink" aria-hidden />
              {t("cam.legend.person")}
            </span>
          </div>

          {/* Controls */}
          {source && (
            <>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant={editing ? "primary" : "secondary"} size="md" onClick={() => setEditing((v) => !v)}>
                  {editing ? t("cam.strip.cancel") : t("cam.strip.mark")}
                </Button>
                {!isFullStrip && (
                  <Button variant="ghost" size="md" onClick={wholeFrame}>
                    {t("cam.strip.whole")}
                  </Button>
                )}
              </div>
              <p className="mt-2 text-[13px] text-faint">{t("cam.strip.explain")}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-1 border-t border-line pt-3">
                <span className="mr-1 text-[13px] text-faint">{t("cam.src.switch")}</span>
                <Button variant="ghost" size="md" onClick={startCamera} disabled={source.type === "camera"}>
                  {t("cam.src.cameraShort")}
                </Button>
                <Button variant="ghost" size="md" onClick={() => videoInput.current?.click()}>
                  {t("cam.src.videoShort")}
                </Button>
                <Button variant="ghost" size="md" onClick={() => photoInput.current?.click()}>
                  {t("cam.src.photoShort")}
                </Button>
              </div>
            </>
          )}
        </div>

        {/* ---- right: the count and what is sent ---- */}
        <div className="min-w-0 lg:sticky lg:top-24">
          {/* Readout */}
          <section aria-live="polite">
            <p className="gp-kicker flex items-center gap-2 text-muted">
              {counting ? (
                <span className="gp-live-dot text-free-paint" aria-hidden />
              ) : (
                <span className="h-2 w-2 rounded-full border-[1.5px] border-dashed border-faint" aria-hidden />
              )}
              {counting ? t("cam.read.live") : t("cam.read.waiting")}
            </p>
            <div className="mt-3 flex items-end gap-3">
              <span className="gp-num text-[64px] font-semibold leading-none">{vehicles}</span>
              <span className="pb-2 text-[17px] font-semibold leading-tight">{t("cam.read.vehicles")}</span>
            </div>
            <p className="mt-2 text-[15px] text-muted">
              {t("cam.read.breakdown", { cars: live.cars, bikes: live.bikes })}
              {live.people > 0 && <> · {t("cam.read.people", { n: live.people })}</>}
            </p>
            <div className="mt-5 border-t-2 border-ink pt-4">
              <p className={`text-2xl font-semibold tracking-tight ${STATUS_TEXT_CLASS[status]}`}>{t("cam.read.free", { free, spots })}</p>
              <OccupancyBar occupancy={occ} status={status} className="mt-3" />
              <StatusMark status={status} size="sm" className="mt-3" />
            </div>
          </section>

          {/* Sending */}
          <section className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-4">
            <CountdownRing seconds={secondsLeft} total={SEND_EVERY_MS / 1000} active={counting && sendState !== "badKey"} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">
                {sendState === "sending" ? t("cam.send.sending") : !counting ? t("cam.send.idle") : t("cam.send.next", { s: secondsLeft })}
              </p>
              <p className="text-[13px] text-muted">{t("cam.send.median", { n: windowFrames })}</p>
            </div>
            <Button size="md" onClick={() => void send()} disabled={!counting || windowFrames === 0 || sendState === "sending" || waitGap > 0}>
              {waitGap > 0 ? t("cam.send.wait", { s: waitGap }) : t("cam.send.now")}
            </Button>
          </section>
          {sendState === "tooSoon" && <p className="mt-2 text-[15px] text-filling">{t("cam.send.tooSoon")}</p>}
          {sendState === "error" && <p className="mt-2 text-[15px] text-full">{t("cam.send.error")}</p>}
          {sendState === "badKey" && (
            <p className="mt-2 text-[15px] text-full">
              {t("cam.send.badKey")}{" "}
              <button type="button" className="min-h-11 font-semibold text-accent underline underline-offset-4" onClick={onReset}>
                {t("cam.send.reregister")}
              </button>
            </p>
          )}

          <PrivacyPanel last={last} framesTotal={framesTotal} bytesTotal={bytesTotal} />

          {last && (
            <p className="mt-5 text-[15px]">
              {t("cam.lane.now", { n: last.response.zone.freeSpots })}{" "}
              <Link href={`/zone/${camera.zoneId}`} className="font-semibold text-accent underline-offset-4 hover:underline">
                {t("cam.lane.open")}
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function CountdownRing({ seconds, total, active }: { seconds: number; total: number; active: boolean }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const frac = active ? Math.min(1, seconds / total) : 1;
  return (
    <span className="relative grid h-14 w-14 shrink-0 place-items-center" aria-hidden>
      <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--color-wash)" strokeWidth="4" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke={active ? "var(--color-accent)" : "var(--color-line-strong)"}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: "stroke-dashoffset 500ms linear" }}
        />
      </svg>
      <span className="gp-num text-[15px] font-semibold">{active ? seconds : "–"}</span>
    </span>
  );
}
