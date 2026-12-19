// A street CCTV feed drawn in SVG: a lane in perspective, a parking strip of bays along the kerb,
// parked cars and two-wheelers, moving traffic, and the SpotLens detection overlay snapping on.
import React from "react";
import { interpolate, spring, Easing } from "remotion";
import { C, FONT, MONO } from "./brand";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export type Feed = {
  id: string; // "NMC-CAM-07"
  owner: string; // "NMC Smart City" | "Shop gate · Agrawal Sarees"
  lane: string;
  bays: boolean[]; // occupied?
  bikes: number;
  mirror?: boolean;
  tint?: string;
};

// perspective helpers: u = 0 near the camera, 1 at the far end
const VX = 330, VY = 118;
const yAt = (u: number) => VY + 242 * Math.pow(1 - u, 1.7);
const sAt = (u: number) => (yAt(u) - VY) / 242;
const kerbX = (u: number, side: -1 | 1) => VX + side * (300 * sAt(u)) - side * 6;
const BAY_U = [0.0, 0.2, 0.36, 0.5, 0.61, 0.7, 0.77, 0.83, 0.88];

function Car({ u, side, color, lit = false }: { u: number; side: -1 | 1; color: string; lit?: boolean }) {
  const s = sAt(u);
  const w = 150 * s, h = 92 * s;
  const x = kerbX(u, side) - (side === -1 ? 0 : w) + side * -8 * s;
  const y = yAt(u) - h;
  return (
    <g>
      <ellipse cx={x + w / 2} cy={y + h} rx={w * 0.55} ry={h * 0.12} fill="rgba(0,0,0,0.45)" />
      <rect x={x} y={y + h * 0.35} width={w} height={h * 0.55} rx={10 * s} fill={color} />
      <path d={`M${x + w * 0.16} ${y + h * 0.38} L${x + w * 0.28} ${y + h * 0.04} L${x + w * 0.72} ${y + h * 0.04} L${x + w * 0.84} ${y + h * 0.38} Z`} fill={color} />
      <path d={`M${x + w * 0.24} ${y + h * 0.36} L${x + w * 0.32} ${y + h * 0.1} L${x + w * 0.68} ${y + h * 0.1} L${x + w * 0.76} ${y + h * 0.36} Z`} fill="rgba(20,24,30,0.75)" />
      <rect x={x + w * 0.06} y={y + h * 0.5} width={w * 0.14} height={h * 0.1} rx={2} fill={lit ? "#ffe9a8" : "rgba(255,255,255,0.35)"} />
      <rect x={x + w * 0.8} y={y + h * 0.5} width={w * 0.14} height={h * 0.1} rx={2} fill={lit ? "#ffe9a8" : "rgba(255,255,255,0.35)"} />
      <rect x={x + w * 0.36} y={y + h * 0.66} width={w * 0.28} height={h * 0.1} rx={1} fill="rgba(255,255,255,0.6)" />
      <rect x={x + w * 0.08} y={y + h * 0.86} width={w * 0.16} height={h * 0.12} rx={3} fill="#0d0f12" />
      <rect x={x + w * 0.76} y={y + h * 0.86} width={w * 0.16} height={h * 0.12} rx={3} fill="#0d0f12" />
    </g>
  );
}
function carBox(u: number, side: -1 | 1) {
  const s = sAt(u);
  const w = 150 * s, h = 92 * s;
  const x = kerbX(u, side) - (side === -1 ? 0 : w) + side * -8 * s;
  return { x: x - 4 * s, y: yAt(u) - h - 4 * s, w: w + 8 * s, h: h + 8 * s };
}
function Bike({ u }: { u: number }) {
  const s = sAt(u);
  const x = kerbX(u, 1) - 40 * s, y = yAt(u);
  return (
    <g>
      <circle cx={x} cy={y - 14 * s} r={13 * s} fill="none" stroke="#2a2f36" strokeWidth={5 * s} />
      <circle cx={x + 30 * s} cy={y - 14 * s} r={13 * s} fill="none" stroke="#2a2f36" strokeWidth={5 * s} />
      <path d={`M${x} ${y - 14 * s} L${x + 12 * s} ${y - 40 * s} L${x + 30 * s} ${y - 14 * s} M${x + 8 * s} ${y - 44 * s} h${16 * s}`} stroke="#5b6470" strokeWidth={7 * s} strokeLinecap="round" />
    </g>
  );
}

