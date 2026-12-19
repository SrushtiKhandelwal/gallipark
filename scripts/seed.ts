// Seeds GalliPark: 3 pilot areas, ~30 real side-lane zones (OpenStreetMap geometry,
// named after real landmarks), Lane Mitras, and 28 days of SIMULATED pilot history
// (every generated report/check-in/count is flagged simulated = true).
// Run: pnpm db:seed   (wipes and re-creates all data)
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { sql } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { predictedOccupancy, istHour } from "../src/lib/availability";
import { localizedZoneNames } from "./names";

config({ path: ".env.local", quiet: true });
const db = drizzle(neon(process.env.DATABASE_URL!), { schema });

// ---------- deterministic randomness ----------
let seed = 20271225;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const between = (a: number, b: number) => a + rand() * (b - a);

// ---------- static data ----------
type Candidate = {
  osm_id: number; area: string; name: string | null; highway: string; length_m: number; lit: string | null;
  joins_main_road: string; entry: [number, number]; dist_to_area_centre_m: number; geometry: [number, number][];
};
type Landmark = { name: string; kind: string; lat: number; lon: number };

const candidates: Candidate[] = JSON.parse(readFileSync("data/candidate_lanes.json", "utf8"));
const landmarks: Landmark[] = JSON.parse(readFileSync("data/landmarks_raw.json", "utf8"));

const AREAS = [
  { id: "sitabuldi", nameEn: "Sitabuldi", nameHi: "सीताबर्डी", nameMr: "सीताबर्डी", lat: 21.1445, lng: 79.086,
    mainStreets: ["Sitabuldi Main Road", "Variety Square – Jhansi Rani Square"] },
  { id: "dharampeth", nameEn: "Dharampeth", nameHi: "धरमपेठ", nameMr: "धरमपेठ", lat: 21.1395, lng: 79.064,
    mainStreets: ["West High Court Road", "North Ambazari Road"] },
  { id: "sadar", nameEn: "Sadar", nameHi: "सदर", nameMr: "सदर", lat: 21.162, lng: 79.079,
    mainStreets: ["Mount Road", "Samullah Khan Road"] },
];
const PER_AREA = 10;

