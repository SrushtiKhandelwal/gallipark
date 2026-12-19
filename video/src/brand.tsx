// Brand pieces adapted from the app (src/components/ui/Logo.tsx, brand/GalliScene.tsx,
// camera/PrivacyPanel.tsx, driver/Lane.tsx) without next/link or the i18n provider.
import React from "react";
import { loadFont } from "@remotion/google-fonts/Geist";
import { loadFont as loadMono } from "@remotion/google-fonts/GeistMono";
import { loadFont as loadDeva } from "@remotion/google-fonts/NotoSansDevanagari";

const geist = loadFont("normal", { weights: ["400", "500", "600", "700"] });
const mono = loadMono("normal", { weights: ["400", "500"] });
const deva = loadDeva("normal", { weights: ["400", "500", "600", "700"] });

export const FONT = `${geist.fontFamily}, ${deva.fontFamily}, system-ui, sans-serif`;
export const MONO = `${mono.fontFamily}, ui-monospace, monospace`;

export const C = {
  accent: "#1f4fd1",
  deep: "#17399a",
  hover: "#1a43b3",
  soft: "#eef3ff",
  line2: "#c8d6fa",
  canvas: "#fafaf7",
  surface: "#ffffff",
  ink: "#18181b",
  muted: "#57534e",
  faint: "#78716c",
  line: "#e7e5e4",
  lineStrong: "#d6d3d1",
  wash: "#f4f3ef",
  free: "#16a34a",
  freeText: "#15803d",
  filling: "#d97706",
  fillingText: "#b45309",
  full: "#dc2626",
  fullText: "#b91c1c",
  mint: "#7ee2a8",
};

export type Status = "free" | "filling" | "full";
export const STATUS_PAINT: Record<Status, string> = { free: C.free, filling: C.filling, full: C.full };
export const STATUS_TEXT: Record<Status, string> = { free: C.freeText, filling: C.fillingText, full: C.fullText };

export function LogoMark({ size = 28, tone = "brand" }: { size?: number; tone?: "brand" | "inverse" }) {
  const bg = tone === "inverse" ? "#ffffff" : C.accent;
  const fg = tone === "inverse" ? C.accent : "#ffffff";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ flexShrink: 0, display: "block" }}>
      <rect width="32" height="32" rx="8" fill={bg} />
      <path d="M11 24V8h6.2a5 5 0 0 1 0 10H11" fill="none" stroke={fg} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21.5 23h4" stroke={tone === "inverse" ? C.free : C.mint} strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function LiveDot({ color = C.free, size = 10, frame = 0 }: { color?: string; size?: number; frame?: number }) {
  const p = (frame % 45) / 45;
  return (
    <span style={{ position: "relative", display: "inline-block", width: size, height: size, flexShrink: 0 }}>
      <span style={{ position: "absolute", inset: 0, borderRadius: 99, background: color }} />
      <span
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 99,
          border: `2px solid ${color}`,
          transform: `scale(${1 + p * 1.6})`,
          opacity: 1 - p,
        }}
      />
    </span>
  );
}

export function StatusMark({ status, label, size = 15 }: { status: Status; label: string; size?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: STATUS_TEXT[status], fontWeight: 600, fontSize: size }}>
      <span style={{ width: size * 0.6, height: size * 0.6, borderRadius: 99, background: STATUS_PAINT[status] }} />
      {label}
    </span>
  );
}

/** Thin road-paint bar: the painted part is the share still free. */
export function OccupancyBar({ free, status, h = 4 }: { free: number; status: Status; h?: number }) {
  return (
    <div style={{ height: h, background: C.wash, borderRadius: 99, overflow: "hidden" }}>
      <div style={{ width: `${Math.max(0, Math.min(1, free)) * 100}%`, height: "100%", background: STATUS_PAINT[status], borderRadius: 99 }} />
    </div>
  );
}

