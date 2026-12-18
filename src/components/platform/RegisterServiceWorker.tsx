"use client";

// Registers public/sw.js (offline shell + last-known lane status). Mount once in the root layout:
//   <RegisterServiceWorker />
//
// When it registers:
//   - production builds on a real host (not localhost / 127.0.0.1), or
//   - anywhere with ?sw=1 in the URL (remembered in localStorage gp.sw so you can test on localhost).
// ?sw=0 unregisters it and clears its caches (handy if a stale cache confuses local testing).
// Dev servers never register by default, so hot reload is never served from a stale cache.

import { useEffect } from "react";

const KEY = "gp.sw";

export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const flag = new URLSearchParams(window.location.search).get("sw");

    if (flag === "0") {
      window.localStorage.removeItem(KEY);
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
      if ("caches" in window) caches.keys().then((keys) => keys.filter((k) => k.startsWith("gp-")).forEach((k) => caches.delete(k)));
      return;
    }
    if (flag === "1") window.localStorage.setItem(KEY, "1");

    const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
    const optedIn = window.localStorage.getItem(KEY) === "1";
    const enabled = optedIn || (process.env.NODE_ENV === "production" && !isLocal);
    if (!enabled) return;

    // Register after load so it never competes with the first paint.
    const register = () => navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
