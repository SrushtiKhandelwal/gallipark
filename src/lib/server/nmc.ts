import "server-only";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { predictedOccupancy, statusFromOccupancy, type ReportSource } from "@/lib/availability";
import { getAreas, getZonesWithAvailability } from "@/lib/server/queries";

// Queries behind the NMC / Traffic Police dashboard (/nmc).
// Every number here is derived from the reports, check-ins, searches and spillover counts tables;
// the definitions are spelled out next to each calculation and on the dashboard itself.

const DAY = 86400000;
const IST_OFFSET = 5.5 * 3600000;
const DAYS = 28;

/** Implied occupancy of a one-tap report (same mapping as the availability engine). */
const OCC_SQL = sql`case r.status when 'free' then 0.3 when 'filling' then 0.72 else 0.98 end`;
/** Search times above this are treated as abandoned sessions, not searches. */
const MAX_SEARCH_MIN = 60;

export type NameSet = { id: number; nameEn: string; nameHi: string; nameMr: string };

export type DailyPoint = {
  day: string; // YYYY-MM-DD (IST)
  pilot: boolean;
  /** Estimated vehicles parked on the main-street kerb at the daily peak, summed over main streets. */
  spillover: number | null;
  /** Average side-lane occupancy implied by that day's reports (0..1). */
  utilisation: number | null;
  /** Average minutes from search to "I parked here". */
  searchMin: number | null;
  /** People reports by source. Camera readings are excluded (one per camera per minute; see /api/cameras). */
  reports: Record<PeopleSource, number>;
  searches: number;
  checkins: number;
};

export type Kpi = { value: number | null; baseline: number | null; pilotAvg?: number | null };

export type Recommendation =
  | { kind: "signage"; street: string; areaId: string; peak: string; count: number; lanes: number; pct: number; landmark: string; zoneIds: number[] }
  | { kind: "adjacent"; zone: NameSet; pct: number }
  | { kind: "stale"; zone: NameSet; hours: number; hasMitra: boolean }
  | { kind: "staleMore"; n: number }
  | { kind: "verify"; zone: NameSet; pct: number };

/** Report sources made by people (or officer surveys), i.e. everything except camera readings. */
export type PeopleSource = Exclude<ReportSource, "camera">;

export type ZoneStat = { id: number; lastReportAt: string | null; reportsToday: number; util7: number | null; full7: number | null };

export type NmcOverview = {
  at: string;
  areaId: string | null;
  launch: string | null;
  launchDay: string | null;
  areas: { id: string; nameEn: string; nameHi: string; nameMr: string; mainStreets: string[] }[];
  mainStreets: number;
  kpis: {
    utilisation: Kpi; // value = live now; pilotAvg; baseline = before launch
    spillover: Kpi; // value = mean of last 3 days; baseline = mean before launch
    searchMin: Kpi; // value = last 3 days; baseline = first 3 pilot days
    freshnessMin: Kpi; // median age of latest report per zone
    diversion: Kpi; // value = last 7 days; baseline = first 3 pilot days
    mitras: { active: number; total: number };
    reportsToday: number;
    reportsYesterday: number;
  };
  daily: DailyPoint[];
  langs: { en: number; hi: number; mr: number; voice: number; total: number };
  zoneStats: ZoneStat[];
  recommendations: Recommendation[];
  simulatedShare: number;
  peakWindow: string;
};

/** IST calendar day key for an instant. */
export function istDay(ms: number) {
  return new Date(ms + IST_OFFSET).toISOString().slice(0, 10);
}
/** Start of the IST day containing `ms`, as epoch ms. */
export function istMidnight(ms: number) {
  return Math.floor((ms + IST_OFFSET) / DAY) * DAY - IST_OFFSET;
}

const num = (v: unknown) => (v == null ? null : Number(v));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = (v: number | null, d = 0) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

