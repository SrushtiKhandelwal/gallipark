<div align="center">

<img src="docs/readme/07-desktop-frame.png" alt="SpotLens on a computer: the app inside a phone, with a QR code to open it on your own phone" width="100%" />

# SpotLens

**Nagpur's cameras already see the free parking. SpotLens counts it, without sending a single frame of video.**

[**Open the live app →**](https://spotlens-app.vercel.app) &nbsp;·&nbsp; [Camera node](https://spotlens-app.vercel.app/camera) &nbsp;·&nbsp; [City dashboard](https://spotlens-app.vercel.app/nmc) &nbsp;·&nbsp; [How it works](https://spotlens-app.vercel.app/about)

Junction 2027 · Problem 1: *Hidden Parking in Nagpur's Side Lanes* · Team Fables

</div>

---

## The problem, in one minute

On Sitabuldi Main Road, Dharampeth and Sadar, drivers circle the main street looking for parking. They give up and park on the main road itself, and traffic jams up. Yet **a few steps away, the side lanes ("gallis") have legal parking sitting empty.** Nobody knows which lanes have space right now, so nobody goes there.

Apps that ask people to report parking don't fix this, because **people don't tap.** A map with stale data is worse than no map.

## The idea: cameras that count, but never record

Nagpur already has cameras watching these lanes: on shop gates, and on thousands of NMC Smart City poles. SpotLens turns them into **live parking counters**.

1. **A camera already sees the lane.** It can be a shop's gate camera, a Smart City CCTV, or just an old Android phone taped behind a shop shutter.
2. **The counting happens right there, on the device.** A small AI model finds the cars and two-wheelers parked in the lane's parking strip.
3. **Only a number leaves the device.** Every 30 seconds it sends about **72 bytes**, something like `{"cars":4,"twoWheelers":2,"spotsInView":6}`. No video, no photos, no faces, no number plates. There is nothing to store and nothing to leak.
4. **Drivers see the free spots live**, in English, Hindi or Marathi, with voice search and one tap to navigate.

Lanes that don't have a camera yet still work, through shopkeepers ("Lane Mitras"), one-tap reports from drivers, QR signs on the lane and a time-of-day prediction. Cameras are the strongest source, and the rest fill the gaps.

---

## See it working

### 1. Any phone becomes a camera node

Open [`/camera`](https://spotlens-app.vercel.app/camera), pick the lane and point the phone at it. That's the whole setup.

| Set up in 20 seconds | Real phone, live detection | What actually left the phone |
|:---:|:---:|:---:|
| <img src="docs/readme/02-camera-setup.png" width="260" alt="Camera node setup screen" /> | <img src="docs/readme/09-real-phone-detection.png" width="260" alt="A real phone detecting parked cars with boxes drawn around each car" /> | <img src="docs/readme/10-real-phone-what-left.png" width="260" alt="Privacy panel: 72 bytes sent, frames uploaded 0, video sent 0 bytes" /> |
| Pick the area and lane, the camera type, and how many spots it can see. | The middle and right screens are from our own phone, not mock-ups. Cars get boxes; people are blacked out even on this screen. | The exact message sent: 72 bytes. 186 frames analysed, **0 uploaded, 0 bytes of video.** |

You can also mark the **parking strip** by dragging a box on the screen. Then only vehicles parked inside it are counted, and moving traffic on the road is ignored.

### 2. Drivers see free lanes, live

| Home | Every lane on the map | One lane, counted by camera | In Hindi (and Marathi) |
|:---:|:---:|:---:|:---:|
| <img src="docs/readme/01-home.png" width="200" alt="Home page: Nagpur's cameras already see the free spots" /> | <img src="docs/readme/03-area-map.png" width="200" alt="Map of Sitabuldi side lanes coloured green, amber and red, with camera markers" /> | <img src="docs/readme/04-lane-camera.png" width="200" alt="Lane detail showing free spots and Counted by camera" /> | <img src="docs/readme/05-hindi.png" width="200" alt="The area page in Hindi" /> |

- **Green, amber and red** lanes mean free, filling and full. Each one shows **how many spots are free** for a car or a two-wheeler, and how far the walk is.
- Lanes with a camera say **"Camera · live, counted 40 s ago"**. Every lane says honestly where its number comes from: camera, live reports, recent reports, or a prediction.
- **Arriving in 20 minutes?** The forecast sorts lanes by the space expected when you get there.
- **Navigate** opens directions to the lane's entrance in one tap. **"I parked here"** tells the next driver.
- **Speak instead of typing:** "सीताबर्डी में पार्किंग", "धरमपेठ मध्ये पार्किंग" or "parking near Sadar".

### 3. The city sees the whole network, and whether it's working

<img src="docs/readme/06-city-dashboard.png" alt="City dashboard for NMC and Traffic Police: camera network, 0 bytes of video, KPIs and camera list" width="100%" />

The [city dashboard](https://spotlens-app.vercel.app/nmc) is for NMC and the Traffic Police:

- **Camera network:** how many cameras are online, how many lanes they cover, the share of parking spaces under a camera, readings today, the size of one reading, and **0 bytes of video sent or stored**.
- **Every camera node:** its lane, its latest count ("4 cars · 3 bikes"), how full the lane is, a sparkline of recent readings, and when it was last seen.
- **Proof it works**, before and after the pilot launch (see below).
- **Plain-language recommendations**, such as "Put a sign at Variety Square" or "Recruit a Lane Mitra for this lane", plus a printable QR sign for every lane.

---

## How we know it works

The problem statement asks *"show how you would know it is working"*. These are the numbers the dashboard tracks. In the pilot (simulated, see the note below), comparing the 14 days before launch with the 14 days after:

| What we measure | Before | With SpotLens |
|---|---:|---:|
| Cars parked on the main streets at the evening peak (spillover) | 237 | **126** (−47%) |
| Average time to find parking | 7.6 min | **3.5 min** |
| Side-lane spaces actually used | 30% | **60%** |
| Drivers who searched and then parked in a side lane | 59% | **75%** |
| Parking spaces watched by a camera | – | **44%** of pilot spaces |
| Video sent or stored | – | **0 bytes** |

> **Honesty note:** the 30 lanes, their shapes and their landmarks are **real** (from OpenStreetMap). The 12-camera pilot network and its 28 days of history are **simulated**, so judges can see the system running, and they are labelled as simulated everywhere in the app. Any real phone becomes a live camera node in under a minute at [`/camera`](https://spotlens-app.vercel.app/camera).

## Start small, then scale

The problem statement says not to assume expensive hardware. We don't.

| Stage | What runs | Cost per lane |
|---|---|---|
| **Today** | An old Android phone taped behind a shop shutter, running `/camera` in the browser | ₹0 (a phone someone already has) to about ₹3–5k |
| **Next** | The same counting code reads the shop's existing CCTV recorder (DVR); no new camera needed | about ₹0–2k for a small box |
| **City-wide** | NMC's own Smart City CCTV, through an agreement. Counting runs next to the camera, and only numbers cross the network | software only |

Lanes without any camera still work through Lane Mitras, QR signs, driver reports and the prediction, so coverage can grow one lane at a time.

## Built for everyone, not just smartphone experts

- **Three languages:** English, हिंदी and मराठी everywhere, including lane names.
- **Voice search** for people who would rather speak than type.
- **Easy mode:** bigger text and fewer choices.
- **Installs like an app** from the browser (Chrome: *Install app*; iPhone Safari: *Share → Add to Home Screen*). No app store needed.
- **Works on a bad network:** the last known lane data is shown offline.
- **No app at all?**
  - A **QR sign** at each lane opens a one-tap Free / Filling / Full page.
  - An **SMS/WhatsApp-style bot** ([demo](https://spotlens-app.vercel.app/bot)) answers "PARK SADAR".
  - A **big-text signboard** for a TV at the chowk ([demo](https://spotlens-app.vercel.app/sign/sitabuldi)) shows nearby free lanes.
- **On a computer**, the app opens inside a phone frame, so it looks the way drivers see it. A QR code next to it opens it on your own phone.

## Privacy by design

- Frames are analysed **in memory on the device** and thrown away. The server **only accepts JSON smaller than 2 KB**, so it physically cannot receive an image.
- People detected by the camera are **blacked out even on the phone's own preview**.
- Each camera node has its own **secret key**. Only a hash of it is stored, and readings are rate-limited.
- Driver phones are identified only by a **one-way hash**. No accounts, names or phone numbers are needed to use the app.
- This fits the spirit of India's **DPDP Act 2023**: if we don't collect personal data, there is nothing to misuse.

## Try it yourself (2 minutes)

1. Open **https://spotlens-app.vercel.app** and pick **Sitabuldi**. Lanes with a camera icon are counted live.
2. Tap a lane to see *"Counted by camera"*, its free spots and the 3-hour forecast.
3. Open **[/camera](https://spotlens-app.vercel.app/camera)** on a phone and point it at parked cars. On a laptop, choose *Use a photo* and pick any street photo. Watch the boxes appear, press **Send now**, and read exactly what left the device.
4. Open the **[city dashboard](https://spotlens-app.vercel.app/nmc)** and find your camera in the list.
5. Switch to **हिं** or **मरा** at the top, or tap the mic and speak.

## Honest limits

- A camera node counts **vehicles inside the marked strip**. It does not track each individual parking bay.
- Accuracy drops at **night** and when vehicles **overlap heavily**. Lighting and camera angle matter.
- "Spots in view" is set once by the person setting up the node.
- The impact numbers above come from a **simulated** pilot (see the honesty note).

## Team

**Team Fables**, for Junction 2027 (AID Nagpur · Advantage Vidarbha 2027).

---
---

## Technical details

*Everything below is for developers.*

### Architecture

```mermaid
flowchart LR
  subgraph Edge["At the lane (on the device)"]
    CAM["Camera<br/>phone · shop CCTV · city CCTV"] --> DET["MediaPipe EfficientDet-Lite0<br/>in the browser (WASM/GPU)"]
    DET --> MED["Median count over 30 s<br/>inside the parking strip"]
  end
  MED -- "~72-byte JSON + x-camera-key" --> API["Next.js route handlers<br/>(Vercel, sin1)"]
  DRV["Drivers: one-tap reports,<br/>QR, check-ins"] --> API
  MIT["Lane Mitras / officers"] --> API
  API --> DB[("Neon Postgres<br/>Drizzle ORM")]
  DB --> ENG["Availability engine<br/>trust-weighted blend + prediction"]
  ENG --> APP["Driver app (PWA)<br/>EN / हिं / मरा + voice"]
  ENG --> NMC["City dashboard<br/>camera network + KPIs"]
```

### Availability engine (`src/lib/availability.ts`)

Each lane's status is a pure function of its recent inputs:

| Source | Trust weight | Half-life |
|---|---:|---:|
| Camera node reading | **6** | 4 min |
| Traffic officer | 3 | 15 min |
| Lane Mitra (shopkeeper) | 2 | 15 min |
| QR sign tap | 1.2 | 15 min |
| Driver tap | 1 | 15 min |
| Time-of-day prediction | 0.6 (constant) | – |

- Reports older than 180 minutes are ignored.
- **Occupancy:** exact occupancy is used when a source counted (a camera, or a Mitra's counter). Otherwise Free / Filling / Full map to 0.30 / 0.72 / 0.98.
- **Check-ins:** open "I parked here" check-ins act as a floor on occupancy.
- **Reporter reputation:** driver and QR reports from phones that usually disagree with others are down-weighted (0.5×–1.5×, `src/lib/platform/trust.ts`).
- **Status thresholds:** below 0.6 is *free*, below 0.9 is *filling*, otherwise *full*.
- **Basis** is `camera` (a camera reading under 5 min old), `live`, `mixed` or `predicted`. It is shown to the driver as-is.
- **Camera occupancy** is `(cars + 0.35 × twoWheelers) / spotsInView`.

### Camera node (`src/app/camera`, `src/components/camera`, `src/lib/camera`)

- **Detector:** `@mediapipe/tasks-vision` ObjectDetector with EfficientDet-Lite0 (float16). It uses the GPU delegate, falls back to CPU, and runs 2–4 detections per second.
- **Classes:** car, truck and bus count as cars; motorcycle and bicycle count as two-wheelers; person is only used for privacy masking.
- **Strip test:** a detection counts if the bottom-centre of its box is inside the user-drawn strip.
- **Sending:** every 30 s, the **median** of the window is sent. 429 responses back off, and a 401 asks for re-registration.
- **Inputs:** rear camera (`getUserMedia`, needs HTTPS), a video file or a photo.

### Data model (`src/db/schema.ts`, migrations in `drizzle/`)

| Table | What it holds |
|---|---|
| `areas` | Sitabuldi, Dharampeth, Sadar, plus their main streets |
| `zones` | 30 real side lanes: OSM geometry, entry point, 2W/4W capacity, hours, fee, rules |
| `reports` | One-tap and counted reports from every source, including `camera` |
| `cameras` | Camera nodes: lane, kind (`phone` / `shop` / `city`), host, spots in view, key hash, last seen |
| `camera_readings` | Numbers only: cars, two-wheelers, occupancy, confidence, frames analysed, payload bytes |
| `checkins` | "I parked here" / "I left", which also gives search time |
| `mitras`, `flags`, `spillover_counts`, `searches` | Lane stewards, resident flags, main-street counts, adoption metrics |

### API

| Method & path | Purpose |
|---|---|
| `GET /api/areas`, `GET /api/zones?area=&vehicle=`, `GET /api/zones/:id` | Live availability |
| `GET /api/zones/:id/forecast` | Next 3 hours |
| `POST /api/reports` | Free / Filling / Full or an exact free-spot count |
| `POST /api/checkins`, `POST /api/checkins/:id/leave` | Parked / left |
| `GET /api/cameras` | All camera nodes plus network stats |
| `POST /api/cameras` | Register a node (returns its secret key once) |
| `POST /api/cameras/:id/readings` | **The only thing a node ever sends**: counts, at most 2 KB, header `x-camera-key` |
| `GET /api/cameras/:id` | Last 60 readings |
| `GET /api/nmc/overview`, `/api/nmc/spillover`, `/api/nmc/zones/:id` | City dashboard |
| `POST /api/bot` | SMS/WhatsApp-style text bot |
| `POST /api/voice/stt`, `/api/voice/tts` | Sarvam speech (falls back to browser speech) |
| `GET /api/export/zones.csv`, `/api/export/reports.csv` | Open data export |

### Stack

- **Framework:** Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4.
- **Database:** Neon Postgres (Singapore) with Drizzle ORM and drizzle-kit migrations.
- **Maps:** MapLibre GL 6 with OpenFreeMap tiles. No API key and no per-request cost.
- **On-device vision:** MediaPipe Tasks Vision (EfficientDet-Lite0).
- **Speech:** Sarvam AI (Saaras speech-to-text, Bulbul text-to-speech) for Indian languages, with a Web Speech API fallback.
- **Charts:** Recharts. **Validation:** Zod. **QR signs:** `qrcode`.
- **PWA:** web manifest plus a service worker (`public/sw.js`) for install and offline lane data.
- **Hosting:** Vercel, functions in `sin1`. Every push to `main` of the connected repository deploys to production.
- **Demo video:** made in code with Remotion (`video/`).

### Run it locally

You need Node 22, pnpm 10 and a Postgres database (a free Neon database works).

```bash
pnpm install
# .env.local
#   DATABASE_URL=postgres://...          (required)
#   SARVAM_API_KEY=...                   (optional; voice falls back to the browser)
pnpm db:migrate     # create tables
pnpm db:seed        # 3 areas, 30 real lanes, 12 simulated cameras, 28 days of simulated history (WIPES data)
pnpm dev            # http://localhost:3000
```

Other scripts: `pnpm build`, `pnpm lint`, `pnpm db:check`, `pnpm db:studio`.

The camera needs HTTPS (or `localhost`). On a phone over your local Wi-Fi, use the *photo* or *video file* option, or the deployed site.

### Project layout

```
src/
  app/                 pages (App Router) and api/ route handlers
    camera/            camera node
    area/ zone/ r/     driver pages, QR landing
    nmc/               city dashboard and printable QR signs
    about/ bot/ mitra/ sign/ offline/
  components/
    camera/            live view, overlay, privacy panel
    driver/ map/ nmc/ reach/ voice/ platform/ ui/ brand/
  lib/
    availability.ts    the engine (pure functions)
    camera/            detector + counting helpers (client)
    server/            DB queries, cameras, NMC metrics
    i18n/messages/     en / hi / mr strings per feature
  db/schema.ts         Drizzle schema
scripts/seed.ts        real OSM lanes + simulated pilot
data/                  OpenStreetMap extracts (161 candidate lanes, 169 landmarks)
docs/                  design system, README screenshots
video/                 Remotion source for the demo video
```

More detail: [`PRD.md`](PRD.md) (product requirements), [`docs/DESIGN.md`](docs/DESIGN.md) (design system), [`HANDOFF.md`](HANDOFF.md) (developer handoff).
