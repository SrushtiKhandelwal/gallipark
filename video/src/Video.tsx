import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from "remotion";
import { CctvFeed, type Feed } from "./cctv";
import { AppHeader, C, FONT, GALLIS, GalliSceneOnBrand, LiveDot, LogoMark, MONO, OccupancyBar, Phone, STATUS_PAINT, STATUS_TEXT, StatusMark, StreetScene, type Status } from "./brand";

export const FPS = 30;
export const DURATION = 1215; // 40.5 s
const S = (s: number) => Math.round(s * FPS);

// scene boundaries (seconds), all on the 120 BPM beat grid
const T = { hook: 0, twist: 4, hero: 8, privacy: 15, driver: 21, city: 28, scale: 34, end: 37 };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);

function useV() {
  const { width, height } = useVideoConfig();
  return height > width;
}
function sp(frame: number, delay = 0, cfg: { damping?: number; stiffness?: number; mass?: number } = {}) {
  return spring({ frame: frame - delay, fps: FPS, config: { damping: 16, stiffness: 140, mass: 0.8, ...cfg } });
}

// ---------- background ----------
function Backdrop({ tint = 0 }: { tint?: number }) {
  const f = useCurrentFrame();
  const dx = Math.sin(f / 90) * 6;
  const dy = Math.cos(f / 110) * 5;
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 60% 55% at ${70 + dx}% ${30 + dy}%, rgba(31,79,209,${0.13 + tint}) 0%, rgba(31,79,209,0) 70%),
            radial-gradient(ellipse 50% 45% at ${12 - dx}% ${92 - dy}%, rgba(126,226,168,0.16) 0%, rgba(126,226,168,0) 70%),
            radial-gradient(ellipse 80% 60% at 50% 0%, #ffffff 0%, rgba(255,255,255,0) 60%)`,
        }}
      />
      {/* fine dot grid, like survey paper */}
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(rgba(24,24,27,0.07) 1.2px, transparent 1.2px)",
          backgroundSize: "28px 28px",
          backgroundPosition: `${-f * 0.3}px 0px`,
          maskImage: "radial-gradient(ellipse 75% 70% at 50% 50%, #000 30%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 75% 70% at 50% 50%, #000 30%, transparent 100%)",
        }}
      />
      <Grain />
    </AbsoluteFill>
  );
}
function Grain() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 0.06, mixBlendMode: "multiply", pointerEvents: "none" }}>
      <svg width="100%" height="100%">
        <filter id="g">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 8} />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#g)" />
      </svg>
    </AbsoluteFill>
  );
}