/** Hours when side-lane demand peaks (from the time-of-day model), e.g. "6–9 PM". */
function peakWindow(now: number): { label: string } {
  const mid = istMidnight(now);
  const occ = Array.from({ length: 24 }, (_, h) => predictedOccupancy({ id: 1, distToMainM: 0 }, new Date(mid + h * 3600000 + 1800000)));
  const evening = occ.slice(12);
  const max = Math.max(...evening);
  const hours = evening.map((o, i) => (o >= max * 0.9 ? i + 12 : -1)).filter((h) => h >= 0);
  const fmt = (h: number) => `${((h + 11) % 12) + 1}`;
  const start = hours[0];
  const end = hours[hours.length - 1] + 1;
  return { label: `${fmt(start)}–${fmt(end)} PM` };
}

export async function getNmcOverview(opts: { areaId?: string | null; now: Date }): Promise<NmcOverview> {
  const now = opts.now.getTime();
  const areaId = opts.areaId || null;
  const todayStart = istMidnight(now);
  const since = new Date(todayStart - (DAYS - 1) * DAY);
  const weekAgo = new Date(now - 7 * DAY);
  const zoneArea: SQL = areaId ? sql`and z.area_id = ${areaId}` : sql``;
  const searchArea: SQL = areaId ? sql`and s.area_id = ${areaId}` : sql``;

  const [areas, zones, launchRows, reportRows, spillRows, checkinRows, searchRows, zoneRows, mitraRows, simRows] = await Promise.all([
    getAreas(),
    getZonesWithAvailability({ areaId: areaId ?? undefined, vehicle: "4w", now: opts.now }),
    db.execute<{ launch: number | null }>(sql`select (extract(epoch from min(created_at)) * 1000)::float8 as launch from reports where source not in ('officer', 'camera')`),
    db.execute<{ day: string; source: PeopleSource; n: number; occ: number }>(sql`
      select ((r.created_at at time zone 'Asia/Kolkata')::date)::text as day, r.source, count(*)::int as n, sum(${OCC_SQL})::float8 as occ
      from reports r join zones z on z.id = r.zone_id
      where r.created_at >= ${since} and r.source <> 'camera' ${zoneArea}
      group by 1, 2`),
    db.execute<{ day: string; area_id: string; street: string; peak: number; readings: number }>(sql`
      select ((s.counted_at at time zone 'Asia/Kolkata')::date)::text as day, s.area_id, s.street, max(s.count)::int as peak, count(*)::int as readings
      from spillover_counts s
      where s.counted_at >= ${since} ${searchArea}
      group by 1, 2, 3`),
    db.execute<{ day: string; n: number; search_min: number | null; ns: number }>(sql`
      select ((c.parked_at at time zone 'Asia/Kolkata')::date)::text as day, count(*)::int as n,
        sum(extract(epoch from c.parked_at - c.search_started_at) / 60)
          filter (where c.search_started_at is not null and c.parked_at - c.search_started_at < make_interval(mins => ${MAX_SEARCH_MIN}))::float8 as search_min,
        count(*) filter (where c.search_started_at is not null and c.parked_at - c.search_started_at < make_interval(mins => ${MAX_SEARCH_MIN}))::int as ns
      from checkins c join zones z on z.id = c.zone_id
      where c.parked_at >= ${since} ${zoneArea}
      group by 1`),
    // Diversion: a search "ends in a side-lane check-in" when the same phone checks in later the same day.
    db.execute<{ day: string; lang: string; voice: boolean; n: number; hits: number }>(sql`
      select ((s.created_at at time zone 'Asia/Kolkata')::date)::text as day, s.lang, s.voice, count(*)::int as n,
        count(*) filter (where s.device_hash is not null and exists (
          select 1 from checkins c
          where c.device_hash = s.device_hash and c.parked_at >= s.created_at
            and (c.parked_at at time zone 'Asia/Kolkata')::date = (s.created_at at time zone 'Asia/Kolkata')::date))::int as hits
      from searches s
      where s.created_at >= ${since} ${searchArea}
      group by 1, 2, 3`),
    db.execute<{ id: number; last_at: number | null; today: number; util7: number | null; full7: number | null; n7: number }>(sql`
      select z.id, (extract(epoch from max(r.created_at)) * 1000)::float8 as last_at,
        count(r.id) filter (where r.created_at >= ${new Date(todayStart)} and r.source <> 'camera')::int as today,
        avg(${OCC_SQL}) filter (where r.created_at >= ${weekAgo} and r.source <> 'camera')::float8 as util7,
        avg((r.status = 'full')::int) filter (where r.created_at >= ${weekAgo} and r.source <> 'camera')::float8 as full7,
        count(r.id) filter (where r.created_at >= ${weekAgo} and r.source <> 'camera')::int as n7
      from zones z left join reports r on r.zone_id = z.id
      where z.active ${zoneArea}
      group by z.id`),
    db.execute<{ total: number; active: number }>(sql`
      select count(*)::int as total,
        count(*) filter (where exists (select 1 from reports r where r.zone_id = m.zone_id and r.source = 'mitra' and r.created_at >= ${new Date(now - DAY)}))::int as active
      from mitras m join zones z on z.id = m.zone_id
      where true ${zoneArea}`),
    db.execute<{ sim: number; total: number }>(sql`
      select count(*) filter (where r.simulated)::int as sim, count(*)::int as total
      from reports r join zones z on z.id = r.zone_id where r.created_at >= ${since} ${zoneArea}`),
  ]);

  const launchMs = num(launchRows.rows[0]?.launch);
  const launchDay = launchMs ? istDay(launchMs) : null;
  const scopeAreas = areas.filter((a) => !areaId || a.id === areaId);
  const streetCount = scopeAreas.reduce((n, a) => n + a.mainStreets.length, 0);

  // ---- daily series ----
  const days: string[] = [];
  for (let i = DAYS - 1; i >= 0; i--) days.push(istDay(todayStart - i * DAY + 3600000));
  const today = days[days.length - 1];
  const blank = (): DailyPoint["reports"] => ({ driver: 0, qr: 0, mitra: 0, officer: 0 });
  const byDay = new Map<string, DailyPoint & { _occ: number; _n: number; _search: number; _ns: number; _hits: number }>();
  for (const d of days) {
    byDay.set(d, { day: d, pilot: !!launchDay && d >= launchDay, spillover: null, utilisation: null, searchMin: null, reports: blank(), searches: 0, checkins: 0, _occ: 0, _n: 0, _search: 0, _ns: 0, _hits: 0 });
  }
  for (const r of reportRows.rows) {
    const p = byDay.get(r.day);
    if (!p) continue;
    p.reports[r.source] += Number(r.n);
    p._occ += Number(r.occ);
    p._n += Number(r.n);
  }
  for (const c of checkinRows.rows) {
    const p = byDay.get(c.day);
    if (!p) continue;
    p.checkins += Number(c.n);
    p._search += Number(c.search_min ?? 0);
    p._ns += Number(c.ns);
  }
  const langs = { en: 0, hi: 0, mr: 0, voice: 0, total: 0 };
  for (const s of searchRows.rows) {
    const p = byDay.get(s.day);
    if (p) {
      p.searches += Number(s.n);
      p._hits += Number(s.hits);
    }
    if (launchDay && s.day >= launchDay) {
      const n = Number(s.n);
      if (s.lang === "hi" || s.lang === "mr" || s.lang === "en") langs[s.lang] += n;
      if (s.voice) langs.voice += n;
      langs.total += n;
    }
  }
  // Spillover: per street, the day's highest count (the evening peak). A day's figure is the mean
  // over the streets counted that day, scaled to all main streets in scope. Days with too few
  // readings (part-day survey at the start of the window) are skipped, except today.
  const spillByDay = new Map<string, { peaks: number[]; readings: number }>();
  for (const s of spillRows.rows) {
    const e = spillByDay.get(s.day) ?? { peaks: [], readings: 0 };
    e.peaks.push(Number(s.peak));
    e.readings += Number(s.readings);
    spillByDay.set(s.day, e);
  }
  const typicalReadings = median([...spillByDay.values()].map((e) => e.readings / Math.max(1, e.peaks.length))) ?? 1;
  for (const [d, e] of spillByDay) {
    const p = byDay.get(d);
    if (!p) continue;
    const perStreet = e.readings / e.peaks.length;
    if (d !== today && perStreet < typicalReadings * 0.75) continue;
    p.spillover = Math.round(mean(e.peaks)! * streetCount);
  }
  const daily: DailyPoint[] = days.map((d) => {
    const { _occ, _n, _search, _ns, _hits, ...p } = byDay.get(d)!;
    void _hits;
    return { ...p, utilisation: _n ? round(_occ / _n, 3) : null, searchMin: _ns ? round(_search / _ns, 2) : null };
  });

  // ---- KPIs ----
  const internal = days.map((d) => byDay.get(d)!);
  const before = launchDay ? internal.filter((p) => p.day < launchDay) : [];
  const pilot = launchDay ? internal.filter((p) => p.day >= launchDay) : [];
  const dailyBy = new Map(daily.map((p) => [p.day, p]));
  const spillValues = (ps: typeof internal) => ps.map((p) => dailyBy.get(p.day)!.spillover).filter((v): v is number => v != null);
  const spillPilot = spillValues(pilot);

  const sumOcc = (ps: typeof internal) => {
    const n = ps.reduce((a, p) => a + p._n, 0);
    return n ? ps.reduce((a, p) => a + p._occ, 0) / n : null;
  };
  const avgSearch = (ps: typeof internal) => {
    const n = ps.reduce((a, p) => a + p._ns, 0);
    return n ? ps.reduce((a, p) => a + p._search, 0) / n : null;
  };
  const diversion = (ps: typeof internal) => {
    const n = ps.reduce((a, p) => a + p.searches, 0);
    return n ? ps.reduce((a, p) => a + p._hits, 0) / n : null;
  };
  const pilotWithSearch = pilot.filter((p) => p._ns > 0);
  const pilotWithSearches = pilot.filter((p) => p.searches > 0);

  const capacity = zones.reduce((a, z) => a + z.availability.capacity, 0);
  const liveUtil = capacity ? zones.reduce((a, z) => a + z.availability.occupancy * z.availability.capacity, 0) / capacity : null;

  const zoneStats: ZoneStat[] = zoneRows.rows.map((r) => ({
    id: Number(r.id),
    lastReportAt: r.last_at ? new Date(Number(r.last_at)).toISOString() : null,
    reportsToday: Number(r.today),
    util7: Number(r.n7) ? round(Number(r.util7), 3) : null,
    full7: Number(r.n7) ? round(Number(r.full7), 3) : null,
  }));
  const ages = zoneStats.filter((z) => z.lastReportAt).map((z) => (now - new Date(z.lastReportAt!).getTime()) / 60000);

  const reportsOn = (d: string) => {
    const p = byDay.get(d);
    return p ? p._n : 0;
  };

  const kpis: NmcOverview["kpis"] = {
    utilisation: { value: round(liveUtil, 3), pilotAvg: round(sumOcc(pilot), 3), baseline: round(sumOcc(before), 3) },
    spillover: { value: round(mean(spillPilot.slice(-3))), baseline: round(mean(spillValues(before))) },
    searchMin: { value: round(avgSearch(pilotWithSearch.slice(-3)), 1), baseline: round(avgSearch(pilotWithSearch.slice(0, 3)), 1) },
    freshnessMin: { value: round(median(ages)), baseline: null },
    diversion: { value: round(diversion(pilotWithSearches.slice(-7)), 3), baseline: round(diversion(pilotWithSearches.slice(0, 3)), 3) },
    mitras: { active: Number(mitraRows.rows[0]?.active ?? 0), total: Number(mitraRows.rows[0]?.total ?? 0) },
    reportsToday: reportsOn(today),
    reportsYesterday: reportsOn(days[days.length - 2]),
  };

  // ---- recommendations (rule-based, plain sentences with numbers) ----
  const peak = peakWindow(now);
  const statById = new Map(zoneStats.map((z) => [z.id, z]));
  const recs: Recommendation[] = [];
  const name = (z: (typeof zones)[number]): NameSet => ({ id: z.id, nameEn: z.nameEn, nameHi: z.nameHi, nameMr: z.nameMr });
  const UNDERUSED = 0.4;

  // 1. Busy main street + under-used lanes next to it -> signboard at the nearest landmark.
  const latestByStreet = new Map<string, { areaId: string; street: string; count: number; day: string }>();
  for (const s of spillRows.rows) {
    const key = `${s.area_id}|${s.street}`;
    const cur = latestByStreet.get(key);
    if (!cur || s.day > cur.day) latestByStreet.set(key, { areaId: s.area_id, street: s.street, count: Number(s.peak), day: s.day });
  }
  const streetRecs = [...latestByStreet.values()]
    .map((st) => {
      const lanes = zones
        .filter((z) => z.areaId === st.areaId && (z.joinsMainRoad ?? "").toLowerCase() === st.street.toLowerCase())
        .filter((z) => (statById.get(z.id)?.util7 ?? 1) < UNDERUSED)
        .sort((a, b) => a.distToCentreM - b.distToCentreM);
      return { st, lanes };
    })
    .filter((x) => x.lanes.length >= 2)
    .sort((a, b) => b.st.count - a.st.count)
    .slice(0, 2);
  for (const { st, lanes } of streetRecs) {
    recs.push({
      kind: "signage",
      street: st.street,
      areaId: st.areaId,
      peak: peak.label,
      count: st.count,
      lanes: lanes.length,
      pct: Math.round(UNDERUSED * 100),
      landmark: lanes[0].landmark ?? lanes[0].nameEn,
      zoneIds: lanes.map((l) => l.id),
    });
  }

  // 2. Lanes that fill up most often -> propose an adjacent lane.
  const busiest = zones
    .map((z) => ({ z, s: statById.get(z.id) }))
    .filter((x) => x.s?.full7 != null && x.s.full7 >= 0.1)
    .sort((a, b) => b.s!.full7! - a.s!.full7!)
    .slice(0, 2);
  for (const { z, s } of busiest) recs.push({ kind: "adjacent", zone: name(z), pct: Math.round(s!.full7! * 100) });

  // 3. Proposed lanes that are already well used -> NMC should verify them.
  const flagged = new Set(busiest.map((x) => x.z.id));
  const verify = zones
    .filter((z) => !z.verifiedByNmc && !flagged.has(z.id))
    .map((z) => ({ z, u: statById.get(z.id)?.util7 ?? 0 }))
    .filter((x) => x.u >= UNDERUSED)
    .sort((a, b) => b.u - a.u)
    .slice(0, 2);
  for (const { z, u } of verify) recs.push({ kind: "verify", zone: name(z), pct: Math.round(u * 100) });

  // 4. Stale lanes -> recruit (or nudge) a Lane Mitra.
  const STALE_MIN = 120;
  const stale = zones
    .map((z) => {
      const last = statById.get(z.id)?.lastReportAt;
      return { z, age: last ? (now - new Date(last).getTime()) / 60000 : Infinity };
    })
    .filter((x) => x.age > STALE_MIN)
    .sort((a, b) => b.age - a.age);
  for (const { z, age } of stale.slice(0, 3)) {
    recs.push({ kind: "stale", zone: name(z), hours: Number.isFinite(age) ? Math.floor(age / 60) : 24, hasMitra: z.hasMitra });
  }
  if (stale.length > 3) recs.push({ kind: "staleMore", n: stale.length - 3 });

  const sim = simRows.rows[0];
  return {
    at: new Date(now).toISOString(),
    areaId,
    launch: launchMs ? new Date(launchMs).toISOString() : null,
    launchDay,
    areas: areas.map((a) => ({ id: a.id, nameEn: a.nameEn, nameHi: a.nameHi, nameMr: a.nameMr, mainStreets: a.mainStreets })),
    mainStreets: streetCount,
    kpis,
    daily,
    langs,
    zoneStats,
    recommendations: recs,
    simulatedShare: sim && Number(sim.total) ? round(Number(sim.sim) / Number(sim.total), 3)! : 0,
    peakWindow: peak.label,
  };
}

