import { FULL_STRIP, type Detection, type Strip } from "@/lib/camera/counting";

export type OverlayLabels = { car: string; bike: string; person: string; strip: string };

/** Colours tuned to read on the dark video frame. */
export const OVERLAY = {
  car: "#5b84ff",
  bike: "#b9cbff",
  ignored: "#a8a29e",
  person: "#18181b",
};

function isFull(s: Strip) {
  return s.x <= 0.001 && s.y <= 0.001 && s.w >= 0.999 && s.h >= 0.999;
}

/** Draw the parking strip, vehicle boxes and privacy blocks onto the overlay canvas (CSS px, already DPR-scaled). */
export function drawOverlay(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  dets: Detection[],
  strip: Strip,
  editing: boolean,
  labels: OverlayLabels,
) {
  ctx.clearRect(0, 0, W, H);
  const font = "600 12px ui-sans-serif, system-ui, sans-serif";

  // Parking strip: dim everything outside it.
  const s = strip ?? FULL_STRIP;
  if (!isFull(s) || editing) {
    const sx = s.x * W;
    const sy = s.y * H;
    const sw = s.w * W;
    const sh = s.h * H;
    ctx.fillStyle = "rgba(10,10,12,0.5)";
    ctx.fillRect(0, 0, W, sy);
    ctx.fillRect(0, sy + sh, W, H - sy - sh);
    ctx.fillRect(0, sy, sx, sh);
    ctx.fillRect(sx + sw, sy, W - sx - sw, sh);
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.strokeRect(sx + 1, sy + 1, Math.max(0, sw - 2), Math.max(0, sh - 2));
    ctx.restore();
    ctx.font = font;
    const tw = ctx.measureText(labels.strip).width;
    const ly = sy > 22 ? sy - 22 : sy + 4;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sx, ly, tw + 12, 18);
    ctx.fillStyle = "#18181b";
    ctx.textBaseline = "middle";
    ctx.fillText(labels.strip, sx + 6, ly + 9.5);
  }

  // Vehicles.
  for (const d of dets) {
    if (d.kind === "person") continue;
    const x = d.x * W;
    const y = d.y * H;
    const w = d.w * W;
    const h = d.h * H;
    if (!d.counted) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = OVERLAY.ignored;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
      continue;
    }
    const color = d.kind === "car" ? OVERLAY.car : OVERLAY.bike;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, w, h);
    // The point that decides "in the strip": middle of the bottom edge.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h, 4, 0, Math.PI * 2);
    ctx.fill();
    const text = `${d.kind === "car" ? labels.car : labels.bike} ${Math.round(d.score * 100)}%`;
    ctx.font = font;
    const tw = ctx.measureText(text).width;
    const ly = y > 20 ? y - 20 : y;
    ctx.fillRect(x - 1.25, ly, tw + 12, 20);
    ctx.fillStyle = d.kind === "car" ? "#ffffff" : "#17399a";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 5, ly + 10.5);
  }

  // People last, so they are always covered. Solid block, a little larger than the box.
  for (const d of dets) {
    if (d.kind !== "person") continue;
    const padX = d.w * W * 0.08;
    const padY = d.h * H * 0.05;
    const x = d.x * W - padX;
    const y = d.y * H - padY;
    const w = d.w * W + padX * 2;
    const h = d.h * H + padY * 2;
    ctx.fillStyle = OVERLAY.person;
    ctx.fillRect(x, y, w, h);
    if (w > 54 && h > 24) {
      ctx.font = font;
      ctx.fillStyle = "#d6d3d1";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labels.person, x + w / 2, y + h / 2);
      ctx.textAlign = "start";
    }
  }
}
