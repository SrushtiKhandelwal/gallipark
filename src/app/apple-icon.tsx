import { ImageResponse } from "next/og";
import { logoDataUri } from "@/lib/platform/logoSvg";

// iOS home-screen icon (PRD D9). iOS rounds the corners itself, so we draw the full-bleed
// variant on blue.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#1f4fd1" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> */}
        <img src={logoDataUri({ maskable: true })} width={180} height={180} alt="" />
      </div>
    ),
    size,
  );
}