// ---------- writes ----------

/** Officer spot count of vehicles parked on a main street. */
export async function addSpilloverCount(input: { areaId: string; street: string; count: number }) {
  const [row] = await db
    .insert(schema.spilloverCounts)
    .values({ areaId: input.areaId, street: input.street, count: input.count, source: "officer", simulated: false })
    .returning();
  return row;
}

export async function recentRealSpillover(areaId: string, street: string, withinSec: number) {
  const rows = await db
    .select({ id: schema.spilloverCounts.id })
    .from(schema.spilloverCounts)
    .where(and(eq(schema.spilloverCounts.areaId, areaId), eq(schema.spilloverCounts.street, street), eq(schema.spilloverCounts.simulated, false), sql`${schema.spilloverCounts.countedAt} > now() - make_interval(secs => ${withinSec})`))
    .limit(1);
  return rows.length > 0;
}

export async function updateZone(id: number, patch: { verifiedByNmc?: boolean; capacity2w?: number; capacity4w?: number }) {
  const [row] = await db
    .update(schema.zones)
    .set(patch)
    .where(eq(schema.zones.id, id))
    .returning({ id: schema.zones.id, verifiedByNmc: schema.zones.verifiedByNmc, capacity2w: schema.zones.capacity2w, capacity4w: schema.zones.capacity4w });
  return row ?? null;
}

