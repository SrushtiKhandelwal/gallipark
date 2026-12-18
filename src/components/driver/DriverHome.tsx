"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AREA_IDS, nearestArea, type DriverAreaId } from "@/lib/driver/areas";
import { logSearch, markSearchStart, useEasyMode, useVehicle } from "@/lib/driver/store";
import { useI18n } from "@/lib/i18n/LanguageProvider";
import { matchArea } from "@/lib/search";
import type { AreaSummary, AreasResponse, ZoneDTO, ZonesResponse } from "@/lib/types";
import { statusFromOccupancy } from "@/lib/availability";
import { useLive } from "@/lib/useLive";
import { Button } from "@/components/ui/Button";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { LiveLabel } from "@/components/ui/LiveLabel";
import { OccupancyBar, STATUS_TEXT_CLASS } from "@/components/ui/StatusMark";
import { GalliScene } from "@/components/brand/GalliScene";
import { LaneGlyph } from "@/components/brand/LaneGlyph";
import { StepArt } from "@/components/brand/StepArt";
import { VoiceSearchButton } from "@/components/voice/VoiceSearchButton";
import { InstallPrompt } from "@/components/platform/InstallPrompt";
import { SavedLanes } from "@/components/platform/SavedLanes";
import { ChevronIcon, DriverFooter, OfflineNote, ParkedBanner, PinIcon, SearchIcon, VehicleToggle } from "./bits";

type GeoState = "idle" | "locating" | "denied" | "unavailable" | "far";

