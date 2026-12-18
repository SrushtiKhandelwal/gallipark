import type { ZoneStatus } from "@/lib/availability";
import { STATUS_COLOR } from "@/components/ui/statusColors";

type GlyphZone = { id: number; geometry: [number, number][]; availability: { status: ZoneStatus } };

/**
 * A tiny schematic of real lane geometry, each lane drawn in its live status colour.
 * Pure SVG (no map tiles), so it is instant and crisp. Used in the home area list.
 */
/** Project lane coordinates into a size x size box (pure; no React). */
function layout(zones: GlyphZone[], size: number) {
  const lat0 = zones[0].geometry[0]?.[1] ?? 21;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const projected = zones.map((z) => ({
    id: z.id,
    status: z.availability.status,
    pts: z.geometry.map(([lng, lat]) => [lng * k, -lat] as const),
  }));
  const xs = projected.flatMap((p) => p.pts.map(([x]) => x));
  const ys = projected.flatMap((p) => p.pts.map(([, y]) => y));
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pad = 7;
  const inner = size - pad * 2;
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const s = inner / span;
  const ox = pad + (inner - (maxX - minX) * s) / 2;
  const oy = pad + (inner - (maxY - minY) * s) / 2;
  return projected.map((p) => ({
    id: p.id,
    status: p.status,
    d: p.pts.map(([x, y], i) => `${i ? "L" : "M"}${(ox + (x - minX) * s).toFixed(1)} ${(oy + (y - minY) * s).toFixed(1)}`).join(""),
  }));
}

export function LaneGlyph({ zones, size = 72, className = "" }: { zones: GlyphZone[]; size?: number; className?: string }) {
  const lanes = zones.length ? layout(zones, size) : [];
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden fill="none">
      {lanes.map((p) => (
        <path key={`c${p.id}`} d={p.d} stroke="#ffffff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {lanes.map((p) => (
        <path key={p.id} d={p.d} stroke={STATUS_COLOR[p.status]} strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
