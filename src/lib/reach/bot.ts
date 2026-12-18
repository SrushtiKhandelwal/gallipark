import "server-only";
import { and, eq, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ZoneStatus } from "@/lib/availability";
import type { Lang } from "@/lib/i18n/types";
import { matchArea, type AreaId } from "@/lib/search";
import { getAreas, getZonesWithAvailability, hashDevice } from "@/lib/server/queries";
import type { Vehicle } from "@/lib/types";
import { topFreeLanes } from "./lanes";
import { nameIn, tIn } from "./translate";

// SMS / chat bot brain (simulates an SMS or WhatsApp Business integration).
// Understands free text in English, Hindi and Marathi:
//   "PARK SITABULDI", "सदर पार्किंग", "धरमपेठ मध्ये पार्किंग"  -> top 3 free lanes
//   "FREE 12", "FULL 12", "12 भरा"                           -> stores a report on lane 12
//   "12", "LANE 12"                                          -> status of lane 12
//   "HELP", "मदद", "मदत"                                     -> how to use

const DEVANAGARI = /[\u0900-\u097F]/;
const MARATHI_WORDS = ["मध्ये", "आहे", "कुठे", "गल्ली", "आहेत", "पाहिजे", "जवळ", "मला", "रिकामे", "रिकामी", "भरलेले", "मदत", "नाही", "करा", "चारचाकी", "दुचाकी"];
const MARATHI_ROMAN = /\b(madhe|madhye|madhya|kuthe|kuthay|aahe|ahe|ahet|pahije|jawal|javal|gallit|galli madhe|mala)\b/i;
const HINDI_ROMAN = /\b(ke paas|ke pas|kahan|kahaan|kaha|hai|mein|chahiye|batao|bataiye|milegi|milega|jagah|gaadi)\b/i;

/** Reply language from the message itself (script and a few tell-tale words); `hint` for neutral messages. */
export function detectLang(message: string, hint?: Lang): Lang {
  if (DEVANAGARI.test(message)) return MARATHI_WORDS.some((w) => message.includes(w)) ? "mr" : "hi";
  if (MARATHI_ROMAN.test(message)) return "mr";
  if (HINDI_ROMAN.test(message)) return "hi";
  if (/[a-z]/i.test(message)) return "en";
  return hint ?? "en";
}

const STATUS_WORDS: [ZoneStatus, string[]][] = [
  ["filling", ["filling", "bhar raha", "bhar rahi", "भर रहा", "भर रही", "भरत", "भरते"]],
  ["full", ["full", "bhara", "bhari", "भरा", "भरी", "भरलेले", "भरले", "भरलेली", "फुल"]],
  ["free", ["free", "empty", "khali", "khaali", "rikama", "rikame", "खाली", "रिकामे", "रिकामी", "रिकामा", "फ्री"]],
];
const HELP_RE = /^\s*(help|\?|hi|hello|hey|start|menu|info|namaste|namaskar|मदद|सहायता|हेल्प|मदत|नमस्ते|नमस्कार)\s*[!.?]*\s*$/i;
const PARK_WORDS = ["park", "parking", "पार्किंग", "पार्क", "गाड़ी", "गाडी", "jagah", "जगह", "जागा"];
const TWO_WHEELER = ["2w", "2 w", "bike", "scooter", "scooty", "two wheeler", "two-wheeler", "दोपहिया", "दुचाकी", "बाइक", "बाईक", "स्कूटर", "स्कूटी"];

function normalize(message: string) {
  // Devanagari digits -> ASCII, collapse spaces.
  return message
    .replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d)))
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function findStatus(text: string): ZoneStatus | null {
  for (const [status, words] of STATUS_WORDS) {
    for (const w of words) {
      // Latin words need word boundaries ("free" must not match "freedom"); Devanagari ones don't support \b.
      const hit = /[a-z]/.test(w) ? new RegExp(`\\b${w}\\b`).test(text) : text.includes(w);
      if (hit) return status;
    }
  }
  return null;
}

export type BotContext = { origin: string; deviceId?: string };
export type BotAnswer = { reply: string; lang: Lang };