// ---------- kinetic type ----------
type Word = string | { t: string; c?: string; hl?: boolean };
function Kinetic({
  words,
  start = 0,
  stagger = 3,
  size = 96,
  weight = 650,
  color = C.ink,
  align = "left",
  out,
  lineHeight = 1.04,
  maxWidth,
}: {
  words: Word[];
  start?: number;
  stagger?: number;
  size?: number;
  weight?: number;
  color?: string;
  align?: "left" | "center";
  out?: number;
  lineHeight?: number;
  maxWidth?: number;
}) {
  const f = useCurrentFrame();
  const o = out !== undefined ? interpolate(f, [out, out + 8], [0, 1], { ...clamp, easing: ease }) : 0;
  return (
    <div
      style={{
        fontFamily: FONT,
        fontSize: size,
        fontWeight: weight,
        letterSpacing: size > 50 ? -size * 0.035 : -0.5,
        lineHeight,
        color,
        textAlign: align,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : "flex-start",
        columnGap: size * 0.26,
        maxWidth,
      }}
    >
      {words.map((w, i) => {
        const word = typeof w === "string" ? { t: w } : w;
        const p = sp(f, start + i * stagger, { damping: 18, stiffness: 170 });
        const y = interpolate(p, [0, 1], [110, 0]) - o * 110;
        const blur = interpolate(p, [0, 0.6, 1], [10, 2, 0], clamp) + o * 8;
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: size * 0.12, marginBottom: -size * 0.12, paddingTop: size * 0.06 }}>
            <span
              style={{
                display: "inline-block",
                transform: `translateY(${y}%)`,
                filter: `blur(${blur}px)`,
                color: word.c ?? color,
                position: "relative",
              }}
            >
              {word.hl && (
                <span
                  style={{
                    position: "absolute",
                    left: -size * 0.06,
                    right: -size * 0.06,
                    bottom: size * 0.1,
                    height: size * 0.3,
                    background: "rgba(126,226,168,0.45)",
                    borderRadius: 6,
                    transform: `scaleX(${interpolate(f, [start + i * stagger + 8, start + i * stagger + 20], [0, 1], { ...clamp, easing: ease })})`,
                    transformOrigin: "left",
                    zIndex: -1,
                  }}
                />
              )}
              {word.t}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function Kicker({ children, start = 0, color = C.accent, dot = false }: { children: React.ReactNode; start?: number; color?: string; dot?: boolean }) {
  const f = useCurrentFrame();
  const p = sp(f, start);
  return (
    <div
      style={{
        fontFamily: FONT,
        fontSize: 22,
        fontWeight: 600,
        letterSpacing: 2.4,
        textTransform: "uppercase",
        color,
        display: "flex",
        alignItems: "center",
        gap: 12,
        opacity: p,
        transform: `translateX(${(1 - p) * -30}px)`,
        clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`,
      }}
    >
      {dot ? <LiveDot frame={f} color={color} size={12} /> : <span style={{ width: 28, height: 3, background: color, borderRadius: 2 }} />}
      {children}
    </div>
  );
}

function SceneWrap({ children, dur, inBlur = true }: { children: React.ReactNode; dur: number; inBlur?: boolean }) {
  const f = useCurrentFrame();
  const pin = interpolate(f, [0, 10], [0, 1], { ...clamp, easing: ease });
  const pout = interpolate(f, [dur - 8, dur], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <AbsoluteFill
      style={{
        opacity: Math.min(pin, 1 - pout),
        transform: `scale(${1.04 - 0.04 * pin - 0.03 * pout})`,
        filter: inBlur ? `blur(${(1 - pin) * 12 + pout * 10}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
}

/** A blue panel that sweeps across between scenes (on the whoosh). */
function Wipe({ at, dir = 1 }: { at: number; dir?: 1 | -1 }) {
  const f = useCurrentFrame();
  const p = interpolate(f, [at - 9, at + 9], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  if (p <= 0 || p >= 1) return null;
  const x = interpolate(p, [0, 1], [-110, 110]) * dir;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ transform: `translateX(${x}%) skewX(-12deg)`, background: `linear-gradient(90deg, ${C.deep} 0%, ${C.accent} 55%, #3d6cf0 100%)` }} />
      <AbsoluteFill style={{ transform: `translateX(${x - 8 * dir}%) skewX(-12deg)`, width: "6%", left: dir > 0 ? "-6%" : "100%", background: C.mint, opacity: 0.9 }} />
    </AbsoluteFill>
  );
}

// ---------- 1 + 2: hook and twist (one continuous street) ----------
function StreetScenes() {
  const f = useCurrentFrame();
  const v = useV();
  const twist = S(T.twist);
  const camP = [0, 1, 2].map((i) => sp(f, twist + 12 + i * 12, { damping: 12, stiffness: 160 }));
  const signals = interpolate(f, [twist + 50, twist + 70], [0, 1], clamp);
  const route = interpolate(f, [S(2.4), S(3.2)], [0, 1], clamp);
  const zoomIn = interpolate(f, [S(7.2), S(8)], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const intro = sp(f, 0, { damping: 20, stiffness: 60 });
  const sceneScale = (v ? 0.8 : 0.92) * interpolate(intro, [0, 1], [1.15, 1]) * (1 + zoomIn * 1.6);
  const hookOut = S(T.twist) - 6;

  // labels over the gallis
  const labelFor = (gi: number, txt: string, sub: string, delay: number, color = C.accent) => {
    const p = sp(f, delay, { damping: 14, stiffness: 180 });
    const g = GALLIS[gi];
    return (
      <div
        key={txt}
        style={{
          position: "absolute",
          left: `${(g.x / 480) * 100}%`,
          top: "4%",
          transform: `translate(-50%, ${(1 - p) * 30 - 100}%) scale(${0.6 + 0.4 * p})`,
          opacity: p,
          background: C.surface,
          border: `1px solid ${C.line}`,
          borderRadius: 14,
          padding: "8px 14px",
          boxShadow: "0 18px 40px -16px rgba(23,57,154,0.35)",
          fontFamily: FONT,
          whiteSpace: "nowrap",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 22, fontWeight: 600, color }}>{txt}</div>
        <div style={{ fontSize: 16, color: C.muted, marginTop: 2 }}>{sub}</div>
      </div>
    );
  };

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* street */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            width: 1500,
            height: 612,
            position: "relative",
            transform: `translateY(${v ? 250 : 200}px) scale(${sceneScale})`,
            transformOrigin: v ? "50% 40%" : `${(GALLIS[2].x / 480) * 100}% 40%`,
          }}
        >
          <StreetScene frame={f} camP={camP} signals={signals} route={route} />
          {f < hookOut + 6 && (
            <div style={{ opacity: interpolate(f, [hookOut - 4, hookOut + 4], [1, 0], clamp) }}>
              {labelFor(0, "100 m away", "3 spots free", S(2.5), C.freeText)}
            </div>
          )}
          {f >= twist &&
            [0, 1, 2].map((gi) =>
              labelFor(gi, GALLIS[gi].camera!, ["Shop owners · already recording", "NMC · already recording", "NMC · already recording"][gi], twist + 22 + gi * 12),
            )}
        </div>
      </AbsoluteFill>
      {/* "circling" counter on the main road */}
      {f < hookOut + 8 && (
        <div
          style={{
            position: "absolute",
            left: v ? 70 : undefined,
            right: v ? undefined : 120,
            top: v ? 640 : 395,
            fontFamily: FONT,
            background: "#fff1f1",
            border: "1px solid #fecaca",
            borderRadius: 14,
            padding: "8px 16px",
            opacity: interpolate(f, [S(0.6), S(1), hookOut - 2, hookOut + 6], [0, 1, 1, 0], clamp),
            display: "flex",
            alignItems: "center",
            gap: 12,
            color: C.fullText,
            fontSize: 24,
            fontWeight: 600,
          }}
        >
          <span style={{ display: "inline-block", transform: `rotate(${f * 8}deg)`, fontSize: 30 }}>↻</span>
          Main road · circling for {Math.min(9, Math.floor(interpolate(f, [S(0.6), S(3.4)], [3, 9], clamp)))} min
        </div>
      )}
      {/* captions */}
      <div style={{ position: "absolute", left: v ? 70 : 120, top: v ? 170 : 110, right: v ? 70 : undefined }}>
        {f < hookOut + 10 ? (
          <>
            <Kicker start={2}>01 · The problem · Sitabuldi, 6:40 pm</Kicker>
            <div style={{ height: 22 }} />
            <Kinetic words={["Drivers", "circle", "the", "main", "road."]} start={6} size={v ? 92 : 88} out={hookOut} maxWidth={v ? 940 : 1300} />
            <Kinetic
              words={["Free", "spots", "sit", { t: "100", c: C.freeText, hl: true }, { t: "m", c: C.freeText, hl: true }, { t: "away.", c: C.freeText, hl: true }]}
              start={S(1.9)}
              size={v ? 92 : 88}
              out={hookOut}
              maxWidth={v ? 940 : 1300}
            />
          </>
        ) : (
          <>
            <Kicker start={twist + 4}>02 · The insight</Kicker>
            <div style={{ height: 22 }} />
            <Kinetic words={["Nagpur's", "CCTV", "already"]} start={twist + 2} size={v ? 104 : 96} out={S(7.6)} />
            <Kinetic words={[{ t: "sees", c: C.accent }, { t: "those", c: C.accent }, { t: "lanes.", c: C.accent }]} start={twist + 10} size={v ? 104 : 96} out={S(7.6)} />
          </>
        )}
      </div>
    </AbsoluteFill>
  );
}

// ---------- 3: how it works, the CCTV feed ----------
const FEEDS: Feed[] = [
  { id: "NMC-CAM-07", owner: "NMC Smart City CCTV", lane: "Sitabuldi · Variety Sq back lane", bays: [true, false, true, true, false, true, false, true], bikes: 2 },
  { id: "SHOP-GATE-14", owner: "Shop gate camera · Sharma Hardware", lane: "Dharampeth · Shankar Nagar galli", bays: [true, true, false, false, false, true, false, false], bikes: 1 },
  { id: "NMC-CAM-12", owner: "NMC traffic junction CCTV", lane: "Sadar · Mount Road lane", bays: [true, true, true, true, true, false, true, true], bikes: 3 },
  { id: "SHOP-GATE-03", owner: "Shop gate camera · Patel Medical", lane: "Sitabuldi · Modi No. 3 galli", bays: [true, true, true, true, true, true, true, true], bikes: 2 },
];

function Step({ n, text, at, f, size = 30 }: { n: number; text: string; at: number; f: number; size?: number }) {
  const p = sp(f, at, { damping: 18, stiffness: 160 });
  const done = f > at + 6;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: p, transform: `translateX(${(1 - p) * -40}px)`, fontFamily: FONT }}>
      <span
        style={{
          width: size * 1.45,
          height: size * 1.45,
          borderRadius: 12,
          background: done ? C.accent : C.surface,
          border: `2px solid ${C.accent}`,
          color: done ? "#fff" : C.accent,
          fontWeight: 700,
          fontSize: size * 0.75,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {n}
      </span>
      <span style={{ fontSize: size, fontWeight: 600, color: C.ink, letterSpacing: -0.5 }}>{text}</span>
    </div>
  );
}

function HeroScene() {
  const f = useCurrentFrame();
  const v = useV();
  const dur = S(T.privacy - T.hero);
  const detectAt = S(1.5);
  const pin = sp(f, 0, { damping: 22, stiffness: 80 });
  const feedW = v ? 940 : 1060;
  const push = interpolate(f, [0, dur], [1, 1.05]);
  return (
    <SceneWrap dur={dur}>
      <Backdrop tint={0.03} />
      <AbsoluteFill style={{ flexDirection: v ? "column" : "row", alignItems: v ? "flex-start" : "center", justifyContent: "center", gap: v ? 44 : 80, padding: v ? "150px 70px 0" : "0 110px 40px" }}>
        <div style={{ width: v ? 940 : 600 }}>
          <Kicker start={2}>03 · How it works</Kicker>
          <div style={{ height: 22 }} />
          <Kinetic words={["SpotLens", "reads", "the", { t: "CCTV", c: C.accent }, { t: "feeds", c: C.accent }, "Nagpur", "already", "has."]} start={4} stagger={2} size={v ? 80 : 70} />
          {!v && (
            <div style={{ marginTop: 44, display: "flex", flexDirection: "column", gap: 22 }}>
              <Step n={1} text="Mark the parking strip once" at={detectAt - 14} f={f} size={28} />
              <Step n={2} text="Count cars per bay, live" at={detectAt + 6} f={f} size={28} />
              <Step n={3} text="Ignore moving traffic" at={detectAt + 50} f={f} size={28} />
            </div>
          )}
        </div>
        <div style={{ position: "relative", marginTop: v ? 60 : 0, transform: `perspective(2400px) rotateY(${v ? 0 : (1 - pin) * -24 - 5}deg) rotateX(${(1 - pin) * 8}deg) translateY(${(1 - pin) * 120}px) scale(${push})`, opacity: pin }}>
          <div style={{ position: "absolute", left: 0, top: -48, display: "flex", alignItems: "center", gap: 10, fontFamily: FONT, fontSize: 21, fontWeight: 600, color: C.deep }}>
            <LiveDot frame={f} color={C.full} size={11} /> Live feed · NMC Smart City CCTV
          </div>
          <div style={{ borderRadius: 20, padding: 8, background: "linear-gradient(145deg,#2a2f37,#0f1115)", boxShadow: "0 60px 120px -40px rgba(23,57,154,0.55), 0 30px 60px -30px rgba(0,0,0,0.5)" }}>
            <CctvFeed feed={FEEDS[0]} f={f} detectAt={detectAt} width={feedW} />
          </div>
        </div>
        {v && (
          <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 10 }}>
            <Step n={1} text="Mark the parking strip once" at={detectAt - 14} f={f} size={34} />
            <Step n={2} text="Count cars per bay, live" at={detectAt + 6} f={f} size={34} />
            <Step n={3} text="Ignore moving traffic" at={detectAt + 50} f={f} size={34} />
          </div>
        )}
      </AbsoluteFill>
    </SceneWrap>
  );
}

