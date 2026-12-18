# GalliPark — Product Requirements Document

**Team:** Fables · **Event:** Junction 2027 (Advantage Vidarbha 2027), Round 1 · **Problem:** 1 — Hidden Parking in Nagpur's Side Lanes
**Round 1 deadline:** 19 December 2026, 5:00 PM IST · **Status:** Draft for team review · **Last updated:** 18 December 2026

> *"Nagpur doesn't lack parking. Its parking is hidden in the galli."*

---

## 1. Problem, in one paragraph

At peak hours, vehicles crowd the kerb on main streets around **Sitabuldi, Dharampeth and Sadar**, narrowing the carriageway and choking traffic. A few metres away, the side lanes (gallis) that join these streets often have legal, safe, empty space. Drivers don't use it because they **can't find it, can't tell if it's free, and don't trust it**. The parking exists; what's missing is the information.

## 2. Goal and how we'll know it's working

**Goal:** move parking demand off the main street and into nearby side lanes by making that space *visible, current and trustworthy*. The approach has to work for everyone, with no expensive hardware.

| Metric | What it shows | How GalliPark measures it |
|---|---|---|
| **Main-street spillover** (vehicles parked on the main street at peak) | The congestion outcome NMC cares about | Spot counts by Lane Mitras and traffic police in the dashboard; later from CCTV counts |
| **Side-lane utilisation %** | The hidden supply is being used | Check-ins and reports ÷ capacity per lane, per hour |
| **Search time** (search → parked) | The driver's pain | Timestamp of the search, then "I parked here" |
| **Report freshness** (median age of the latest report) | The data can be trusted | Computed per zone |
| **Repeat users and reports per day** | Adoption | Anonymous device ID counts |
| **Diversion rate** | Behaviour change | Share of searches that end in a side-lane check-in |

The NMC dashboard shows all of these, with a **before/after pilot comparison**.

## 3. Users

| Persona | Need | Constraint |
|---|---|---|
| **Car driver** (e.g. a shopper going to Sitabuldi) | "Where can I legally park near X, right now?" | Driving, so it has to be one tap or voice |
| **Two-wheeler rider** | Same need; 2W spaces differ from 4W | Speed |
| **Low-tech user** (elderly, first-time smartphone user) | Simple, in their own language | Hindi/Marathi, big buttons, voice |
| **Shopkeeper / resident ("Lane Mitra")** | Customers, and gates kept clear | 5 seconds per update |
| **NMC / Traffic Police officer** | Less congestion, enforcement data, rollout decisions | Needs evidence and a map, not an app to babysit |

## 4. Solution overview

GalliPark is a **mobile web app (PWA)**: open a link or scan a QR code, nothing to install. It has four parts:

1. **Find:** a driver says or types where they're going. GalliPark shows nearby legal side-lane zones ranked by **walking time and availability**, each with a trust signal.
2. **Report:** anyone can update a lane in one tap (**Free / Filling / Full**). QR signs at lane entrances and shopkeeper "Lane Mitras" keep the data fresh without sensors.
3. **Guide:** one tap opens navigation. A **chowk signboard mode** turns any cheap TV or LED display into a live "Free parking → 2 min walk" sign.
4. **Manage:** NMC and Traffic Police get a dashboard to approve lanes, set rules, see utilisation and spillover, and get recommendations.

**Availability engine (the core logic):** each zone's status blends three inputs:
- recent reports, weighted by reporter trust and decaying with age (half-life about 15 minutes)
- live check-ins and check-outs against capacity
- a time-of-day **prediction** from past patterns, used when reports are stale

The output is a status, an estimated number of free spots and a confidence level, so the app never claims certainty it doesn't have.

**Design principles (same rules as our Klyve project):** light, clean, minimal and premium. Generous whitespace, large clear type, hairline borders, one sparing accent colour plus the free/filling/full status colours. No dark theme, glowing gradient blobs, glassmorphism, pill badges, icons inside tinted boxes, or grids of identical bordered boxes. It has to read in sunlight on a phone.

## 5. Features and priorities

Priorities: **P0** = must ship in the Round 1 deployed demo (19 Dec, 5 PM). **P1** = ship if time allows before the deadline. **P2** = roadmap for the Metro Buildathon (25 Dec) and the Grand Finale (9–10 Jan).

### 5.1 Driver experience
| # | Feature | Pri |
|---|---|---|
| D1 | Area or destination search (Sitabuldi, Dharampeth, Sadar, plus landmarks such as Variety Square and Zero Mile) | P0 |
| D2 | Map and list of side-lane zones, colour-coded (green free / amber filling / red full / grey unknown), sorted by walking time | P0 |
| D3 | Zone card: estimated free spots, capacity, 2W/4W, legal hours, free or paid, "updated X min ago", confidence, Lane Mitra badge, safety notes (lit at night, watched) | P0 |
| D4 | **Navigate** button (Google Maps / OSM deep link) | P0 |
| D5 | **"I parked here" / "I left"** check-in and check-out, which updates occupancy and measures search time | P0 |
| D6 | Filter for 2-wheeler or 4-wheeler | P0 |
| D7 | "Near me" using GPS | P1 |
| D8 | Predicted availability for "arriving in 20 min" | P1 |
| D9 | Saved places, PWA install, offline shell | P2 |