function dist(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const mid = (g: [number, number][]) => ({ lng: g[Math.floor(g.length / 2)][0], lat: g[Math.floor(g.length / 2)][1] });

// Landmarks people navigate by: squares/junctions first, then well-known places.
const KIND_RANK = (k: string) => (k.startsWith("junction") ? 0 : /historic|tourism|railway/.test(k) ? 1 : /amenity=(place_of_worship|school|college|hospital|cinema|bank)/.test(k) ? 2 : 3);
function nearestLandmark(p: { lat: number; lng: number }, used: Set<string>) {
  const scored = landmarks
    .map((l) => ({ l, d: dist(p, { lat: l.lat, lng: l.lon }) }))
    .filter((x) => x.d < 400 && x.l.name.length < 32)
    .sort((a, b) => KIND_RANK(a.l.kind) - KIND_RANK(b.l.kind) || a.d - b.d);
  const fresh = scored.find((x) => !used.has(x.l.name));
  const name = (fresh ?? scored[0])?.l.name ?? null;
  if (name) used.add(name);
  return name;
}
const titleCase = (s: string) => (s === s.toLowerCase() ? s.replace(/\b\w/g, (c) => c.toUpperCase()) : s);

// ---------- pick zones ----------
type ZoneSeed = typeof schema.zones.$inferInsert & { areaIdx: number };
const zoneSeeds: ZoneSeed[] = [];
AREAS.forEach((area, areaIdx) => {
  const pool = candidates
    .filter((c) => c.area === area.id && c.length_m >= 50 && c.length_m <= 380 && c.highway !== "service")
    .sort((a, b) => (b.name ? 1 : 0) - (a.name ? 1 : 0) || a.dist_to_area_centre_m - b.dist_to_area_centre_m);
  const chosen: Candidate[] = [];
  for (const c of pool) {
    if (chosen.length >= PER_AREA) break;
    if (chosen.some((o) => dist(mid(o.geometry), mid(c.geometry)) < 90)) continue;
    chosen.push(c);
  }
  const usedNames = new Map<string, number>();
  const usedLandmarks = new Set<string>();
  chosen.forEach((c, i) => {
    const m = mid(c.geometry);
    const lm = nearestLandmark(m, usedLandmarks);
    if (c.name) c.name = titleCase(c.name);
    let base = c.name ?? (lm ? `Lane near ${lm}` : `${area.nameEn} Lane ${i + 1}`);
    const n = (usedNames.get(base) ?? 0) + 1;
    usedNames.set(base, n);
    if (n > 1) base = `${base} (${n})`;
    const suffix = n > 1 ? ` (${n})` : "";
    const loc = localizedZoneNames(c.name, lm);
    const hiBase = loc?.hi ?? `${area.nameHi} गली ${i + 1}`;
    const mrBase = loc?.mr ?? `${area.nameMr} गल्ली ${i + 1}`;
    const cap4 = Math.max(3, Math.floor((c.length_m * 0.55) / 5.5));
    const cap2 = Math.max(8, Math.floor(c.length_m * 0.25));
    const paid = i % 5 === 3;
    zoneSeeds.push({
      areaIdx,
      areaId: area.id,
      osmId: String(c.osm_id),
      nameEn: base,
      nameHi: hiBase + suffix,
      nameMr: mrBase + suffix,
      landmark: lm,
      geometry: c.geometry,
      entryLat: c.entry[0],
      entryLng: c.entry[1],
      joinsMainRoad: c.joins_main_road === "Main road" ? area.mainStreets[0] : c.joins_main_road,
      lengthM: c.length_m,
      distToCentreM: c.dist_to_area_centre_m,
      capacity2w: cap2,
      capacity4w: cap4,
      hours: i % 4 === 1 ? "10:00-21:00" : "08:00-22:00",
      feePerHour: paid ? 10 : 0,
      rules: paid ? "Pay-and-park pilot. Park on one side only; keep gates and corners clear." : "Park on one side only; keep gates and corners clear.",
      verifiedByNmc: i % 5 < 2,
      lit: c.lit === "yes" || i % 3 !== 2,
      watched: i % 3 === 0,
    });
  });
});

// ---------- history generation ----------
const DAY = 86400000;
const now = new Date();
// Day boundaries at UTC midnight, so `t + (istHour - 5.5) h` lands on the intended IST clock hour.
const todayUtc = Math.floor(now.getTime() / DAY) * DAY;
const start = new Date(todayUtc - 28 * DAY);
const launch = new Date(todayUtc - 14 * DAY); // pilot launch: before = baseline survey, after = GalliPark live

async function insertChunks<T extends Record<string, unknown>>(table: Parameters<typeof db.insert>[0], rows: T[], size = 400) {
  for (let i = 0; i < rows.length; i += size) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.insert(table).values(rows.slice(i, i + size) as any);
  }
}