// ---------- 4: what we collect ----------
const READING = { camera: "NMC-CAM-07", lane: "varietysq-back", cars: 5, twoWheelers: 2, bays: 8, free: 3 };
const JSON_PRETTY = JSON.stringify(READING, null, 2);
const JSON_COMPACT = JSON.stringify(READING);
export const READING_BYTES = JSON_COMPACT.length;

function PrivacyScene() {
  const f = useCurrentFrame();
  const v = useV();
  const dur = S(T.driver - T.privacy);
  const typeP = interpolate(f, [S(0.6), S(2.4)], [0, 1], clamp);
  const chars = Math.floor(typeP * JSON_PRETTY.length);
  const shown = JSON_PRETTY.slice(0, chars);
  const bytes = Math.round(typeP * READING_BYTES);
  const bytePop = sp(f, S(2.5), { damping: 9, stiffness: 220 });
  const stats = sp(f, S(3.0));
  const cmp = interpolate(f, [S(3.8), S(4.8)], [0, 1], { ...clamp, easing: ease });
  const wallW = v ? 940 : 860;
  const tileW = (wallW - 14) / 2;
  return (
    <SceneWrap dur={dur}>
      <Backdrop tint={0.02} />
      <div style={{ position: "absolute", left: v ? 70 : 110, top: v ? 150 : 90 }}>
        <Kicker start={2}>04 · What we collect</Kicker>
        <div style={{ height: 18 }} />
        <Kinetic words={["Only", { t: "counts", c: C.accent }, "leave", "the", "camera.", { t: "Never", c: C.freeText }, { t: "video.", c: C.freeText }]} start={4} stagger={2} size={v ? 74 : 66} maxWidth={v ? 940 : 1700} />
      </div>
      <AbsoluteFill style={{ flexDirection: v ? "column" : "row", alignItems: "center", justifyContent: "center", gap: v ? 40 : 70, padding: v ? "420px 70px 0" : "200px 110px 0" }}>
        {/* camera wall */}
        <div style={{ width: wallW, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {FEEDS.map((fd, i) => {
            const p = sp(f, 2 + i * 4, { damping: 16, stiffness: 150 });
            return (
              <div key={fd.id} style={{ opacity: p, transform: `scale(${0.85 + 0.15 * p})`, position: "relative" }}>
                <CctvFeed feed={fd} f={f + 40} detectAt={10 + i * 6 + 40} width={tileW} compact />
              </div>
            );
          })}
        </div>
        {/* the message */}
        <div style={{ width: v ? 940 : 700, fontFamily: FONT }}>
          <div style={{ borderRadius: 24, border: `1px solid ${C.line2}`, background: C.soft, overflow: "hidden", boxShadow: "0 40px 80px -40px rgba(23,57,154,0.45)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "12px 22px", borderBottom: `1px solid ${C.line2}`, color: C.deep, fontWeight: 600, fontSize: 18 }}>
              <span>The whole message · every 30 s</span>
              <span style={{ fontVariantNumeric: "tabular-nums", display: "inline-block", transform: `scale(${bytes >= READING_BYTES ? 1 + 0.35 * Math.min(1, bytePop) - 0.35 * Math.max(0, bytePop - 1) : 1})`, transformOrigin: "right center", color: bytes >= READING_BYTES ? C.accent : C.deep, fontSize: 21 }}>
                {bytes} bytes
              </span>
            </div>
            <pre style={{ margin: 0, minHeight: v ? 270 : 262, padding: "14px 22px", fontFamily: MONO, fontSize: v ? 25 : 23, lineHeight: 1.42, color: C.deep, whiteSpace: "pre-wrap" }}>
              {shown}
              <span style={{ opacity: f % 16 < 8 && typeP < 1 ? 1 : 0, background: C.accent, display: "inline-block", width: 11, height: 24, verticalAlign: "middle" }} />
            </pre>
          </div>
          <div style={{ marginTop: 18, display: "grid", gridTemplateColumns: "1fr 1fr", borderTop: `2px solid ${C.ink}`, opacity: stats, transform: `translateY(${(1 - stats) * 24}px)` }}>
            {[
              ["Video uploaded", "0 bytes", true],
              ["Faces or plates kept", "None", true],
            ].map(([l, n, good], i) => (
              <div key={String(l)} style={{ borderBottom: `1px solid ${C.line}`, padding: "10px 14px 10px 0", paddingLeft: i % 2 ? 18 : 0, borderLeft: i % 2 ? `1px solid ${C.line}` : undefined }}>
                <div style={{ fontSize: 17, color: C.muted }}>{l}</div>
                <div style={{ fontSize: 38, fontWeight: 650, letterSpacing: -1.3, color: good ? C.freeText : C.ink }}>{n}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 18, opacity: cmp }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 17, color: C.muted }}>
              <div style={{ height: 12, width: `${cmp * 58}%`, borderRadius: 99, background: "linear-gradient(90deg,#a8a29e,#57534e)" }} />
              <span>Streaming 1 hour of video ≈ 900 MB</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 17, color: C.accent, fontWeight: 600, marginTop: 10 }}>
              <div style={{ height: 12, width: 4, borderRadius: 99, background: C.accent }} />
              <span>SpotLens, 1 hour per camera ≈ {Math.round((READING_BYTES * 120) / 1000)} KB</span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </SceneWrap>
  );
}

// ---------- 5: driver payoff ----------
const L10N = [
  {
    near: "Free spots near you",
    area: "Sitabuldi",
    lanes: [
      { name: "Variety Square back lane", free: 8, cap: 21, status: "free" as Status, src: "Camera · live", walk: "2 min walk" },
      { name: "Modi No. 3 galli", free: 3, cap: 12, status: "filling" as Status, src: "Camera · live", walk: "4 min walk" },
      { name: "Jhansi Rani Square lane", free: 0, cap: 9, status: "full" as Status, src: "Lane Mitra · 4 min ago", walk: "5 min walk" },
    ],
    status: { free: "Free", filling: "Filling", full: "Full" },
    of: (f: number, c: number) => `of ${c}`,
    listen: "Listen",
  },
  {
    near: "आपके पास खाली जगह",
    area: "सीताबर्डी",
    lanes: [
      { name: "वेरायटी चौक पीछे की गली", free: 8, cap: 21, status: "free" as Status, src: "कैमरा · लाइव", walk: "2 मिनट पैदल" },
      { name: "मोदी नं. 3 गली", free: 3, cap: 12, status: "filling" as Status, src: "कैमरा · लाइव", walk: "4 मिनट पैदल" },
      { name: "झांसी रानी चौक गली", free: 0, cap: 9, status: "full" as Status, src: "लेन मित्र · 4 मिनट पहले", walk: "5 मिनट पैदल" },
    ],
    status: { free: "खाली", filling: "भर रही है", full: "भरी हुई" },
    of: (f: number, c: number) => `${c} में से`,
    listen: "सुनें",
  },
  {
    near: "जवळच्या मोकळ्या जागा",
    area: "सीताबर्डी",
    lanes: [
      { name: "व्हरायटी चौक मागची गल्ली", free: 8, cap: 21, status: "free" as Status, src: "कॅमेरा · लाइव्ह", walk: "2 मिनिटे चालत" },
      { name: "मोदी नं. 3 गल्ली", free: 3, cap: 12, status: "filling" as Status, src: "कॅमेरा · लाइव्ह", walk: "4 मिनिटे चालत" },
      { name: "झाशी राणी चौक गल्ली", free: 0, cap: 9, status: "full" as Status, src: "लेन मित्र · 4 मिनिटांपूर्वी", walk: "5 मिनिटे चालत" },
    ],
    status: { free: "मोकळी", filling: "भरत आहे", full: "भरलेली" },
    of: (f: number, c: number) => `${c} पैकी`,
    listen: "ऐका",
  },
];

function MiniMap({ f }: { f: number }) {
  const draw = interpolate(f, [S(1.2), S(2.4)], [0, 1], { ...clamp, easing: ease });
  const lanes: [string, Status, number][] = [
    ["M40 150 L150 150 L150 60", "free", 8],
    ["M150 150 L290 150", "filling", 3],
    ["M290 150 L290 40", "full", 0],
    ["M220 150 L220 240", "free", 5],
  ];
  return (
    <svg viewBox="0 0 358 250" width="358" height="200" style={{ display: "block", background: "#f5f4f0" }}>
      {/* blocks */}
      {[[20, 20, 110, 110], [170, 20, 100, 110], [310, 20, 60, 110], [20, 170, 180, 70], [240, 170, 130, 70]].map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx="6" fill="#ebe9e3" />
      ))}
      <path d="M0 150 H358" stroke="#fff" strokeWidth="14" />
      {lanes.map(([d, s], i) => (
        <g key={i}>
          <path d={d} stroke="#fff" strokeWidth="11" fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${draw} 1`} />
          <path d={d} stroke={STATUS_PAINT[s]} strokeWidth={i === 0 ? 8 : 6} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${draw} 1`} opacity={i === 0 ? 1 : 0.75} />
        </g>
      ))}
      {/* you */}
      <circle cx="70" cy="150" r={10 + 4 * Math.sin(f / 6)} fill="rgba(31,79,209,0.2)" />
      <circle cx="70" cy="150" r="7" fill={C.accent} stroke="#fff" strokeWidth="3" />
      {/* count chip on the camera lane */}
      <g opacity={draw} transform="translate(150 88)">
        <rect x="-24" y="-17" width="48" height="34" rx="10" fill={C.free} />
        <text x="0" y="7" textAnchor="middle" fontFamily={FONT} fontWeight="700" fontSize="20" fill="#fff">8</text>
      </g>
    </svg>
  );
}