export function CctvFeed({
  feed,
  f,
  detectAt,
  width,
  showLabels = true,
  compact = false,
}: {
  feed: Feed;
  f: number;
  detectAt: number; // frame the overlay starts snapping on
  width: number;
  showLabels?: boolean;
  compact?: boolean;
}) {
  const h = (width * 9) / 16;
  const t = new Date(Date.UTC(2026, 11, 18, 18, 42, 10 + Math.floor(f / 30)));
  const ts = `18-12-2026 ${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}:${String(t.getUTCSeconds()).padStart(2, "0")}`;
  const flicker = 0.97 + 0.03 * Math.sin(f * 1.7) * Math.sin(f * 0.37);
  const nBays = feed.bays.length;
  const bayBounds = (i: number) => [BAY_U[i], BAY_U[i + 1]];
  // moving car driving away up the road
  const mv = ((f * 0.006 + (feed.mirror ? 0.4 : 0)) % 1);
  const mvU = mv * 0.8;
  const free = feed.bays.filter((b) => !b).length;
  const fs = compact ? 1.6 : 1;

  const scene = (
    <g>
      {/* sky / far end glow */}
      <rect width="640" height="360" fill="url(#sky)" />
      {/* buildings */}
      <path d={`M0 0 L${VX - 40} ${VY - 60} L${VX - 40} ${VY + 4} L0 360 Z`} fill="#20252c" />
      <path d={`M640 0 L${VX + 40} ${VY - 60} L${VX + 40} ${VY + 4} L640 360 Z`} fill="#1b2026" />
      {/* shop shutters along the left wall */}
      {[0.05, 0.3, 0.5, 0.66].map((u, i) => {
        const a = sAt(u), b = sAt(u + 0.13);
        const x1 = VX - 330 * a - 10, x2 = VX - 330 * b - 10;
        return <path key={i} d={`M${x1} ${yAt(u) - 230 * a} L${x2} ${yAt(u + 0.13) - 230 * b} L${x2} ${yAt(u + 0.13) - 70 * b} L${x1} ${yAt(u) - 70 * a} Z`} fill={i % 2 ? "#2d343d" : "#343c46"} stroke="#3e4752" strokeWidth="1" />;
      })}
      {/* lit shop sign */}
      <path d={`M${VX - 330 * sAt(0.3) - 10} ${yAt(0.3) - 260 * sAt(0.3)} L${VX - 330 * sAt(0.43) - 10} ${yAt(0.43) - 260 * sAt(0.43)} L${VX - 330 * sAt(0.43) - 10} ${yAt(0.43) - 236 * sAt(0.43)} L${VX - 330 * sAt(0.3) - 10} ${yAt(0.3) - 236 * sAt(0.3)} Z`} fill="#c9a24a" opacity="0.55" />
      {/* footpaths */}
      <path d={`M0 360 L${VX - 10} ${VY} L${VX - 40} ${VY + 4} L0 300 Z`} fill="#3a4049" />
      <path d={`M640 360 L${VX + 10} ${VY} L${VX + 40} ${VY + 4} L640 300 Z`} fill="#363c44" />
      {/* road */}
      <path d={`M${kerbX(0, -1) - 30} 360 L${VX - 6} ${VY} L${VX + 6} ${VY} L${kerbX(0, 1) + 30} 360 Z`} fill="#4a5059" />
      <path d={`M${VX} ${VY} L${VX} 360`} stroke="rgba(255,255,255,0.35)" strokeWidth="3" strokeDasharray="18 16" />
      {/* bay lines on the left kerb strip */}
      {BAY_U.slice(0, nBays + 1).map((u, i) => {
        const s = sAt(u);
        return <line key={i} x1={kerbX(u, -1)} y1={yAt(u)} x2={kerbX(u, -1) + 150 * s} y2={yAt(u)} stroke="rgba(255,255,255,0.4)" strokeWidth={Math.max(1, 3 * s)} />;
      })}
      {/* far to near so near cars overlap */}
      {feed.bays
        .map((occ, i) => ({ occ, i }))
        .reverse()
        .map(({ occ, i }) => {
          const [u0, u1] = bayBounds(i);
          const um = u0 + (u1 - u0) * 0.15;
          return occ ? <Car key={i} u={um} side={-1} color={["#c9ccd1", "#7d1f1f", "#9aa3ad", "#e6e6e6", "#2f3a4a", "#b7b9bc"][i % 6]} /> : null;
        })}
      {Array.from({ length: feed.bikes }, (_, i) => <Bike key={i} u={0.12 + i * 0.12} />)}
      {/* moving car (ignored) */}
      <g opacity={mvU < 0.75 ? 1 : 1 - (mvU - 0.75) * 4}>
        <Car u={mvU} side={1} color="#8a9099" lit />
      </g>
    </g>
  );

  // overlay
  const overlay = (
    <g>
      {/* parking strip outline */}
      {(() => {
        const p = interpolate(f, [detectAt - 12, detectAt], [0, 1], clamp);
        const u0 = BAY_U[0], u1 = BAY_U[nBays];
        const d = `M${kerbX(u0, -1)} ${yAt(u0)} L${kerbX(u1, -1)} ${yAt(u1)} L${kerbX(u1, -1) + 150 * sAt(u1)} ${yAt(u1)} L${kerbX(u0, -1) + 150 * sAt(u0)} ${yAt(u0)} Z`;
        return <path d={d} fill="none" stroke="#7ea6ff" strokeWidth="2" strokeDasharray="6 5" pathLength={1} opacity={p} />;
      })()}
      {feed.bays.map((occ, i) => {
        const [u0, u1] = bayBounds(i);
        const at = detectAt + i * 5;
        const p = spring({ frame: f - at, fps: 30, config: { damping: 14, stiffness: 200 } });
        if (p <= 0.01) return null;
        const col = occ ? "#ef4444" : "#22c55e";
        const s0 = sAt(u0), s1 = sAt(u1);
        const bay = `M${kerbX(u0, -1)} ${yAt(u0)} L${kerbX(u1, -1)} ${yAt(u1)} L${kerbX(u1, -1) + 150 * s1} ${yAt(u1)} L${kerbX(u0, -1) + 150 * s0} ${yAt(u0)} Z`;
        const box = carBox(u0 + (u1 - u0) * 0.15, -1);
        return (
          <g key={i} opacity={Math.min(1, p)}>
            <path d={bay} fill={occ ? "rgba(239,68,68,0.22)" : "rgba(34,197,94,0.32)"} stroke={col} strokeWidth="1.5" />
            {occ ? (
              <g transform={`translate(${box.x + box.w / 2} ${box.y + box.h / 2}) scale(${1.25 - 0.25 * p}) translate(${-(box.x + box.w / 2)} ${-(box.y + box.h / 2)})`}>
                <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke="#7ea6ff" strokeWidth={2.2} rx={3} />
                {sAt(u0) > 0.32 && (
                  <g>
                    <rect x={box.x} y={box.y - 16 * fs} width={58 * fs} height={16 * fs} fill="#1f4fd1" />
                    <text x={box.x + 4 * fs} y={box.y - 4 * fs} fontFamily={FONT} fontWeight="600" fontSize={11 * fs} fill="#fff">
                      Car {[94, 91, 88, 86, 83, 79][i % 6]}%
                    </text>
                  </g>
                )}
              </g>
            ) : (
              sAt(u0) > 0.28 && (
                <text x={kerbX((u0 + u1) / 2, -1) + 60 * sAt((u0 + u1) / 2)} y={yAt((u0 + u1) / 2) - 4} textAnchor="middle" fontFamily={FONT} fontWeight="700" fontSize={13 * fs * Math.max(0.7, sAt(u0))} fill="#bbf7d0">
                  FREE
                </text>
              )
            )}
          </g>
        );
      })}
      {/* two-wheelers */}
      {Array.from({ length: feed.bikes }, (_, i) => {
        const u = 0.12 + i * 0.12;
        const s = sAt(u);
        const x = kerbX(u, 1) - 56 * s, y = yAt(u) - 62 * s;
        const p = interpolate(f, [detectAt + 30 + i * 4, detectAt + 36 + i * 4], [0, 1], clamp);
        return (
          <g key={i} opacity={p}>
            <rect x={x} y={y} width={76 * s} height={66 * s} fill="none" stroke="#c4b5fd" strokeWidth="2" rx="3" />
            {i === 0 && (
              <>
                <rect x={x} y={y - 15 * fs} width={42 * fs} height={15 * fs} fill="#6d28d9" />
                <text x={x + 4 * fs} y={y - 4 * fs} fontFamily={FONT} fontWeight="600" fontSize={10.5 * fs} fill="#fff">2W</text>
              </>
            )}
          </g>
        );
      })}
      {/* moving car: tracked but ignored */}
      {f > detectAt + 20 && mvU < 0.6 && (() => {
        const b = carBox(mvU, 1);
        return (
          <g>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" strokeDasharray="5 4" rx={3} />
            {sAt(mvU) > 0.3 && (
              <text x={b.x + b.w} y={b.y - 5} textAnchor="end" fontFamily={FONT} fontWeight="600" fontSize={11 * fs} fill="rgba(255,255,255,0.75)">moving · ignored</text>
            )}
          </g>
        );
      })()}
    </g>
  );

  return (
    <div style={{ width, height: h, position: "relative", overflow: "hidden", background: "#111", borderRadius: compact ? 10 : 16 }}>
      <svg viewBox="0 0 640 360" width={width} height={h} style={{ display: "block", filter: `saturate(0.4) contrast(1.05) brightness(${1.35 * flicker})` }}>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2b3340" />
            <stop offset="0.35" stopColor="#3b4656" />
            <stop offset="1" stopColor="#262b33" />
          </linearGradient>
        </defs>
        <g transform={feed.mirror ? "translate(640 0) scale(-1 1)" : undefined}>{scene}</g>
      </svg>
      {/* overlay is drawn unfiltered so the SpotLens colours stay true */}
      <svg viewBox="0 0 640 360" width={width} height={h} style={{ position: "absolute", inset: 0 }}>
        <g transform={feed.mirror ? "translate(640 0) scale(-1 1)" : undefined}>{overlay}</g>
      </svg>
      {/* CCTV texture: scanlines, vignette */}
      <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px)" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 80% 75% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
      {showLabels && (
        <>
          <div style={{ position: "absolute", left: 12 * fs, top: 10 * fs, fontFamily: MONO, fontSize: 13 * fs, color: "#e5e7eb", textShadow: "0 1px 2px #000", lineHeight: 1.35 }}>
            <div style={{ fontWeight: 500 }}>{feed.id}</div>
            {!compact && <div style={{ opacity: 0.8 }}>{feed.owner}</div>}
          </div>
          <div style={{ position: "absolute", right: 12 * fs, top: 10 * fs, fontFamily: MONO, fontSize: 13 * fs, color: "#e5e7eb", textShadow: "0 1px 2px #000", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 9 * fs, height: 9 * fs, borderRadius: 9, background: "#ef4444", opacity: f % 30 < 18 ? 1 : 0.25 }} />
            {compact ? ts.slice(11) : ts}
          </div>
          {!compact && (
            <div style={{ position: "absolute", left: 12, bottom: 10, fontFamily: MONO, fontSize: 13, color: "#e5e7eb", textShadow: "0 1px 2px #000" }}>{feed.lane.toUpperCase()}</div>
          )}
          {/* live count chip */}
          {(() => {
            const p = spring({ frame: f - (detectAt + nBays * 5 + 6), fps: 30, config: { damping: 14, stiffness: 180 } });
            return (
              <div
                style={{
                  position: "absolute",
                  right: 12 * (compact ? 1 : 1.2),
                  bottom: 12,
                  transform: `scale(${p})`,
                  transformOrigin: "right bottom",
                  background: "rgba(255,255,255,0.96)",
                  borderRadius: compact ? 10 : 14,
                  padding: compact ? "6px 10px" : "8px 14px",
                  fontFamily: FONT,
                  display: "flex",
                  alignItems: "baseline",
                  gap: 8,
                  boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
                }}
              >
                <span style={{ fontSize: compact ? 26 : 30, fontWeight: 700, color: free === 0 ? C.fullText : free <= 2 ? C.fillingText : C.freeText, letterSpacing: -1, fontVariantNumeric: "tabular-nums" }}>{free}</span>
                <span style={{ fontSize: compact ? 13 : 15, fontWeight: 600, color: C.muted }}>of {nBays} free</span>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
void Easing;