// ---------- demo pulse ----------

export const PULSE_COOLDOWN_SEC = 60;

/** Seconds until another pulse is allowed (0 = now). Based on the newest simulated report. */
export async function pulseWait(now: Date): Promise<number> {
  const [last] = await db
    .select({ createdAt: schema.reports.createdAt })
    .from(schema.reports)
    .where(eq(schema.reports.simulated, true))
    .orderBy(desc(schema.reports.createdAt))
    .limit(1);
  if (!last) return 0;
  const age = (now.getTime() - last.createdAt.getTime()) / 1000;
  return age >= PULSE_COOLDOWN_SEC || age < 0 ? 0 : Math.ceil(PULSE_COOLDOWN_SEC - age);
}

/**
 * Insert 1-3 fresh SIMULATED reports per active zone, spread over the last ~10 minutes,
 * with status from the time-of-day model plus noise. The newest is stamped "now"
 * so the global cooldown check works.
 */
export async function insertPulse(now: Date) {
  const [zones, mitraRows] = await Promise.all([
    db.select({ id: schema.zones.id, distToCentreM: schema.zones.distToCentreM }).from(schema.zones).where(eq(schema.zones.active, true)),
    db.selectDistinct({ zoneId: schema.mitras.zoneId }).from(schema.mitras),
  ]);
  const mitraZones = new Set(mitraRows.map((m) => m.zoneId));
  const rows: (typeof schema.reports.$inferInsert)[] = [];
  for (const z of zones) {
    const n = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      const createdAt = rows.length === 0 ? now : new Date(now.getTime() - Math.random() * 10 * 60000);
      const occ = Math.min(0.99, Math.max(0.02, predictedOccupancy({ id: z.id, distToMainM: z.distToCentreM }, createdAt) + (Math.random() - 0.5) * 0.24));
      const source: ReportSource = mitraZones.has(z.id) && Math.random() < 0.4 ? "mitra" : "driver";
      rows.push({ zoneId: z.id, status: statusFromOccupancy(occ), source, deviceHash: `sim-pulse-${Math.floor(Math.random() * 400)}`, simulated: true, createdAt });
    }
  }
  if (rows.length) await db.insert(schema.reports).values(rows);
  return { inserted: rows.length, zones: zones.length };
}
