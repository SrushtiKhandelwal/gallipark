import type { MetadataRoute } from "next";

// Web app manifest (PRD D9), served at /manifest.webmanifest. Icons come from src/app/icon.tsx.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "GalliPark: free side-lane parking in Nagpur",
    short_name: "GalliPark",
    description: "Find free, legal parking in the side lanes next to Nagpur's busiest streets. Live, in English, Hindi and Marathi.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fafaf7",
    theme_color: "#1f4fd1",
    lang: "en-IN",
    categories: ["navigation", "travel", "utilities"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Sitabuldi", url: "/area/sitabuldi", icons: [{ src: "/icon/192", sizes: "192x192" }] },
      { name: "Dharampeth", url: "/area/dharampeth", icons: [{ src: "/icon/192", sizes: "192x192" }] },
      { name: "Sadar", url: "/area/sadar", icons: [{ src: "/icon/192", sizes: "192x192" }] },
    ],
  };
}