async function main() {
  console.log("wiping…");
  await db.execute(sql`truncate table camera_readings, cameras, searches, spillover_counts, checkins, reports, mitras, zones, areas restart identity cascade`);

  await db.insert(schema.areas).values(AREAS);
  const inserted = await db.insert(schema.zones).values(zoneSeeds.map(({ areaIdx: _i, ...z }) => z)).returning({ id: schema.zones.id, areaId: schema.zones.areaId, capacity4w: schema.zones.capacity4w, capacity2w: schema.zones.capacity2w, distToCentreM: schema.zones.distToCentreM, landmark: schema.zones.landmark });
  console.log("zones:", inserted.length);

  // Lane Mitras: shopkeepers on a third of the lanes.
  const shopNames = landmarks.filter((l) => l.kind.startsWith("shop") || /amenity=(restaurant|cafe|pharmacy)/.test(l.kind)).map((l) => l.name);
  const mitraNames = ["Ramesh Bhoyar", "Sunita Kale", "Imran Sheikh", "Prakash Wankhede", "Meena Joshi", "Anil Gupta", "Farhan Qureshi", "Kavita Deshmukh", "Sanjay Thakre", "Rekha Bawankar"];
  const mitras = inserted.filter((_, i) => i % 3 === 0).map((z, i) => ({ zoneId: z.id, name: mitraNames[i % mitraNames.length], shopName: shopNames.length ? pick(shopNames) : null, trust: 2 }));
  await db.insert(schema.mitras).values(mitras);
  const mitraZones = new Set(mitras.map((m) => m.zoneId));

  const reports: (typeof schema.reports.$inferInsert)[] = [];
  const checkins: (typeof schema.checkins.$inferInsert)[] = [];
  const searches: (typeof schema.searches.$inferInsert)[] = [];
  const spill: (typeof schema.spilloverCounts.$inferInsert)[] = [];

  for (let t = start.getTime(); t < now.getTime(); t += DAY) {
    const dayStart = new Date(t);
    const after = dayStart >= launch;
    const daysSinceLaunch = Math.max(0, (t - launch.getTime()) / DAY);
    const adoption = after ? Math.min(0.45, 0.12 + daysSinceLaunch * 0.025) : 0;

    // Main-street spillover counts at the two peaks (officer survey), per main street.
    for (const area of AREAS) {
      for (const street of area.mainStreets) {
        for (const hour of [12, 19]) {
          const when = new Date(t + ((hour - 5.5) * 3600000 + between(-20, 20) * 60000)); // IST hour -> UTC
          if (when > now) continue;
          const baseline = hour === 19 ? between(34, 44) : between(24, 32);
          const reduction = after ? Math.min(0.42, 0.08 + daysSinceLaunch * 0.026) : 0;
          spill.push({ areaId: area.id, street, count: Math.round(baseline * (1 - reduction)), source: "officer", simulated: true, countedAt: when });
        }
      }
    }

    for (const z of inserted) {
      const zoneRef = { id: z.id, distToMainM: z.distToCentreM };
      if (!after) {
        // Baseline survey: officers noted side-lane occupancy twice a day. Lanes were under-used.
        for (const hour of [12, 19]) {
          const when = new Date(t + (hour - 5.5) * 3600000);
          const occ = predictedOccupancy(zoneRef, when) * 0.55;
          reports.push({ zoneId: z.id, status: occ < 0.6 ? "free" : occ < 0.9 ? "filling" : "full", source: "officer", deviceHash: "survey", simulated: true, createdAt: when });
        }
        continue;
      }
      // After launch: drivers, QR scans and Mitras report through the day.
      const nReports = Math.round(between(6, 14) * (0.6 + adoption * 1.5));
      for (let k = 0; k < nReports; k++) {
        const hourIst = pick([9, 10, 11, 11, 12, 12, 13, 16, 17, 18, 18, 19, 19, 20, 21]);
        const when = new Date(t + (hourIst - 5.5) * 3600000 + between(0, 59) * 60000);
        if (when > now) continue;
        const occ = Math.min(0.99, predictedOccupancy(zoneRef, when) * (0.75 + adoption) + between(-0.08, 0.08));
        const source = mitraZones.has(z.id) && rand() < 0.35 ? "mitra" : rand() < 0.3 ? "qr" : "driver";
        reports.push({ zoneId: z.id, status: occ < 0.6 ? "free" : occ < 0.9 ? "filling" : "full", source, deviceHash: `sim-${Math.floor(rand() * 400)}`, simulated: true, createdAt: when });
      }
      // Check-ins: adoption share of parkers check in. Search time falls as people learn the lanes.
      const nCheckins = Math.round(z.capacity4w * between(1.2, 2.2) * adoption);
      for (let k = 0; k < nCheckins; k++) {
        const hourIst = pick([10, 11, 12, 12, 13, 17, 18, 18, 19, 19, 20]);
        const parkedAt = new Date(t + (hourIst - 5.5) * 3600000 + between(0, 59) * 60000);
        if (parkedAt > now) continue;
        const searchMin = Math.max(1.5, between(6.5, 9.5) - daysSinceLaunch * 0.35 + between(-1, 1));
        const stay = between(25, 140) * 60000;
        const leftAt = new Date(parkedAt.getTime() + stay);
        const deviceHash = `sim-${Math.floor(rand() * 400)}`;
        const searchStartedAt = new Date(parkedAt.getTime() - searchMin * 60000);
        checkins.push({
          zoneId: z.id, vehicle: rand() < 0.62 ? "2w" : "4w", deviceHash, simulated: true,
          searchStartedAt, parkedAt, leftAt: leftAt > now ? null : leftAt,
        });
        // Most check-ins start with an app search from the same phone (drives the diversion-rate KPI).
        if (rand() < 0.8) {
          const r = rand();
          searches.push({ areaId: z.areaId, query: z.landmark ?? z.areaId, lang: r < 0.45 ? "en" : r < 0.8 ? "hi" : "mr", voice: rand() < 0.27, deviceHash, createdAt: searchStartedAt });
        }
      }
    }

    // Searches (adoption metric + language/voice mix).
    if (after) {
      const nSearch = Math.round(between(80, 120) * (0.5 + adoption * 2));
      for (let k = 0; k < nSearch; k++) {
        const when = new Date(t + between(8, 22) * 3600000 - 5.5 * 3600000);
        if (when > now) continue;
        const area = pick(AREAS);
        const r = rand();
        searches.push({ areaId: area.id, query: area.nameEn, lang: r < 0.45 ? "en" : r < 0.8 ? "hi" : "mr", voice: rand() < 0.27, deviceHash: `sim-${Math.floor(rand() * 400)}`, createdAt: when });
      }
    }
  }

  // Fresh "live" reports in the last 90 minutes so the map is alive right away.
  for (const z of inserted) {
    const n = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const when = new Date(now.getTime() - between(2, 90) * 60000);
      const occ = Math.min(0.99, predictedOccupancy({ id: z.id, distToMainM: z.distToCentreM }, when) + between(-0.1, 0.1));
      reports.push({ zoneId: z.id, status: occ < 0.6 ? "free" : occ < 0.9 ? "filling" : "full", source: mitraZones.has(z.id) && k === 0 ? "mitra" : "driver", deviceHash: `sim-live-${k}`, simulated: true, createdAt: when });
    }
  }

  // ---------- Camera network (headline feature) ----------
  // 4 lanes per area, nearest the busy centre: 1 city Smart City CCTV + 3 shop gate cameras / phones.
  // Every camera "sends" a count every 2 minutes since 8 AM today. Simulated, flagged as such.
  const camRows: (typeof schema.cameras.$inferInsert)[] = [];
  const camZone: { zoneId: number; spots: number; dist: number }[] = [];
  for (const area of AREAS) {
    const lanes = inserted.filter((z) => z.areaId === area.id).sort((a, b) => a.distToCentreM - b.distToCentreM).slice(0, 4);
    lanes.forEach((z, i) => {
      const kind = i === 0 ? "city" : i === 3 ? "phone" : "shop";
      // Each pilot camera is mounted to see its whole lane, so its count and the lane total agree.
      const spots = Math.max(4, z.capacity4w);
      const shop = shopNames.length ? pick(shopNames) : "Local shop";
      camRows.push({
        zoneId: z.id,
        kind,
        name: kind === "city" ? `Smart City CCTV · ${z.landmark ?? area.nameEn}` : kind === "phone" ? "Phone on shop shutter" : "Gate camera",
        host: kind === "city" ? "NMC Smart City" : shop,
        spotsInView: Math.round(spots),
        keyHash: `seed-${Math.random().toString(36).slice(2)}`,
        simulated: true,
        lastSeenAt: now,
      });
      camZone.push({ zoneId: z.id, spots: Math.round(spots), dist: z.distToCentreM });
    });
  }
  const camIds = await db.insert(schema.cameras).values(camRows).returning({ id: schema.cameras.id });
  const camReadings: (typeof schema.cameraReadings.$inferInsert)[] = [];
  const noise = (seed: number) => { const x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };
  const camStart = new Date(todayUtc + (8 - 5.5) * 3600000); // 08:00 IST today
  for (let i = 0; i < camIds.length; i++) {
    const id = camIds[i].id;
    const { zoneId, spots, dist } = camZone[i];
    for (let t = camStart.getTime(); t <= now.getTime(); t += 120000) {
      const at = new Date(t);
      const minute = Math.floor(t / 60000);
      const occ = Math.min(0.99, Math.max(0.02, predictedOccupancy({ id: zoneId, distToMainM: dist }, at) + (noise(minute + id * 7) - 0.5) * 0.25));
      const carSpaces = occ * spots;
      const twoWheelers = Math.round(carSpaces * 0.9 * noise(minute * 3 + id));
      const cars = Math.max(0, Math.round(carSpaces - twoWheelers * 0.35));
      const occupancy = Math.min(1, (cars + 0.35 * twoWheelers) / spots);
      camReadings.push({ cameraId: id, zoneId, cars, twoWheelers, spotsInView: spots, occupancy, confidence: 0.62 + noise(minute + id) * 0.25, frames: 120, payloadBytes: 70 + (id % 9), simulated: true, createdAt: at });
      // Only the last 3 hours matter to the engine; keep reports lighter than readings.
      if (now.getTime() - t <= 3 * 3600000) {
        reports.push({ zoneId, status: occupancy < 0.6 ? "free" : occupancy < 0.9 ? "filling" : "full", source: "camera", deviceHash: `cam-${id}`, occupancy, simulated: true, createdAt: at });
      }
    }
  }
  console.log(`cameras ${camIds.length}, camera readings ${camReadings.length}`);
  await insertChunks(schema.cameraReadings, camReadings);

  console.log(`reports ${reports.length}, checkins ${checkins.length}, searches ${searches.length}, spillover ${spill.length}`);
  await insertChunks(schema.reports, reports);
  await insertChunks(schema.checkins, checkins);
  await insertChunks(schema.searches, searches);
  await insertChunks(schema.spilloverCounts, spill);
  console.log("done. now IST hour:", istHour(now));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