function DriverScene() {
  const f = useCurrentFrame();
  const v = useV();
  const dur = S(T.driver - T.city);
  void dur;
  const langAt = [S(3.5), S(4.5), S(5.5)];
  const lang = f >= langAt[2] ? 0 : f >= langAt[1] ? 2 : f >= langAt[0] ? 1 : 0;
  const L = L10N[lang];
  const query = "सीताबर्डी में पार्किंग";
  const qP = interpolate(f, [S(0.3), S(1.3)], [0, 1], clamp);
  const qChars = Math.floor(qP * [...query].length);
  const listening = f < S(1.5);
  const pin = sp(f, 0, { damping: 20, stiffness: 90 });
  const rows = (i: number) => sp(f, S(2.0) + i * 5);
  const langFlash = langAt.reduce((m, a) => (f >= a && f < a + 10 ? 1 - (f - a) / 10 : m), 0);
  return (
    <SceneWrap dur={S(T.city - T.driver)}>
      <Backdrop tint={0.03} />
      <AbsoluteFill style={{ flexDirection: v ? "column" : "row-reverse", alignItems: "center", justifyContent: "center", gap: v ? 40 : 120, padding: v ? "150px 70px 0" : "0 120px" }}>
        <div style={{ width: v ? 940 : 760 }}>
          <Kicker start={2} dot>05 · For drivers</Kicker>
          <div style={{ height: 22 }} />
          <Kinetic words={["Drivers", "see", { t: "free", c: C.freeText, hl: true }, { t: "spots", c: C.freeText, hl: true }, "before", "they", "turn."]} start={4} size={v ? 92 : 88} />
          <div style={{ height: 28 }} />
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontFamily: FONT }}>
            {["English", "हिंदी", "मराठी", "🎙 Voice"].map((t, i) => {
              const active = (i === 0 && lang === 0 && f > langAt[0]) || (i === 1 && lang === 1) || (i === 2 && lang === 2) || (i === 3 && listening);
              const p = sp(f, S(1.0) + i * 4);
              return (
                <span
                  key={t}
                  style={{
                    fontSize: v ? 34 : 32,
                    fontWeight: 600,
                    padding: "10px 22px",
                    borderRadius: 16,
                    border: `2px solid ${active ? C.accent : C.lineStrong}`,
                    background: active ? C.accent : C.surface,
                    color: active ? "#fff" : C.ink,
                    opacity: p,
                    transform: `translateY(${(1 - p) * 20}px) scale(${active ? 1.06 : 1})`,
                  }}
                >
                  {t.replace("🎙 ", "")}
                </span>
              );
            })}
          </div>
        </div>
        <Phone scale={v ? 1.12 : 1.06} rx={6} ry={v ? 8 : 16 - pin * 4 + Math.sin(f / 40) * 2} rz={v ? 0 : -2} style={{ transform: `translateY(${(1 - pin) * 220}px)` }}>
          <AppHeader lang={lang} />
          <div style={{ padding: "14px 16px 0", fontFamily: FONT }}>
            {/* voice search */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, border: `1.5px solid ${listening ? C.accent : C.lineStrong}`, borderRadius: 18, padding: "10px 12px", boxShadow: "0 12px 30px -16px rgba(23,57,154,0.4)" }}>
              <div style={{ flex: 1, fontSize: 18, fontWeight: 500, color: qChars ? C.ink : C.faint, minHeight: 26 }}>
                {qChars ? [...query].slice(0, qChars).join("") : "Search an area"}
              </div>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: C.accent, display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                {listening ? (
                  [0, 1, 2, 3].map((i) => <span key={i} style={{ width: 4, borderRadius: 2, background: "#fff", height: 8 + 14 * Math.abs(Math.sin(f / 3 + i * 1.3)) }} />)
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="12" rx="3" fill="#fff" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
                )}
              </div>
            </div>
            <div style={{ marginTop: 14, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: lang ? 0 : -0.6, color: C.ink, filter: `blur(${langFlash * 4}px)` }}>{L.area}</div>
              <div style={{ fontSize: 14, color: C.muted, filter: `blur(${langFlash * 4}px)` }}>{L.near}</div>
            </div>
          </div>
          <div style={{ margin: "10px 16px 0", borderRadius: 18, overflow: "hidden", border: `1px solid ${C.line}` }}>
            <MiniMap f={f} />
          </div>
          <div style={{ margin: "8px 0 0", borderTop: `1px solid ${C.line}`, fontFamily: FONT }}>
            {L.lanes.map((ln, i) => {
              const p = rows(i);
              return (
                <div
                  key={i}
                  style={{
                    position: "relative",
                    display: "flex",
                    padding: "13px 16px 13px 22px",
                    borderBottom: `1px solid ${C.line}`,
                    background: i === 0 ? C.soft : "transparent",
                    opacity: p,
                    transform: `translateX(${(1 - p) * 60}px)`,
                    filter: `blur(${langFlash * 4}px)`,
                  }}
                >
                  <span style={{ position: "absolute", left: 0, top: 12, bottom: 12, width: 5, borderRadius: "0 4px 4px 0", background: STATUS_PAINT[ln.status] }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 17, fontWeight: 600, color: C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.3 }}>{ln.name}</div>
                    <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 4, fontSize: 14 }}>
                      <StatusMark status={ln.status} label={L.status[ln.status]} size={14} />
                      <span style={{ color: C.ink, fontWeight: 500 }}>{ln.walk}</span>
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4, fontSize: 13, color: C.muted }}>
                      {ln.src.includes("·") && i < 2 && <LiveDot frame={f} size={8} />}
                      {ln.src}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 36, fontWeight: 650, letterSpacing: -1.4, color: STATUS_TEXT[ln.status], lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
                      {Math.round(interpolate(p, [0, 1], [0, ln.free]))}
                    </div>
                    <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>{L.of(ln.free, ln.cap)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </Phone>
      </AbsoluteFill>
    </SceneWrap>
  );
}