export function DriverHome() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [vehicle] = useVehicle();
  const [easy, setEasy] = useEasyMode();
  const { data, error, refresh } = useLive<AreasResponse>(`/api/areas?vehicle=${vehicle}`);
  // All 30 lanes, only for the little live lane diagrams in the area list.
  const { data: lanes } = useLive<ZonesResponse>(`/api/zones?vehicle=${vehicle}`, 30000);
  const [query, setQuery] = useState("");
  const [noMatch, setNoMatch] = useState(false);
  const [listening, setListening] = useState(false);
  const [geo, setGeo] = useState<GeoState>("idle");

  const byId = new Map<string, AreaSummary>((data?.areas ?? []).map((a) => [a.id, a]));
  const lanesByArea = new Map<string, ZoneDTO[]>();
  for (const z of lanes?.zones ?? []) lanesByArea.set(z.areaId, [...(lanesByArea.get(z.areaId) ?? []), z]);
  const totalFree = data ? data.areas.reduce((s, a) => s + a.freeSpots, 0) : null;

  function runSearch(text: string, voice: boolean) {
    const q = text.trim();
    if (!q) return;
    const id = matchArea(q);
    markSearchStart();
    logSearch({ areaId: id, query: q, lang, voice });
    if (id) router.push(`/area/${id}`);
    else setNoMatch(true);
  }

  function pickArea(id: DriverAreaId) {
    markSearchStart();
    logSearch({ areaId: id, lang, voice: false });
  }

  function nearMe() {
    if (!("geolocation" in navigator)) return setGeo("unavailable");
    setGeo("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const { id, distM } = nearestArea(p);
        if (distM > 5000) return setGeo("far");
        setGeo("idle");
        markSearchStart();
        logSearch({ areaId: id, query: "near me", lang, voice: false });
        router.push(`/area/${id}?near=${p.lat.toFixed(5)},${p.lng.toFixed(5)}`);
      },
      (err) => setGeo(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  const geoNote =
    geo === "denied" ? t("drv.near.denied") : geo === "unavailable" ? t("drv.near.unavailable") : geo === "far" ? t("drv.near.far") : null;

  const nearButton = (
    <Button variant="secondary" size={easy ? "xl" : "lg"} className="w-full" onClick={nearMe} disabled={geo === "locating"}>
      <PinIcon />
      {geo === "locating" ? t("drv.near.locating") : t("drv.near.button")}
    </Button>
  );

  const easyToggle = (
    <button
      type="button"
      aria-pressed={easy}
      onClick={() => setEasy(!easy)}
      className="gp-press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-white/35 px-3 text-[15px] font-semibold text-white hover:bg-white/10"
    >
      <EasyIcon />
      {easy ? t("drv.easy.off") : t("drv.easy.on")}
    </button>
  );

  const areaList = (
    <section className={easy ? "mt-10" : "mt-14"} aria-labelledby="areas-heading">
      <div className="flex items-end justify-between gap-4">
        <h2 id="areas-heading" className="text-2xl font-semibold tracking-tight text-ink">
          {t("drv.home.areasHeading")}
        </h2>
        {error && !data ? (
          <button type="button" onClick={refresh} className="min-h-11 text-[15px] font-semibold text-accent">
            {t("action.retry")}
          </button>
        ) : (
          <LiveLabel className="pb-1">{t("confidence.high")}</LiveLabel>
        )}
      </div>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {AREA_IDS.map((id) => {
          const a = byId.get(id);
          const occ = a && a.capacity ? 1 - a.freeSpots / a.capacity : 0;
          const status = statusFromOccupancy(occ);
          return (
            <li key={id}>
              <Link
                href={`/area/${id}`}
                onClick={() => pickArea(id)}
                className={`group -mx-2 flex items-center gap-4 rounded-xl px-2 transition-colors hover:bg-surface ${easy ? "py-7" : "py-5"}`}
              >
                {!easy && (
                  <>
                    <LaneGlyph zones={lanesByArea.get(id) ?? []} size={52} className="-ml-1 shrink-0 sm:hidden" />
                    <LaneGlyph zones={lanesByArea.get(id) ?? []} size={76} className="-ml-1 hidden shrink-0 sm:block" />
                  </>
                )}
                <div className="min-w-0 flex-1">
                  <div className={`font-semibold tracking-tight text-ink ${easy ? "text-3xl" : "text-[26px] leading-tight"}`}>{t(`area.${id}`)}</div>
                  <div className={`mt-0.5 text-muted ${easy ? "text-lg" : "text-[15px]"}`}>
                    {a ? t("drv.home.lanesFree", { n: a.freeZones, total: a.zoneCount }) : error && !data ? t("drv.home.countsUnavailable") : "\u00a0"}
                  </div>
                  <OccupancyBar occupancy={a ? occ : 0} status={status} className="mt-2.5 max-w-48" />
                </div>
                <div className="shrink-0 text-right">
                  <div className={`gp-num font-semibold ${a ? STATUS_TEXT_CLASS[status] : "text-line-strong"} ${easy ? "text-5xl" : "text-[40px]"}`}>
                    {a ? <AnimatedNumber value={a.freeSpots} /> : "–"}
                  </div>
                  <div className="mt-1.5 max-w-24 text-[13px] leading-snug text-muted">{t(`drv.home.freeSpots.${vehicle}`)}</div>
                </div>
                <ChevronIcon className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      {/* ---- Brand band: the blue parking sign ---- */}
      <div className="gp-on-brand overflow-x-clip bg-accent text-white">
        <SiteHeader tone="brand" />
        <ParkedBanner />
        <OfflineNote />

        {easy ? (
          <section className="mx-auto max-w-xl px-5 pb-14 pt-4 text-center">
            <div className="flex justify-center">{easyToggle}</div>
            <h1 className="gp-display mt-8 text-[38px] font-semibold sm:text-5xl">{t("drv.easy.title")}</h1>
            <div className="mt-10 flex flex-col items-center">
              <VoiceSearchButton
                size="xl"
                className="rounded-full ring-[6px] ring-white/30 [&_.border-accent]:border-white [&_button]:!bg-white [&_button]:!text-accent [&_button:hover]:!bg-accent-soft"
                onResult={(text) => {
                  setQuery(text);
                  runSearch(text, true);
                }}
                onListeningChange={setListening}
              />
              {/* room below the mic for its own notices */}
              <p className="mt-20 text-xl font-medium text-white" aria-live="polite">
                {listening ? t("drv.voice.listening") : t("drv.easy.speak")}
              </p>
            </div>
            {noMatch && <p className="mt-4 text-lg font-medium text-white">{t("drv.home.noMatch")}</p>}
          </section>
        ) : (
          <section className="mx-auto grid max-w-6xl gap-6 px-5 pb-28 pt-3 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-end lg:gap-12 lg:pb-36 lg:pt-10">
            <div className="animate-rise">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <LiveLabel tone="onBrand">{t("drv.home.kicker")}</LiveLabel>
                {easyToggle}
              </div>
              <h1 className="gp-display mt-5 text-[42px] font-semibold sm:text-6xl lg:text-[68px]">{t("drv.home.title")}</h1>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-white/85 sm:text-xl">{t("app.tagline")}</p>

              <div className="mt-7 flex items-center gap-4 border-t border-white/20 pt-5" aria-live="polite">
                <div className="gp-num min-w-[2.2ch] text-[52px] font-semibold sm:text-6xl">
                  {totalFree == null ? <span className="text-white/40">–</span> : <AnimatedNumber value={totalFree} />}
                </div>
                <div className="text-[15px] leading-snug">
                  <div className="font-semibold text-white">{t(`drv.home.live.${vehicle}`)}</div>
                  <div className="text-white/80">{t("drv.home.live.where")}</div>
                </div>
              </div>
            </div>
            <GalliScene tone="onBrand" className="-mx-5 w-[calc(100%+2.5rem)] max-w-none sm:mx-0 sm:w-full lg:-mb-36 lg:w-[112%]" />
          </section>
        )}
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-6">
        {easy ? (
          <div className="mx-auto max-w-xl">
            <div className="mt-8">{nearButton}</div>
            {geoNote && <p className="mt-3 text-[17px] font-medium text-filling">{geoNote}</p>}
            <div className="mt-4">
              <VehicleToggle large className="w-full" />
            </div>
            <SavedLanes vehicle={vehicle} className="mt-10" />
            {areaList}
          </div>
        ) : (
          <>
            {/* ---- Search panel, floating over the band's lower edge ---- */}
            <div className="relative z-10 -mt-20 max-w-xl animate-rise rounded-3xl border border-line bg-surface p-4 shadow-float sm:p-5 lg:-mt-28">
              <form
                role="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  runSearch(query, false);
                }}
              >
                <label htmlFor="drv-search" className="sr-only">
                  {t("drv.home.searchLabel")}
                </label>
                <div className="flex items-center gap-2.5">
                  <div className="relative min-w-0 flex-1">
                    <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
                    <input
                      id="drv-search"
                      type="search"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setNoMatch(false);
                      }}
                      placeholder={t("drv.home.searchPlaceholder")}
                      autoComplete="off"
                      enterKeyHint="search"
                      className="h-14 w-full rounded-xl border border-line-strong bg-canvas pl-11 pr-3 text-[17px] text-ink transition-colors placeholder:text-faint hover:border-faint/60 focus:border-accent focus:bg-surface focus:outline-none focus:ring-4 focus:ring-accent/10"
                    />
                  </div>
                  <VoiceSearchButton
                    size="lg"
                    noticeAlign="end"
                    onResult={(text) => {
                      setQuery(text);
                      runSearch(text, true);
                    }}
                    onListeningChange={setListening}
                  />
                </div>
                {listening && <p className="mt-2 text-[15px] font-medium text-accent">{t("drv.voice.listening")}</p>}
                {noMatch && (
                  <p className="mt-3 text-[15px] font-medium text-filling" role="status">
                    {t("drv.home.noMatch")}
                  </p>
                )}
                <Button type="submit" size="lg" className="mt-3 w-full">
                  {t("drv.home.find")}
                </Button>
              </form>

              <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-[auto_minmax(0,1fr)]">
                <VehicleToggle className="w-full" />
                {nearButton}
              </div>
              {geoNote && <p className="mt-3 text-[15px] font-medium text-filling">{geoNote}</p>}
            </div>

            <div className="max-w-xl">
              <InstallPrompt className="mt-6" />
              <SavedLanes vehicle={vehicle} className="mt-10" />
            </div>

            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
              {areaList}

              <section className="mt-16 lg:mt-14" aria-labelledby="how-heading">
                <p className="gp-kicker text-accent">{t("drv.how.kicker")}</p>
                <h2 id="how-heading" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
                  {t("drv.how.heading")}
                </h2>
                <ol className="mt-4 divide-y divide-line border-y border-line">
                  {([1, 2, 3] as const).map((n) => (
                    <li key={n} className="flex items-center gap-5 py-5">
                      <StepArt step={n} className="h-[60px] w-[100px] shrink-0" />
                      <div className="min-w-0">
                        <h3 className="text-lg font-semibold text-ink">
                          <span className="mr-2 tabular-nums text-accent">{n}</span>
                          {t(`drv.how.${n}.title`)}
                        </h3>
                        <p className="mt-0.5 text-[15px] leading-relaxed text-muted">{t(`drv.how.${n}.body`)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            <section className="mt-16 border-t border-line pt-8" aria-label={t("drv.home.credibility")}>
              <ul className="grid gap-x-10 gap-y-4 text-[15px] text-muted sm:grid-cols-3">
                <li className="flex items-start gap-3">
                  <MapIcon />
                  <span>{t("drv.home.credibility")}</span>
                </li>
                <li className="flex items-start gap-3">
                  <BuildingIcon />
                  <span>{t("drv.home.pilot")}</span>
                </li>
                <li className="flex items-start gap-3">
                  <VoiceIcon />
                  <span>{t("drv.home.langs")}</span>
                </li>
              </ul>
            </section>
          </>
        )}
      </main>
      <DriverFooter />
    </div>
  );
}

// ---- Small stroke icons (plain, never inside tinted boxes) ----

function EasyIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M4 7h9M4 12h16M4 17h7" />
      <circle cx="17" cy="7" r="2.2" />
    </svg>
  );
}

function MapIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1f4fd1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1f4fd1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden>
      <path d="M3 21h18M5 21V10M19 21V10M9 21v-6h6v6M2 10l10-6 10 6" />
    </svg>
  );
}

function VoiceIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1f4fd1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
