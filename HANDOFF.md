# SpotLens: handover notes (for Suyash)

Read PRD.md for the "what and why", and docs/DESIGN.md for the look. This file is the "how".

## Run it locally

You need Node 22+ and pnpm 10+.

```powershell
pnpm install
```

Create `.env.local` in the project root and ask Srushti for the values. Never commit this file; it's already git-ignored.

```
DATABASE_URL=...            # Neon pooled URL (Vercel → Storage → gallipark-db → .env.local tab)
DATABASE_URL_UNPOOLED=...   # Neon direct URL (used by migrations)
SARVAM_API_KEY=...          # optional; without it voice falls back to the browser
```

```powershell
pnpm dev
```

Then open http://localhost:3000.

## Useful scripts

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm build` | Dev server / production build (both copy the MapLibre worker into `public/` first) |
| `pnpm exec tsc --noEmit` | Type check |
| `pnpm lint` | ESLint |
| `pnpm db:check` | Test the database connection and list tables |
| `pnpm db:generate` → `pnpm db:migrate` | After changing `src/db/schema.ts`: create, then apply, a migration |
| `pnpm db:seed` | **Wipes everything** and re-creates the 30 lanes plus 28 days of simulated history. Run it the morning of a demo so the "pilot" looks recent. |
| `pnpm -s tsx scripts/localize-names.ts` | Re-applies the Hindi and Marathi lane names (seed already does this) |
| `pnpm -s tsx scripts/list-zones.ts` | Print all lanes |

## The headline: camera nodes (added 19 Dec)

SpotLens's main pitch is that **cameras count the parking, on the device, and only numbers are sent**.
- `/camera`: any phone becomes a camera node. Pick a lane, mark the parking strip, and the phone detects cars and two-wheelers in the browser (MediaPipe EfficientDet-Lite0). Every 30 s it posts the median counts to `POST /api/cameras/:id/readings` with its `x-camera-key`. The body is under 2 KB and contains no image.
- DB: the `cameras` and `camera_readings` tables (migration 0004). Each reading is also saved as a `reports` row with `source = "camera"`, so the engine, exports and dashboard all see it.
- Engine (`src/lib/availability.ts`): camera trust 6×, half-life 4 min. A lane with a camera reading under 5 min old gets `basis: "camera"`.
- `src/lib/server/cameras.ts` holds the queries plus `keepSimulatedCamerasAlive()`. The 12 seeded pilot cameras are `simulated=true` and get a fresh reading whenever the app is used and their last one is over a minute old. Real nodes are never touched.
- APIs: `GET /api/cameras` (list + stats), `POST /api/cameras` (register; returns the key once), `GET /api/cameras/:id` (last 60 readings).

## Every page

| URL | Who it's for |
|---|---|
| `/` | Home: the camera story + driver search, voice, Near me, areas |
| `/camera` | Camera node (the headline demo) |
| `/area/sitabuldi` (also `dharampeth`, `sadar`) | Map and list of lanes, lane panel, Navigate, I parked here, Free/Filling/Full |
| `/zone/1` | Full page for one lane (shareable) |
| `/r/1` | What the QR sign at a lane opens: huge one-tap report buttons |
| `/mitra` | Lane Mitra (shopkeeper) counter |
| `/sign/sitabuldi` | Full-screen chowk signboard for a TV |
| `/bot` | SMS/WhatsApp bot demo |
| `/nmc` | NMC & Traffic Police dashboard |
| `/nmc/qr` | Printable A4 QR sign for every lane |
| `/about` | How it works (for judges) |
| `/offline` | Offline page (PWA) |

Any page takes `?lang=hi` or `?lang=mr`.

## How the code is organised

```
src/
  app/                 pages (App Router) + api/ route handlers
  components/
    ui/                shared primitives (Button, StatusMark, SiteHeader, Logo, LanguageSwitcher)
    brand/             brand illustrations
    map/ZoneMap.tsx    the one map component (MapLibre + OpenFreeMap tiles, no API key)
    driver/ nmc/ reach/ voice/ platform/   feature components
  db/schema.ts         Drizzle schema (Neon Postgres)
  lib/
    availability.ts    THE engine: reports × trust × freshness + check-ins + time-of-day prediction
    server/queries.ts  getZonesWithAvailability() etc. (server only)
    server/nmc.ts      dashboard numbers
    i18n/              LanguageProvider + messages/{common,driver,nmc,reach,platform}.ts (en/hi/mr)
    reach/             Sarvam voice, bot logic, signboard helpers
    useLive.ts         poll a JSON API every 15 s
scripts/               seed, names, checks
data/                  OpenStreetMap lanes + landmarks (and the Python scripts that fetched them)
```

## Things to know before changing code

- **Next.js 16 is different.** `cacheComponents` is on. A server component that reads the DB, params, cookies or `Date.now()` must sit inside `<Suspense>`, or the build fails. GET route handlers that query the DB call `await connection()` first. The docs are in `node_modules/next/dist/docs/`; read them, because older Next.js knowledge is often wrong here.
- **How pages work:** pages are thin server shells. The UI is client components that call our JSON APIs through `useLive` (refreshing every 15 s).
- **Translations:** every user-facing string goes in `src/lib/i18n/messages/*.ts` with **en, hi and mr**. Marathi is not Hindi.
- **Simulated data:** all simulated rows have `simulated = true`, and the UI says so. Keep it honest.
- **Voice:** it uses Sarvam (Saaras v4 speech-to-text, Bulbul v3 voice) when `SARVAM_API_KEY` works, and the browser's speech APIs otherwise. `/api/voice/status` tells you which is in use. **The current key is invalid**, so a new one must be generated at dashboard.sarvam.ai.
- **Design rules:** light only, minimal and premium. No dark sections, glows, glass, pill badges, icons in tinted boxes, or grids of identical boxed cards. See docs/DESIGN.md.

## Deployment

- **Live:** https://spotlens-app.vercel.app (also https://gallipark.vercel.app). On a computer, driver pages open inside a phone frame (`src/components/platform/DesktopFrame.tsx`); /nmc and /sign stay full width; add `?frame=0` to any URL to skip the frame. The Vercel project is connected to GitHub, so **every push to `main` redeploys production automatically** (about 1 minute). Installed phone apps pick up the new version on next open. Check builds at vercel.com → gallipark → Deployments.
- **Vercel:** project `gallipark` (team "srushti-khandelwals-projects"), functions in Singapore (sin1). Neon is attached through the Vercel Marketplace, so `DATABASE_URL` is set in every environment. `SARVAM_API_KEY` must be added in Vercel → Settings → Environment Variables when we have a valid one.
- **Protection:** Vercel login protection is OFF so judges can open the link. Keep it off.

## Known gaps / good next steps

- Sarvam: plug in a valid key and test real speech end to end (Chrome/Edge, mic permission).
- Already in the engine: Lane Mitra exact counts (`/api/reports` takes `freeSpots` + `vehicle` and stores `reports.occupancy`), and reporter reputation (driver/QR reports from phones that often disagree with others count 0.5–1.5×, see `src/lib/platform/trust.ts` and `queries.ts`).
- The diversion KPI is an approximation (same phone searches then checks in the same day).
- Real WhatsApp Business / SMS gateway behind `/api/bot`.
- CCTV counts (PRD R3) and UPI for paid lanes (R4) are only ideas so far.