// ---------- 6: city dashboard ----------
function Counter({ from, to, start, end, f, decimals = 0, suffix = "", prefix = "" }: { from: number; to: number; start: number; end: number; f: number; decimals?: number; suffix?: string; prefix?: string }) {
  const val = interpolate(f, [start, end], [from, to], { ...clamp, easing: ease });
  return (
    <span style={{ fontVariantNumeric: "tabular-nums" }}>
      {prefix}
      {val.toFixed(decimals)}
      {suffix}
    </span>
  );
}

function CityScene() {
  const f = useCurrentFrame();
  const v = useV();
  const pin = sp(f, 0, { damping: 22, stiffness: 90 });
  const cams = Array.from({ length: 12 }, (_, i) => {
    const a = i * 2.39996;
    const r = 22 + 36 * Math.sqrt(i + 1);
    return { x: 260 + Math.cos(a) * r * 1.45, y: 170 + Math.sin(a) * r * 0.85, s: (["free", "free", "filling", "free", "full", "free", "filling", "free", "free", "filling", "free", "free"] as Status[])[i] };
  });
  const online = Math.min(12, Math.floor(interpolate(f, [S(0.4), S(1.4)], [0, 12], clamp)));
  const kp = (i: number) => sp(f, S(0.8) + i * 8);
  const W = v ? 940 : 1180;
  return (
    <SceneWrap dur={S(T.scale - T.city)}>
      <Backdrop tint={0.04} />
      <AbsoluteFill style={{ flexDirection: "column", alignItems: v ? "flex-start" : "center", justifyContent: v ? "flex-start" : "center", padding: v ? "170px 70px 0" : "70px 120px 0" }}>
        <div style={{ width: v ? 940 : 1680, display: "flex", flexDirection: v ? "column" : "row", alignItems: v ? "flex-start" : "flex-end", justifyContent: "space-between", gap: 30 }}>
          <div>
            <Kicker start={2}>06 · For NMC, the city</Kicker>
            <div style={{ height: 20 }} />
            <Kinetic words={["The", "city", "finally", "sees", "its", { t: "gallis.", c: C.accent }]} start={4} size={v ? 92 : 80} maxWidth={v ? 940 : 1680} />
          </div>
        </div>
        <div
          style={{
            marginTop: v ? 50 : 46,
            width: v ? 940 : 1680,
            transform: `perspective(2000px) rotateX(${(1 - pin) * 18}deg) translateY(${(1 - pin) * 120}px)`,
            transformOrigin: "50% 100%",
            opacity: pin,
            background: C.surface,
            borderRadius: 28,
            border: `1px solid ${C.line}`,
            boxShadow: "0 60px 120px -50px rgba(23,57,154,0.5)",
            overflow: "hidden",
            fontFamily: FONT,
          }}
        >
          {/* window bar */}
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 22px", borderBottom: `1px solid ${C.line}`, background: C.canvas }}>
            <LogoMark size={26} />
            <span style={{ fontWeight: 600, fontSize: 18, color: C.ink }}>SpotLens · NMC</span>
            <span style={{ marginLeft: "auto", fontSize: 15, color: C.muted, display: "flex", alignItems: "center", gap: 8 }}>
              <LiveDot frame={f} size={9} /> Camera network · live
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: v ? "column" : "row" }}>
            {/* KPIs */}
            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", borderRight: v ? undefined : `1px solid ${C.line}` }}>
              {[
                { l: "Cameras online", n: <span style={{ fontVariantNumeric: "tabular-nums" }}>{online}/12</span>, c: C.freeText, sub: "shop gate cams · NMC CCTV" },
                { l: "Spaces watched", n: <Counter f={f} from={0} to={43} start={S(1.0)} end={S(2.2)} suffix="%" />, c: C.accent, sub: "of pilot capacity, by camera" },
                { l: "Main-road spillover", n: <Counter f={f} from={0} to={-47} start={S(1.6)} end={S(2.8)} suffix="%" />, c: C.freeText, sub: "kerb-side jams, pilot lanes" },
                {
                  l: "Time to find a spot",
                  n: (
                    <span>
                      <span style={{ color: C.faint, textDecoration: "line-through", textDecorationThickness: 3, fontSize: "0.62em" }}>7.6</span>{" "}
                      <Counter f={f} from={7.6} to={3.6} start={S(2.2)} end={S(3.4)} decimals={1} />
                      <span style={{ fontSize: "0.45em", color: C.muted, letterSpacing: 0 }}> min</span>
                    </span>
                  ),
                  c: C.ink,
                  sub: "average search, before → after",
                },
              ].map((k, i) => (
                <div
                  key={k.l}
                  style={{
                    padding: v ? "22px 24px" : "26px 30px",
                    borderBottom: i < 2 ? `1px solid ${C.line}` : undefined,
                    borderLeft: i % 2 ? `1px solid ${C.line}` : undefined,
                    opacity: kp(i),
                    transform: `translateY(${(1 - kp(i)) * 30}px)`,
                  }}
                >
                  <div style={{ fontSize: 17, color: C.muted }}>{k.l}</div>
                  <div style={{ fontSize: v ? 64 : 72, fontWeight: 650, letterSpacing: -2.6, color: k.c, lineHeight: 1.1, marginTop: 4 }}>{k.n}</div>
                  <div style={{ fontSize: 15, color: C.faint, marginTop: 4 }}>{k.sub}</div>
                </div>
              ))}
            </div>
            {/* network map */}
            <div style={{ width: v ? "100%" : 640, height: v ? 330 : undefined, position: "relative", background: "#f5f4f0", borderTop: v ? `1px solid ${C.line}` : undefined }}>
              <svg viewBox="0 0 520 340" style={{ width: "100%", height: "100%" }}>
                {[[60, 40, 160, 110], [250, 30, 200, 90], [40, 200, 150, 110], [230, 180, 120, 130], [380, 160, 120, 150]].map(([x, y, w, h], i) => (
                  <rect key={i} x={x} y={y} width={w} height={h} rx="8" fill="#ebe9e3" />
                ))}
                <path d="M0 165 H520 M215 0 V340" stroke="#fff" strokeWidth="16" />
                {cams.map((c, i) => {
                  const p = interpolate(f, [S(0.4) + i * 2.5, S(0.4) + i * 2.5 + 10], [0, 1], clamp);
                  const ring = ((f + i * 7) % 40) / 40;
                  return (
                    <g key={i} opacity={p}>
                      <line x1={c.x} y1={c.y} x2={260} y2={170} stroke={C.accent} strokeWidth="1" strokeDasharray="2 4" opacity={0.35} />
                      <circle cx={c.x} cy={c.y} r={8 + ring * 16} fill="none" stroke={STATUS_PAINT[c.s]} strokeWidth="2" opacity={1 - ring} />
                      <circle cx={c.x} cy={c.y} r={8 * p} fill={STATUS_PAINT[c.s]} stroke="#fff" strokeWidth="3" />
                    </g>
                  );
                })}
                <rect x="240" y="150" width="40" height="40" rx="10" fill={C.accent} />
                <path d="M254 180V160h6a5 5 0 0 1 0 10h-6" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </div>
        <div style={{ width: v ? 940 : 1680, marginTop: 14, fontFamily: FONT, fontSize: 15, color: C.faint, opacity: kp(4) }}>
          Pilot: 12 cameras over 30 real OSM lanes in Sitabuldi, Dharampeth and Sadar (simulated).
        </div>
      </AbsoluteFill>
      {void W}
    </SceneWrap>
  );
}

