import { ImageResponse } from "next/og";
import { logoDataUri } from "@/lib/platform/logoSvg";

// App icons generated from the logo mark (PRD D9). Served at /icon/<id>:
//   /icon/32 (browser tab), /icon/192 and /icon/512 (PWA manifest), /icon/maskable (Android adaptive)
// Static: rendered once at build time.

export function generateImageMetadata() {
  return [
    { id: "32", size: { width: 32, height: 32 }, contentType: "image/png" },
    { id: "192", size: { width: 192, height: 192 }, contentType: "image/png" },
    { id: "512", size: { width: 512, height: 512 }, contentType: "image/png" },
    { id: "maskable", size: { width: 512, height: 512 }, contentType: "image/png" },
  ];
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const key = String(await id);
  const px = key === "32" ? 32 : key === "192" ? 192 : 512;
  const maskable = key === "maskable";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> */}
        <img src={logoDataUri({ maskable })} width={px} height={px} alt="" />
      </div>
    ),
    { width: px, height: px },
  );
}