### 5.2 Language and accessibility (key differentiator)
| # | Feature | Pri |
|---|---|---|
| L1 | Full UI in **English / हिंदी / मराठी**, switchable in one tap | P0 |
| L2 | **Voice search** ("सीताबर्डी के पास पार्किंग", "Dharampeth madhe parking") through **Sarvam Saaras v4** speech-to-text, with Nagpur place names as key terms; falls back to the browser's speech recognition | P0 |
| L3 | **Spoken answer** ("Lane 3 behind Variety Square has 6 free spots, 2 minutes' walk") through **Sarvam Bulbul** text-to-speech | P1 |
| L4 | **Easy mode**: giant buttons, three choices, voice first | P1 |
| L5 | High contrast and large type, readable in sunlight | P1 |

### 5.3 Crowdsourced supply (start small, no hardware)
| # | Feature | Pri |
|---|---|---|
| S1 | One-tap report **Free / Filling / Full**, no login (anonymous device ID, rate-limited) | P0 |
| S2 | **QR lane signs**: a printable A4 sign for each lane; scanning it opens that lane's report and check-in page | P0 |
| S3 | **Lane Mitra mode** for shopkeepers and residents: a +/− spot counter, a verified badge and higher trust weight | P1 |
| S4 | Trust and anti-spam: reporter reputation, conflict detection, decay, rate limits | P1 (basic version in P0) |
| S5 | Resident flag ("blocking my gate", "no parking here") routed to NMC review | P1 |
| S6 | Lane Mitra leaderboard and recognition (e.g. NMC certificate, shop listing boost) | P2 |

### 5.4 City dashboard (NMC / Traffic Police)
| # | Feature | Pri |
|---|---|---|
| N1 | KPI tiles: side-lane utilisation, spillover count, average search time, report freshness, diversion rate | P0 |
| N2 | Zone map with occupancy heat and per-zone details | P0 |
| N3 | Hourly charts (occupancy vs capacity; main street vs side lanes) and a **before/after pilot** comparison | P0 |
| N4 | Zone management: add or approve a lane on the map, set capacity, hours, 2W/4W, free or paid | P1 |
| N5 | Auto recommendations ("Sitabuldi Main Rd peaks at 6–8 PM; 3 lanes under 30% used → add signage at Munje Chowk") | P1 |
| N6 | Spillover spot-count entry for officers | P1 |
| N7 | Data export (CSV) for NMC planning | P2 |

### 5.5 Reach beyond the app
| # | Feature | Pri |
|---|---|---|
| R1 | **Chowk signboard mode** (`/sign/[area]`): full-screen live display for a cheap TV or LED panel at junctions | P1 |
| R2 | **WhatsApp/SMS bot demo**: a simulated chat where "PARK SITABULDI" returns the top 3 lanes (real WhatsApp Business API later) | P1 |
| R3 | Integration with Nagpur Smart City CCTV and computer-vision counts | P2 |
| R4 | Paid-lane UPI payments and NMC revenue share | P2 |

## 6. Rollout: start small, then grow

| Phase | Scope | Data source | Cost |
|---|---|---|---|
| **0 · Pilot (week 1–4)** | Sitabuldi, Dharampeth, Sadar, about 20–30 lanes | QR signs plus 1–2 Lane Mitras per lane, driver reports | Printing (about ₹50 per sign) |
| **1 · Corridor (month 2–3)** | Main commercial corridors | Plus traffic-police spot counts and chowk signboards | A TV or LED panel per junction |
| **2 · City (month 4+)** | Citywide, multi-ward | Plus Smart City CCTV counts, low-cost sensors only where it pays off | Incremental |
| **3 · Platform** | Paid lanes, events, festivals (e.g. Diksha Bhoomi, Ganesh festival) | UPI payments, event mode | Self-funding through parking fees |

## 7. Technology (verified 18 Dec 2026)

| Layer | Choice | Version | Why |
|---|---|---|---|
| Framework | **Next.js** (App Router) + React + TypeScript | 16.5 / 19.3 | One codebase for the app, API and dashboard; first-class on Vercel |
| Styling | **Tailwind CSS** | 4.3 | Fast, consistent, mobile-first |
| Maps | **MapLibre GL** via **react-map-gl**, tiles from **OpenFreeMap** | 6.22 / 8.1 | Free, no API key, no request limits (confirmed on openfreemap.org) |
| Map data | **OpenStreetMap** (Overpass API) | — | Real Nagpur lanes: 594 road segments already pulled for the 3 areas |
| Database | **Postgres on Neon** (through the Vercel Marketplace) + **Drizzle ORM** | serverless 1.2 / drizzle 0.45 | Relational data (zones, reports, check-ins); free tier; env vars wired in automatically |
| Cache / rate limit (optional) | **Upstash Redis** | 1.41 | Rate-limit reports, cache zone status |
| Voice | **Sarvam AI**: Saaras v4 (speech-to-text, 22 Indic languages, key terms), Bulbul v3 (text-to-speech, hi-IN, mr-IN, en-IN) | — | Best Indian-language voice; ₹1000 free credits; the API key stays on the server |
| i18n | **next-intl** | 4.17 | EN / HI / MR |
| Charts | **Recharts** | 3.11 | Dashboard |
| QR | **qrcode** | 1.5 | Lane signs |
| Validation | **zod** | 4.6 | API inputs |
| Hosting | **Vercel** | — | Live demo URL; deploys from this session |
| Code | **GitHub** (public repo) | — | Required by the submission form |

