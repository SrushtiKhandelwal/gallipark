/**
 * The brand illustration: a busy main road with side lanes (gallis) branching off it.
 * Cars bunch on the main-road kerb (the problem); the gallis next door have free slots
 * (dashed outlines) and a green route leads into the first one (the answer).
 * Flat, geometric, no gradients. tone "onBrand" for the blue band, "onLight" for white/canvas.
 */

type Tone = "onBrand" | "onLight";

const PALETTE: Record<Tone, Record<string, string>> = {
  onBrand: {
    road: "rgba(255,255,255,0.13)",
    lane: "rgba(255,255,255,0.08)",
    edge: "rgba(255,255,255,0.28)",
    car: "rgba(255,255,255,0.92)",
    jam: "rgba(255,255,255,0.55)",
    dash: "rgba(255,255,255,0.5)",
    free: "#86efac",
    filling: "#fcd34d",
    full: "#fca5a5",
    route: "#86efac",
    signBg: "#ffffff",
    signFg: "#1f4fd1",
    post: "rgba(255,255,255,0.7)",
  },
  onLight: {
    road: "#e7e5e4",
    lane: "#f1f0ec",
    edge: "#d6d3d1",
    car: "#a8a29e",
    jam: "#a8a29e",
    dash: "#ffffff",
    free: "#16a34a",
    filling: "#d97706",
    full: "#dc2626",
    route: "#16a34a",
    signBg: "#1f4fd1",
    signFg: "#ffffff",
    post: "#78716c",
  },
};

type Slot = "car" | "free";
const GALLIS: { x: number; status: "free" | "filling" | "full"; slots: Slot[] }[] = [
  { x: 74, status: "free", slots: ["car", "free", "free", "free"] },
  { x: 178, status: "filling", slots: ["car", "car", "free", "car"] },
  { x: 306, status: "free", slots: ["free", "car", "free", "free"] },
  { x: 414, status: "full", slots: ["car", "car", "car", "car"] },
];
const SLOT_Y = [38, 60, 82, 104];
const ROAD_Y = 132;
const ROAD_H = 40;

export function GalliScene({ className = "", tone = "onLight", animate = true }: { className?: string; tone?: Tone; animate?: boolean }) {
  const c = PALETTE[tone];
  const g1 = GALLIS[0].x;
  return (
    <svg viewBox="0 0 480 196" className={className} role="img" aria-hidden fill="none">
      {/* side-lane stubs below the main road */}
      {[126, 362].map((x) => (
        <rect key={x} x={x - 14} y={ROAD_Y + ROAD_H} width="28" height="30" fill={c.lane} />
      ))}

      {/* gallis */}
      {GALLIS.map((g) => (
        <g key={g.x}>
          <rect x={g.x - 14} y={26} width="28" height={ROAD_Y - 26} rx="3" fill={c.lane} />
          <path d={`M${g.x - 14} ${ROAD_Y}V29M${g.x + 14} ${ROAD_Y}V29`} stroke={c.edge} strokeWidth="1.25" />
          {g.slots.map((s, i) =>
            s === "car" ? (
              <rect key={i} x={g.x - 11} y={SLOT_Y[i]} width="11" height="17" rx="3" fill={c.car} />
            ) : (
              <rect key={i} x={g.x - 10.5} y={SLOT_Y[i] + 0.5} width="10" height="16" rx="2.5" stroke={c.free} strokeWidth="1.5" strokeDasharray="3 2.5" />
            ),
          )}
          {/* signal dot at the head of the lane */}
          <circle cx={g.x} cy="14" r="5" fill={c[g.status]} />
        </g>
      ))}

      {/* main road */}
      <rect x="0" y={ROAD_Y} width="480" height={ROAD_H} fill={c.road} />
      <path d={`M0 ${ROAD_Y}H480M0 ${ROAD_Y + ROAD_H}H480`} stroke={c.edge} strokeWidth="1.25" />
      <path d={`M0 ${ROAD_Y + ROAD_H / 2}H480`} stroke={c.dash} strokeWidth="2" strokeDasharray="12 10" />

      {/* kerb-side jam on the main road (the problem) */}
      {[106, 128, 150, 214, 236, 258, 280, 336, 358, 380, 446, 468].map((x) => (
        <rect key={x} x={x - 9} y={ROAD_Y + 4} width="18" height="9" rx="2.5" fill={c.jam} />
      ))}

      {/* the route into the free galli (the answer) */}
      <path
        d={`M-4 ${ROAD_Y + 27}H${g1 + 6}V${SLOT_Y[2] + 9}`}
        stroke={c.route}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1 7"
        className={animate ? "gp-road-dash" : undefined}
      />
      <circle cx={g1 + 6} cy={SLOT_Y[2] + 9} r="4.5" fill={c.route} />

      {/* the P sign at the galli entrance */}
      <path d={`M${g1 - 24} ${ROAD_Y - 2}V${ROAD_Y - 22}`} stroke={c.post} strokeWidth="2" strokeLinecap="round" />
      <rect x={g1 - 34} y={ROAD_Y - 42} width="20" height="20" rx="4" fill={c.signBg} />
      <path
        d={`M${g1 - 28} ${ROAD_Y - 26}v-12h4.2a3.3 3.3 0 0 1 0 6.6H${g1 - 28}`}
        stroke={c.signFg}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