/** App header bar as it looks on a phone. */
export function AppHeader({ lang = 0, tone = "default", frame = 0 }: { lang?: number; tone?: "default"; frame?: number }) {
  void tone; void frame;
  const langs = ["EN", "हिं", "मरा"];
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", background: C.surface, borderBottom: `1px solid ${C.line}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 600, fontSize: 19, letterSpacing: -0.4, color: C.ink }}>
        <LogoMark size={28} />
        SpotLens
      </div>
      <div style={{ display: "flex", border: `1px solid ${C.lineStrong}`, borderRadius: 12, padding: 3, gap: 2 }}>
        {langs.map((l, i) => (
          <span
            key={l}
            style={{
              fontSize: 13,
              fontWeight: 600,
              padding: "5px 9px",
              borderRadius: 9,
              background: i === lang ? C.accent : "transparent",
              color: i === lang ? "#fff" : C.muted,
            }}
          >
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Phone mockup with a 3D tilt; children fill the 390x844 screen. */
export function Phone({
  children,
  scale = 1,
  rx = 0,
  ry = 0,
  rz = 0,
  style,
}: {
  children: React.ReactNode;
  scale?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  style?: React.CSSProperties;
}) {
  return (
    <div style={{ perspective: 2400, ...style }}>
      <div
        style={{
          width: 418,
          height: 872,
          borderRadius: 64,
          padding: 14,
          background: "linear-gradient(145deg, #2a2a30 0%, #0c0c0f 55%, #24242a 100%)",
          boxShadow: "0 60px 120px -30px rgba(23,57,154,0.45), 0 30px 60px -20px rgba(0,0,0,0.35), inset 0 0 0 2px rgba(255,255,255,0.08)",
          transform: `scale(${scale}) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`,
          transformStyle: "preserve-3d",
          position: "relative",
        }}
      >
        <div style={{ width: 390, height: 844, borderRadius: 50, overflow: "hidden", background: C.canvas, position: "relative" }}>
          {/* status bar */}
          <div style={{ height: 44, background: C.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 28px", fontSize: 14, fontWeight: 600 }}>
            <span>6:42</span>
            <span style={{ width: 96, height: 26, borderRadius: 20, background: "#000", position: "absolute", left: 147, top: 9 }} />
            <span style={{ letterSpacing: 1 }}>5G ▮</span>
          </div>
          {children}
          {/* glass sheen */}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 32%)", pointerEvents: "none" }} />
        </div>
      </div>
    </div>
  );
}

// ---------------- GalliScene, animated ----------------
type Slot = "car" | "free";
export const GALLIS: { x: number; status: Status; slots: Slot[]; camera: string | null; free: number }[] = [
  { x: 74, status: "free", slots: ["car", "free", "free", "free"], camera: "Shop gate camera", free: 3 },
  { x: 178, status: "filling", slots: ["car", "car", "free", "car"], camera: "Smart City CCTV", free: 1 },
  { x: 306, status: "free", slots: ["free", "car", "free", "free"], camera: "Traffic junction CCTV", free: 3 },
  { x: 414, status: "full", slots: ["car", "car", "car", "car"], camera: null, free: 0 },
];
const SLOT_Y = [38, 60, 82, 104];
const ROAD_Y = 132;
const ROAD_H = 40;

/**
 * frame: local frame. camP: 0..1 per camera appearance (array). freeGlow 0..1.
 */
export function StreetScene({ frame, camP, signals, route }: { frame: number; camP: number[]; signals: number; route: number }) {
  const c = {
    road: "#e7e5e4",
    lane: "#efeee9",
    edge: "#d6d3d1",
    car: "#a8a29e",
    jam: "#8f8a85",
    dash: "#ffffff",
    post: "#78716c",
  };
  const g1 = GALLIS[0].x;
  // circling traffic on the main road: two lanes, wrapping
  const cars: React.ReactNode[] = [];
  for (let i = 0; i < 9; i++) {
    const speed = 0.9 + (i % 3) * 0.12;
    const x = ((i * 61 + frame * speed * 1.6) % 560) - 40;
    cars.push(<rect key={`a${i}`} x={x} y={ROAD_Y + 23} width="17" height="9" rx="2.5" fill={i % 4 === 0 ? C.accent : "#6b6560"} opacity={0.9} />);
  }
  for (let i = 0; i < 7; i++) {
    const x = 520 - (((i * 79 + frame * 1.3) % 560) - 40);
    cars.push(<rect key={`b${i}`} x={x} y={ROAD_Y + 4} width="17" height="9" rx="2.5" fill="#8f8a85" opacity={0.75} />);
  }
  const pulse = 0.55 + 0.45 * Math.sin(frame / 6);
  return (
    <svg viewBox="0 0 480 196" style={{ width: "100%", height: "100%", overflow: "visible" }} fill="none">
      {[126, 362].map((x) => (
        <rect key={x} x={x - 14} y={ROAD_Y + ROAD_H} width="28" height="30" fill={c.lane} />
      ))}
      {GALLIS.map((g, gi) => {
        const p = camP[gi] ?? 0;
        return (
          <g key={g.x}>
            <rect x={g.x - 14} y={26} width="28" height={ROAD_Y - 26} rx="3" fill={c.lane} />
            <path d={`M${g.x - 14} ${ROAD_Y}V29M${g.x + 14} ${ROAD_Y}V29`} stroke={c.edge} strokeWidth="1.25" />
            {g.slots.map((s, i) =>
              s === "car" ? (
                <rect key={i} x={g.x - 11} y={SLOT_Y[i]} width="11" height="17" rx="3" fill={c.car} />
              ) : (
                <rect
                  key={i}
                  x={g.x - 10.5}
                  y={SLOT_Y[i] + 0.5}
                  width="10"
                  height="16"
                  rx="2.5"
                  stroke={C.free}
                  strokeWidth="1.5"
                  strokeDasharray="3 2.5"
                  fill={`rgba(22,163,74,${0.12 * pulse})`}
                />
              ),
            )}
            {g.camera && p > 0 && (
              <g style={{ transformOrigin: `${g.x + 34}px ${ROAD_Y}px`, transform: `scaleY(${Math.min(1, p * 1.4)})` }}>
                <path d={`M${g.x + 26} 22 L${g.x - 13} 36 L${g.x - 13} 122 L${g.x + 13} 122 Z`} fill={`rgba(31,79,209,${0.14 * Math.min(1, p)})`} />
                <path d={`M${g.x + 34} 18V${ROAD_Y - 4}`} stroke={c.post} strokeWidth="2" strokeLinecap="round" />
                <path d={`M${g.x + 34} 21h-4`} stroke={c.post} strokeWidth="2" strokeLinecap="round" />
                <g transform={`rotate(-22 ${g.x + 24} 22)`}>
                  <rect x={g.x + 17} y="18" width="14" height="8" rx="2" fill={C.accent} />
                  <circle cx={g.x + 19.5} cy="22" r="1.8" fill="#fff" />
                </g>
              </g>
            )}
            <circle cx={g.x} cy="14" r={5 * Math.min(1, signals * 4 - gi * 0.6 > 0 ? Math.min(1, signals * 4 - gi * 0.6) : 0)} fill={STATUS_PAINT[g.status]} />
          </g>
        );
      })}
      <rect x="0" y={ROAD_Y} width="480" height={ROAD_H} fill={c.road} />
      <path d={`M0 ${ROAD_Y}H480M0 ${ROAD_Y + ROAD_H}H480`} stroke={c.edge} strokeWidth="1.25" />
      <path d={`M0 ${ROAD_Y + ROAD_H / 2}H480`} stroke={c.dash} strokeWidth="2" strokeDasharray="12 10" strokeDashoffset={-frame * 0.8} />
      {cars}
      {/* route into the free galli */}
      {route > 0 && (
        <>
          <path
            d={`M-4 ${ROAD_Y + 27}H${g1 + 6}V${SLOT_Y[2] + 9}`}
            stroke={C.free}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="1 7"
            strokeDashoffset={-frame * 0.6}
            pathLength={undefined}
            opacity={route}
          />
          <circle cx={g1 + 6} cy={SLOT_Y[2] + 9} r={4.5 * route} fill={C.free} />
        </>
      )}
      <path d={`M${g1 - 24} ${ROAD_Y - 2}V${ROAD_Y - 22}`} stroke={c.post} strokeWidth="2" strokeLinecap="round" />
      <rect x={g1 - 34} y={ROAD_Y - 42} width="20" height="20" rx="4" fill={C.accent} />
      <path d={`M${g1 - 28} ${ROAD_Y - 26}v-12h4.2a3.3 3.3 0 0 1 0 6.6H${g1 - 28}`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** GalliScene on the blue band (end card), static, faint. */
export function GalliSceneOnBrand({ style }: { style?: React.CSSProperties }) {
  const c = { road: "rgba(255,255,255,0.13)", lane: "rgba(255,255,255,0.08)", edge: "rgba(255,255,255,0.28)", car: "rgba(255,255,255,0.9)", jam: "rgba(255,255,255,0.5)", dash: "rgba(255,255,255,0.5)" };
  return (
    <svg viewBox="0 0 480 196" style={style} fill="none">
      {GALLIS.map((g) => (
        <g key={g.x}>
          <rect x={g.x - 14} y={26} width="28" height={ROAD_Y - 26} rx="3" fill={c.lane} />
          {g.slots.map((s, i) =>
            s === "car" ? (
              <rect key={i} x={g.x - 11} y={SLOT_Y[i]} width="11" height="17" rx="3" fill={c.car} opacity={0.5} />
            ) : (
              <rect key={i} x={g.x - 10.5} y={SLOT_Y[i] + 0.5} width="10" height="16" rx="2.5" stroke="#86efac" strokeWidth="1.5" strokeDasharray="3 2.5" />
            ),
          )}
          <circle cx={g.x} cy="14" r="5" fill={g.status === "free" ? "#86efac" : g.status === "filling" ? "#fcd34d" : "#fca5a5"} />
        </g>
      ))}
      <rect x="0" y={ROAD_Y} width="480" height={ROAD_H} fill={c.road} />
      <path d={`M0 ${ROAD_Y + ROAD_H / 2}H480`} stroke={c.dash} strokeWidth="2" strokeDasharray="12 10" />
      {[106, 128, 150, 214, 236, 258, 280, 336, 358, 380, 446, 468].map((x) => (
        <rect key={x} x={x - 9} y={ROAD_Y + 4} width="18" height="9" rx="2.5" fill={c.jam} />
      ))}
    </svg>
  );
}