**Live updates:** clients poll zone status every 15 seconds, which is cheap and reliable on Vercel. Push via SSE is on the P2 list.

### Data model (first version)
- `areas`: id, name (en/hi/mr), centre, main streets
- `zones`: id, area_id, name (en/hi/mr), geometry (lane polyline), capacity_2w, capacity_4w, hours, fee, rules, verified_by_nmc, safety flags, entry point
- `reports`: id, zone_id, status (free / filling / full), source (driver / mitra / qr / officer), device_hash, created_at
- `checkins`: id, zone_id, vehicle_type, device_hash, search_started_at, parked_at, left_at
- `mitras`: id, zone_id, name, phone (hashed), trust
- `spillover_counts`: id, area_id, street, count, counted_at, source
- `searches`: id, area_id, query, lang, voice (yes/no), created_at

### Seed data
- Real lane geometry from OpenStreetMap for Sitabuldi, Dharampeth and Sadar: residential, service and living-street ways that join main roads, filtered to plausible parking lanes.
- About 25 zones with realistic capacities and rules.
- 4 weeks of **synthetic** history (reports, check-ins, spillover counts), clearly labelled as simulated, so the predictions and before/after charts have something to show.

## 8. Pages
| Route | Purpose |
|---|---|
| `/` | Driver home: language, voice and text search, area chips |
| `/area/[slug]` | Map and list of zones with filters |
| `/zone/[id]` | Zone detail: navigate, check in or out, report |
| `/r/[zoneId]` | QR landing page: quick report and check-in |
| `/mitra` | Lane Mitra counter (P1) |
| `/sign/[area]` | Chowk signboard display (P1) |
| `/bot` | WhatsApp/SMS bot simulator (P1) |
| `/nmc` | City dashboard: KPIs, map, charts, zones |
| `/nmc/qr` | Printable QR signs |
| `/about` | Problem, solution, rollout, metrics (for judges) |

## 9. Non-goals for Round 1
- Real payments, real WhatsApp or SMS sending, computer-vision counting, accounts and logins for drivers.
- Coverage outside the three pilot areas.
- Legal verification of each lane: zones are marked "proposed — pending NMC approval" unless the team confirms them.

## 10. Timeline to the 19 December, 5 PM deadline

| When | Milestone |
|---|---|
| 18 Dec (today) | PRD approved; accounts ready (GitHub, Vercel, Neon, Sarvam); project scaffolded; seed data from OSM; driver flow (D1–D6, S1) working locally |
| 18 Dec night | i18n and voice (L1, L2), QR signs (S2), NMC dashboard (N1–N3); **first deploy to Vercel** |
| 19 Dec, by 12 PM | P1 features as time allows; mobile polish; bug bash on the live URL |
| 19 Dec, by 2:30 PM | Record the demo video (about 3 min); upload to YouTube or Drive, open to all |
| 19 Dec, by 4:00 PM | Fill in and **submit** the Polyground form (an hour of buffer before 5 PM) |

## 11. Demo story (about 3 minutes)
1. **The problem** (20 s): Sitabuldi main road jammed, empty galli next door.
2. **Driver** (60 s): an elderly user speaks in Marathi → sees 3 lanes nearby → taps Navigate → "I parked here".
3. **Supply** (30 s): a shopkeeper scans the QR sign and taps "Filling"; the driver's map updates live.
4. **City** (45 s): NMC dashboard: utilisation up, spillover down, search time down, recommendations.
5. **Scale** (25 s): signboard mode, bot, rollout phases, near-zero hardware cost.

## 12. What we need from the team
1. **GitHub**: sign in on this computer (`gh auth login`) or name the account the repo should live under.
2. **Vercel** account or team for deployment, with **Neon Postgres** added from the Vercel Marketplace (this links the database env vars).
3. **Sarvam AI** API key (dashboard.sarvam.ai, ₹1000 free credits) to put in `.env.local` and the Vercel env vars.
4. Local knowledge: real side lanes the team knows are used for parking in the three areas, and any photos.

## 13. Open questions
- ~~**Database:**~~ **Decided 18 Dec: Neon Postgres, attached through the Vercel Marketplace.** Upstash stays optional.
- **Product name:** is "GalliPark" OK?
- **Scope:** should we commit to all P0s and pick P1s as we go, or lock specific P1s now?