// ---------- 7: scale ----------
function NodeIcon({ kind }: { kind: 0 | 1 | 2 }) {
  if (kind === 0)
    return (
      <svg width="90" height="90" viewBox="0 0 48 48"><path d="M8 10h32" stroke={C.ink} strokeWidth="3" strokeLinecap="round" /><path d="M12 10v6a12 12 0 0 0 24 0v-6" fill="none" stroke={C.ink} strokeWidth="3" /><circle cx="24" cy="18" r="5" fill={C.accent} /><path d="M10 40h28M16 40v-8h16v8" stroke={C.ink} strokeWidth="3" fill="none" strokeLinejoin="round" /></svg>
    );
  if (kind === 1)
    return (
      <svg width="90" height="90" viewBox="0 0 48 48"><path d="M6 14h28l-3 12H9z" fill="none" stroke={C.ink} strokeWidth="3" strokeLinejoin="round" /><circle cx="14" cy="20" r="3" fill={C.accent} /><path d="M30 26l4 10M34 36h8" stroke={C.ink} strokeWidth="3" strokeLinecap="round" /><path d="M36 10l6-4" stroke={C.accent} strokeWidth="3" strokeLinecap="round" /></svg>
    );
  return (
    <svg width="90" height="90" viewBox="0 0 48 48"><path d="M10 6h28v6H10zM14 12v6a10 10 0 0 0 20 0v-6" fill="none" stroke={C.ink} strokeWidth="3" strokeLinejoin="round" /><circle cx="24" cy="19" r="4" fill={C.accent} /><path d="M24 30v12M16 42h16" stroke={C.ink} strokeWidth="3" strokeLinecap="round" /></svg>
  );
}

