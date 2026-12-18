/*
  GalliPark service worker (PRD D9). Plain JS, no build step; registered by
  src/components/platform/RegisterServiceWorker.tsx.

  Strategy
  - App shell: "/", "/offline", manifest and icons are cached on install.
  - Page navigations: network first; the last good copy of each page is kept, and
    /offline is shown if we have nothing.
  - Lane data (/api/zones*, /api/areas, /api/leaderboard): network first, cached copy when
    offline. Cached JSON gets "_stale": true and "_cachedAt" so the UI can say "last known".
  - Static assets (/_next/static, /icon, fonts, images): cache first (file names are hashed).
  - Never touches POST/PATCH (reports, check-ins, flags) or other APIs (voice, bot, export).

  Bump VERSION when this file's caching rules change; old caches are deleted on activate.
*/
const VERSION = "gp-v1";
const SHELL = `${VERSION}-shell`;
const PAGES = `${VERSION}-pages`;
const API = `${VERSION}-api`;
const STATIC = `${VERSION}-static`;

const SHELL_URLS = ["/", "/offline", "/manifest.webmanifest", "/icon/192", "/icon/512"];
const CACHEABLE_API = [/^\/api\/zones(\/|$|\?)/, /^\/api\/areas(\/|$|\?)/, /^\/api\/leaderboard(\/|$|\?)/];
const MAX_PAGES = 40;
const MAX_API = 80;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      // Cache each URL on its own so one failure doesn't abort the install.
      .then((cache) => Promise.all(SHELL_URLS.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // never cache writes
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // map tiles, Sarvam etc. go straight to network

  // React Server Component payloads (client-side navigation): leave to the network.
  // If they fail, Next falls back to a full page load, which we do handle below.
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (req.mode === "navigate") {
    event.respondWith(networkFirstPage(req));
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    if (CACHEABLE_API.some((re) => re.test(url.pathname))) event.respondWith(networkFirstApi(req));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icon") || url.pathname.startsWith("/apple-icon") || /\.(?:png|svg|ico|woff2?|webp|jpg|mjs)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
  }
});

async function networkFirstPage(req) {
  try {
    const res = await fetch(req);
    if (res.ok && res.type === "basic") {
      const cache = await caches.open(PAGES);
      cache.put(req, res.clone()).then(() => trim(PAGES, MAX_PAGES));
    }
    return res;
  } catch {
    const cached = (await caches.match(req, { ignoreSearch: false })) || (await caches.match(req, { ignoreSearch: true }));
    if (cached) return cached;
    return (await caches.match("/offline")) || new Response("You are offline.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}

async function networkFirstApi(req) {
  const cache = await caches.open(API);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone()).then(() => trim(API, MAX_API));
    return res;
  } catch {
    const cached = await cache.match(req);
    if (!cached) return new Response(JSON.stringify({ error: "offline", _stale: true }), { status: 503, headers: { "content-type": "application/json" } });
    // Mark the body as stale so the UI can show "last known status".
    try {
      const data = await cached.clone().json();
      const cachedAt = cached.headers.get("date");
      const body = data && typeof data === "object" && !Array.isArray(data) ? { ...data, _stale: true, _cachedAt: cachedAt ? new Date(cachedAt).toISOString() : null } : data;
      return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json", "x-gallipark-stale": "1" } });
    } catch {
      return cached;
    }
  }
}

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok && res.type === "basic") {
    const cache = await caches.open(STATIC);
    cache.put(req, res.clone());
  }
  return res;
}

/** Keep a runtime cache from growing forever (oldest entries first). */
async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}