export async function answer(rawMessage: string, hint: Lang | undefined, ctx: BotContext): Promise<BotAnswer> {
  const lang = detectLang(rawMessage, hint);
  const text = normalize(rawMessage);
  const t = (key: string, vars?: Record<string, string | number>) => tIn(lang, key, vars);
  const link = (id: number) => `${ctx.origin.replace(/^https?:\/\//, "")}/zone/${id}${lang === "en" ? "" : `?lang=${lang}`}`;
  const now = new Date();

  if (!text || HELP_RE.test(text)) return { lang, reply: t("bot.help") };

  const status = findStatus(text);
  const num = text.match(/(?:^|\D)(\d{1,4})(?!\d)/)?.[1];
  const area = matchArea(text);

  // Report: a status word plus a lane number.
  if (status && num && !area) {
    const zoneId = Number(num);
    const [zone] = await getZonesWithAvailability({ ids: [zoneId], vehicle: "4w", now });
    if (!zone || zone.id !== zoneId) return { lang, reply: t("bot.report.notFound", { id: zoneId }) };
    const deviceHash = hashDevice(ctx.deviceId ?? "bot-demo");
    const since = new Date(now.getTime() - 60_000);
    const recent = await db
      .select({ id: schema.reports.id })
      .from(schema.reports)
      .where(and(eq(schema.reports.zoneId, zoneId), eq(schema.reports.deviceHash, deviceHash), gte(schema.reports.createdAt, since)))
      .limit(1);
    if (recent.length) return { lang, reply: t("bot.report.cooldown", { id: zoneId }) };
    await db.insert(schema.reports).values({ zoneId, status, source: "driver", deviceHash });
    const [after] = await getZonesWithAvailability({ ids: [zoneId], vehicle: "4w", now: new Date() });
    const a = (after ?? zone).availability;
    return {
      lang,
      reply: t("bot.report.ok", {
        id: zoneId,
        name: nameIn(zone, lang),
        status: t(`status.${status}`),
        now: t(`status.${a.status}`),
        free: a.freeSpots,
      }),
    };
  }

  // Area query: top 3 lanes with free space.
  if (area) {
    const vehicle: Vehicle = TWO_WHEELER.some((w) => text.includes(w)) ? "2w" : "4w";
    const [areas, zones] = await Promise.all([getAreas(), getZonesWithAvailability({ areaId: area, vehicle, now })]);
    const a = areas.find((x) => x.id === area);
    const areaName = a ? nameIn(a, lang) : t(`area.${area}`);
    void logSearch(area, rawMessage, lang, ctx.deviceId);
    const top = topFreeLanes(zones, a ? { lat: a.lat, lng: a.lng } : null, 3);
    if (!top.length) {
      const other = (["sitabuldi", "dharampeth", "sadar"] as AreaId[]).filter((x) => x !== area).map((x) => t(`area.${x}`)).join(" / ");
      return { lang, reply: t("bot.none", { area: areaName, other }) };
    }
    const lines = top.map((l, i) =>
      t("bot.top.line", { n: i + 1, name: nameIn(l.zone, lang), id: l.zone.id, free: l.freeSpots, walk: l.walkMin, link: link(l.zone.id) }),
    );
    return {
      lang,
      reply: [t("bot.top.title", { area: areaName, vehicle: t(`vehicle.${vehicle}`) }), "", ...lines, "", t("bot.top.footer", { id: top[0].zone.id })].join("\n"),
    };
  }

  // Lane status: "12", "lane 12", "गली 12".
  if (num && !status) {
    const zoneId = Number(num);
    const [zone] = await getZonesWithAvailability({ ids: [zoneId], vehicle: "4w", now });
    if (!zone || zone.id !== zoneId) return { lang, reply: t("bot.report.notFound", { id: zoneId }) };
    const a = zone.availability;
    return {
      lang,
      reply: t("bot.zone.status", {
        id: zone.id,
        name: nameIn(zone, lang),
        status: t(`status.${a.status}`),
        free: a.freeSpots,
        cap: a.capacity,
        confidence: t(`confidence.${a.confidence}`),
        link: link(zone.id),
      }),
    };
  }

  if (status && !num) return { lang, reply: t("bot.report.needNumber") };
  if (PARK_WORDS.some((w) => text.includes(w))) return { lang, reply: t("bot.askArea") };
  return { lang, reply: t("bot.unknown") };
}

async function logSearch(areaId: string, query: string, lang: Lang, deviceId?: string) {
  try {
    await db.insert(schema.searches).values({ areaId, query: `[bot] ${query}`.slice(0, 200), lang, voice: false, deviceHash: hashDevice(deviceId ?? "bot-demo") });
  } catch {
    // metrics only; never fail the reply
  }
}