function ScaleScene() {
  const f = useCurrentFrame();
  const v = useV();
  const nodes = ["Shop gate CCTV", "Smart City CCTV", "Junction CCTV"];
  const W = v ? 940 : 1400;
  const nodeP = (i: number) => sp(f, 4 + i * 6, { damping: 12, stiffness: 170 });
  return (
    <SceneWrap dur={S(T.end - T.scale)}>
      <Backdrop tint={0.05} />
      <AbsoluteFill style={{ flexDirection: "column", alignItems: "center", justifyContent: "center", gap: v ? 70 : 60, padding: v ? "0 70px" : 0 }}>
        <div style={{ textAlign: "center" }}>
          <Kinetic words={["No", "new", "hardware.", "Only", { t: "numbers", c: C.accent }, "cross", "the", "network."]} start={2} stagger={2} size={v ? 84 : 72} align="center" maxWidth={v ? 940 : 1780} />
        </div>
        <div style={{ width: W, position: "relative", height: v ? 620 : 520 }}>
          <svg viewBox={v ? "0 0 940 620" : "0 0 1400 520"} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
            {nodes.map((_, i) => {
              const x1 = v ? 330 : 360;
              const y1 = v ? 90 + i * 200 : 80 + i * 180;
              const x2 = v ? 790 : 1140;
              const y2 = v ? 290 : 260;
              const d = `M${x1 + 80} ${y1} C ${x1 + (v ? 330 : 480)} ${y1}, ${x2 - (v ? 300 : 420)} ${y2}, ${x2 - 95} ${y2}`;
              const draw = interpolate(f, [8 + i * 6, 26 + i * 6], [0, 1], { ...clamp, easing: ease });
              return (
                <g key={i}>
                  <path d={d} stroke={C.line2} strokeWidth="4" fill="none" strokeDasharray="2 10" strokeLinecap="round" pathLength={1} opacity={draw} />
                  {[0, 1, 2].map((k) => {
                    const t = ((f - 20 - i * 5 + k * 18) % 54) / 54;
                    if (f < 20 + i * 5) return null;
                    return (
                      <g key={k} style={{ offsetPath: `path("${d}")`, offsetDistance: `${t * 100}%`, opacity: Math.sin(t * Math.PI) } as React.CSSProperties}>
                        <rect x="-38" y="-17" width="76" height="34" rx="10" fill={C.accent} />
                        <text x="0" y="7" textAnchor="middle" fontFamily={MONO} fontSize="17" fontWeight="500" fill="#fff">{`{${READING_BYTES} B}`}</text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
          {nodes.map((n, i) => {
            const p = nodeP(i);
            const left = v ? 330 : 360;
            const top = v ? 90 + i * 200 : 80 + i * 180;
            return (
              <div
                key={n}
                style={{
                  position: "absolute",
                  left: (left / (v ? 940 : 1400)) * 100 + "%",
                  top: (top / (v ? 620 : 520)) * 100 + "%",
                  transform: `translate(-50%,-50%) scale(${p})`,
                  textAlign: "center",
                  fontFamily: FONT,
                }}
              >
                <div style={{ width: 140, height: 140, borderRadius: 36, background: C.surface, border: `1px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 30px 60px -30px rgba(23,57,154,0.45)", position: "relative" }}>
                  <NodeIcon kind={i as 0 | 1 | 2} />
                  {/* video stays on the device */}
                  <div style={{ position: "absolute", bottom: -14, right: -14, background: C.surface, border: `1px solid ${C.line}`, borderRadius: 12, padding: "4px 9px", fontSize: 14, fontWeight: 600, color: C.fullText, display: "flex", alignItems: "center", gap: 5 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="2" fill="none" stroke={C.full} strokeWidth="2.2" /><path d="M16 10l5-3v10l-5-3" fill="none" stroke={C.full} strokeWidth="2.2" strokeLinejoin="round" /><path d="M3 3l18 18" stroke={C.full} strokeWidth="2.4" strokeLinecap="round" /></svg>
                    stays
                  </div>
                </div>
                <div style={{ position: "absolute", right: "calc(100% + 28px)", top: "50%", transform: "translateY(-50%)", whiteSpace: "nowrap", fontSize: 30, fontWeight: 600, color: C.ink }}>{n}</div>
              </div>
            );
          })}
          {/* SpotLens hub */}
          {(() => {
            const p = sp(f, 16, { damping: 11, stiffness: 160 });
            return (
              <div
                style={{
                  position: "absolute",
                  left: ((v ? 790 : 1140) / (v ? 940 : 1400)) * 100 + "%",
                  top: ((v ? 290 : 260) / (v ? 620 : 520)) * 100 + "%",
                  transform: `translate(-50%,-50%) scale(${p})`,
                  textAlign: "center",
                  fontFamily: FONT,
                }}
              >
                <div style={{ width: 170, height: 170, borderRadius: 44, background: `linear-gradient(150deg, ${C.accent}, ${C.deep})`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 40px 80px -30px rgba(23,57,154,0.7)" }}>
                  <LogoMark size={100} tone="inverse" />
                </div>
                <div style={{ marginTop: 22, fontSize: 26, fontWeight: 600, color: C.accent }}>Live map</div>
              </div>
            );
          })()}
        </div>
      </AbsoluteFill>
    </SceneWrap>
  );
}

// ---------- 8: end card ----------
function EndScene() {
  const f = useCurrentFrame();
  const v = useV();
  const reveal = interpolate(f, [0, 14], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const logo = sp(f, 4, { damping: 10, stiffness: 150 });
  const word = sp(f, 10, { damping: 18 });
  const tag = sp(f, 18);
  const url = sp(f, 26);
  const team = sp(f, 34);
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          clipPath: `circle(${reveal * 150}% at 50% 50%)`,
          background: `radial-gradient(ellipse 70% 60% at 30% 20%, #3d6cf0 0%, rgba(61,108,240,0) 60%), radial-gradient(ellipse 60% 60% at 85% 90%, #0f2a78 0%, rgba(15,42,120,0) 70%), linear-gradient(160deg, ${C.accent} 0%, ${C.deep} 100%)`,
        }}
      >
        <GalliSceneOnBrand
          style={{ position: "absolute", left: "50%", bottom: v ? 60 : -330, width: v ? 1400 : 1900, transform: `translateX(-50%) translateY(${(1 - tag) * 60}px)`, opacity: 0.32 }}
        />
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", fontFamily: FONT, color: "#fff", paddingBottom: v ? 260 : 120 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 34, flexDirection: v ? "column" : "row" }}>
            <div style={{ transform: `scale(${logo}) rotate(${(1 - logo) * -25}deg)`, filter: "drop-shadow(0 30px 40px rgba(0,0,0,0.25))" }}>
              <LogoMark size={v ? 200 : 170} tone="inverse" />
            </div>
            <div style={{ overflow: "hidden", paddingBottom: 12 }}>
              <div style={{ fontSize: v ? 150 : 160, fontWeight: 650, letterSpacing: -7, lineHeight: 1, transform: `translateY(${(1 - word) * 110}%)` }}>SpotLens</div>
            </div>
          </div>
          <div style={{ marginTop: 40, fontSize: v ? 64 : 60, fontWeight: 500, letterSpacing: -1.5, opacity: tag, transform: `translateY(${(1 - tag) * 30}px)`, textAlign: "center" }}>
            Eyes on every galli. <span style={{ color: "#a7f3c5" }}>Never on you.</span>
          </div>
          <div
            style={{
              marginTop: 46,
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "16px 30px",
              borderRadius: 20,
              background: "#fff",
              color: C.accent,
              fontSize: v ? 44 : 40,
              fontWeight: 600,
              letterSpacing: -0.5,
              opacity: url,
              transform: `scale(${0.85 + 0.15 * url})`,
              boxShadow: "0 30px 60px -20px rgba(0,0,0,0.35)",
            }}
          >
            spotlens-app.vercel.app <span style={{ fontSize: "0.8em" }}>→</span>
          </div>
          <div style={{ marginTop: 34, fontSize: v ? 30 : 28, fontWeight: 500, color: "rgba(255,255,255,0.8)", opacity: team, letterSpacing: 0.5 }}>
            Team Fables · Junction 2027 · Problem 1
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

// ---------- persistent progress rail ----------
function ProgressRail() {
  const f = useCurrentFrame();
  const v = useV();
  if (f >= S(T.end)) return null;
  const marks = [T.twist, T.hero, T.privacy, T.driver, T.city, T.scale];
  return (
    <div style={{ position: "absolute", left: v ? 70 : 120, right: v ? 70 : 120, bottom: v ? 70 : 46, display: "flex", alignItems: "center", gap: 18, fontFamily: FONT }}>
      <LogoMark size={30} />
      <span style={{ fontWeight: 600, fontSize: 20, color: C.ink, letterSpacing: -0.3 }}>SpotLens</span>
      <div style={{ flex: 1, height: 3, background: C.line, borderRadius: 2, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, width: `${(f / S(T.end)) * 100}%`, background: `linear-gradient(90deg, ${C.accent}, ${C.free})` }} />
        {marks.map((m) => (
          <span key={m} style={{ position: "absolute", left: `${(m / T.end) * 100}%`, top: 0, width: 3, height: 3, background: C.canvas }} />
        ))}
      </div>
    </div>
  );
}

export const SpotLensDemo: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: C.canvas, fontFamily: FONT }}>
      <Audio src={staticFile("soundtrack.wav")} />
      <Sequence from={0} durationInFrames={S(T.hero)}>
        <StreetScenes />
      </Sequence>
      <Sequence from={S(T.hero)} durationInFrames={S(T.privacy - T.hero)}>
        <HeroScene />
      </Sequence>
      <Sequence from={S(T.privacy)} durationInFrames={S(T.driver - T.privacy)}>
        <PrivacyScene />
      </Sequence>
      <Sequence from={S(T.driver)} durationInFrames={S(T.city - T.driver)}>
        <DriverScene />
      </Sequence>
      <Sequence from={S(T.city)} durationInFrames={S(T.scale - T.city)}>
        <CityScene />
      </Sequence>
      <Sequence from={S(T.scale)} durationInFrames={S(T.end - T.scale)}>
        <ScaleScene />
      </Sequence>
      <Sequence from={S(T.end)}>
        <EndScene />
      </Sequence>
      <ProgressRail />
      <Wipe at={S(T.hero)} />
      <Wipe at={S(T.privacy)} dir={-1} />
      <Wipe at={S(T.city)} />
    </AbsoluteFill>
  );
};
