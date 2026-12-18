"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { OccupancyBar, STATUS_TEXT_CLASS, StatusMark } from "@/components/ui/StatusMark";
import { SpeakButton } from "@/components/voice/SpeakButton";
import type { ZoneStatus } from "@/lib/availability";
import { getDeviceId } from "@/lib/device";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import { statusFromCount } from "@/lib/reach/lanes";
import type { AreasResponse, Vehicle, ZoneDetailResponse, ZonesResponse } from "@/lib/types";
import { useLive } from "@/lib/useLive";

const STORAGE_KEY = "gp.mitra.zone";

/** Lane Mitra mode (S3): a shopkeeper keeps their lane's free-spot count current in five seconds. */
export function MitraApp() {
  const params = useSearchParams();
  const router = useRouter();
  const fromUrl = Number(params.get("zone"));
  const [saved, setSaved] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const v = Number(window.localStorage.getItem(STORAGE_KEY));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the remembered lane
    setSaved(Number.isInteger(v) && v > 0 ? v : null);
    setReady(true);
  }, []);

  const zoneId = Number.isInteger(fromUrl) && fromUrl > 0 ? fromUrl : saved;

  function choose(id: number) {
    window.localStorage.setItem(STORAGE_KEY, String(id));
    setSaved(id);
    router.replace(`/mitra?zone=${id}`, { scroll: true });
  }
  function change() {
    window.localStorage.removeItem(STORAGE_KEY);
    setSaved(null);
    router.replace("/mitra", { scroll: true });
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pb-20 pt-8 sm:pt-12">
        {!ready ? null : zoneId ? <Counter key={zoneId} zoneId={zoneId} onChange={change} /> : <LanePicker onPick={choose} />}
      </main>
    </>
  );
}

function LanePicker({ onPick }: { onPick: (id: number) => void }) {
  const { lang, t } = useI18n();
  const [area, setArea] = useState<string | null>(null);
  const { data: areas } = useLive<AreasResponse>("/api/areas", 60000);
  const { data: zones, loading } = useLive<ZonesResponse>(area ? `/api/zones?area=${area}` : null, 60000);
  const laneHeading = useRef<HTMLHeadingElement>(null);

  // On a phone the lane list starts below the fold: bring it into view after choosing an area.
  useEffect(() => {
    if (area) laneHeading.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [area]);

  return (
    <>
      <p className="gp-kicker text-accent">{t("mitra.kicker")}</p>
      <h1 className="gp-display mt-3 text-4xl font-semibold text-ink">{t("mitra.pick.title")}</h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">{t("mitra.pick.intro")}</p>

      <h2 className="mt-10 text-[15px] font-medium text-muted">{t("mitra.pick.area")}</h2>
      <div className="mt-3 divide-y divide-line border-b border-t-2 border-b-line border-t-ink">
        {(areas?.areas ?? []).map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setArea(a.id)}
            aria-pressed={area === a.id}
            className={`gp-press relative flex min-h-[72px] w-full items-center justify-between px-3 text-left text-xl font-semibold transition-colors ${area === a.id ? "bg-accent-soft text-accent-deep" : "text-ink hover:bg-wash"}`}
          >
            {localName(a, lang)}
            <span className="text-base font-normal text-muted">{t("mitra.pick.lanes", { n: a.zoneCount })}</span>
          </button>
        ))}
        {!areas && <p className="py-5 text-muted">{t("loading")}</p>}
      </div>

      {area && (
        <>
          <h2 ref={laneHeading} className="mt-10 scroll-mt-20 text-[15px] font-medium text-muted">{t("mitra.pick.lane")}</h2>
          <div className="mt-3 divide-y divide-line border-b border-t-2 border-b-line border-t-ink">
            {loading && !zones && <p className="py-5 text-muted">{t("loading")}</p>}
            {zones?.zones.map((z) => (
              <button key={z.id} type="button" onClick={() => onPick(z.id)} className="gp-press group flex min-h-20 w-full items-center justify-between gap-4 px-3 py-3 text-left hover:bg-wash">
                <span className="min-w-0">
                  <span className="block text-lg font-semibold leading-snug">{localName(z, lang)}</span>
                  <span className="block text-sm text-muted">
                    {t("mitra.laneNo", { id: z.id })}
                    {z.joinsMainRoad ? ` · ${z.joinsMainRoad}` : ""}
                  </span>
                </span>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}

type Result = { kind: "ok"; status: ZoneStatus; reported: ZoneStatus } | { kind: "cooldown" } | { kind: "error"; message: string };

function Counter({ zoneId, onChange }: { zoneId: number; onChange: () => void }) {
  const { lang, t } = useI18n();
  const [vehicle, setVehicle] = useState<Vehicle>("4w");
  const { data, error, refresh } = useLive<ZoneDetailResponse>(`/api/zones/${zoneId}?vehicle=${vehicle}`);
  const [count, setCount] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  // Remember this lane on this phone (also when it came from a ?zone= link).
  useEffect(() => {
    if (data?.zone) window.localStorage.setItem(STORAGE_KEY, String(zoneId));
  }, [data?.zone, zoneId]);

  if (error && !data) {
    return (
      <div>
        <p className="text-lg text-muted">{error === "Zone not found" ? t("mitra.notFound") : t("error.generic")}</p>
        <button type="button" onClick={onChange} className="gp-press mt-6 h-14 rounded-xl border border-line-strong bg-white px-5 text-lg font-medium hover:bg-wash">
          {t("mitra.change")}
        </button>
      </div>
    );
  }
  if (!data) return <p className="text-lg text-muted">{t("loading")}</p>;

  const zone = data.zone;
  const capacity = vehicle === "2w" ? zone.capacity2w : zone.capacity4w;
  const shown = Math.min(capacity, Math.max(0, count ?? zone.availability.freeSpots));
  const willShow = statusFromCount(shown, capacity);

  function bump(d: number) {
    setResult(null);
    setCount(Math.min(capacity, Math.max(0, shown + d)));
  }

  async function update() {
    setSending(true);
    setResult(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // Exact count: the engine uses the Mitra's number, not just a Free/Filling/Full level.
        body: JSON.stringify({ zoneId, status: willShow, freeSpots: shown, vehicle, source: "mitra", deviceId: getDeviceId() }),
      });
      if (res.status === 429) {
        setResult({ kind: "cooldown" });
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      window.localStorage.setItem(STORAGE_KEY, String(zoneId));
      // Ask the engine what the lane shows now (reports are blended, so be honest about it).
      const after = await fetch(`/api/zones/${zoneId}?vehicle=${vehicle}`, { cache: "no-store" }).then((r) => r.json() as Promise<ZoneDetailResponse>);
      setResult({ kind: "ok", status: after.zone.availability.status, reported: willShow });
      void refresh();
    } catch {
      setResult({ kind: "error", message: navigator.onLine ? t("error.generic") : t("error.offline") });
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="gp-kicker text-accent">{t("mitra.yourLane")}</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-snug tracking-tight text-ink">{localName(zone, lang)}</h1>
          <p className="mt-1 text-[15px] text-muted">
            {t("mitra.laneNo", { id: zone.id })} · {t(`area.${zone.areaId}`)}
          </p>
        </div>
        <button type="button" onClick={onChange} className="gp-press h-11 shrink-0 rounded-xl border border-line-strong bg-white px-3.5 text-[15px] font-medium text-muted hover:bg-wash hover:text-ink">
          {t("mitra.change")}
        </button>
      </div>

      <div role="group" aria-label={t("mitra.vehicle")} className="mt-8 grid w-full grid-cols-2 overflow-hidden rounded-xl border border-line-strong bg-white text-[17px]">
        {(["4w", "2w"] as const).map((v, i) => (
          <button
            key={v}
            type="button"
            aria-pressed={vehicle === v}
            onClick={() => {
              setVehicle(v);
              setCount(null);
              setResult(null);
            }}
            className={`gp-press h-14 px-5 font-semibold ${i ? "border-l border-line" : ""} ${vehicle === v ? "bg-accent-soft text-accent-deep" : "text-muted hover:bg-wash"}`}
          >
            {t(`vehicle.${v}`)}
          </button>
        ))}
      </div>

      <section className="mt-8 border-t-2 border-ink pt-8 text-center">
        <h2 className="text-xl font-semibold text-ink" id="free-now">
          {t("mitra.freeNow")}
        </h2>
        <div className="mt-6 flex items-center justify-center gap-4 sm:gap-6" aria-labelledby="free-now">
          <button
            type="button"
            onClick={() => bump(-1)}
            disabled={shown <= 0}
            aria-label={t("mitra.minus")}
            className="gp-press h-24 w-24 shrink-0 rounded-2xl border border-line-strong bg-white text-5xl font-light text-ink transition-colors hover:bg-wash disabled:text-line-strong"
          >
            −
          </button>
          <output className={`gp-num w-32 text-[104px] font-semibold transition-colors ${STATUS_TEXT_CLASS[willShow]}`} aria-live="polite">
            {shown}
          </output>
          <button
            type="button"
            onClick={() => bump(1)}
            disabled={shown >= capacity}
            aria-label={t("mitra.plus")}
            className="gp-press h-24 w-24 shrink-0 rounded-2xl border border-line-strong bg-white text-5xl font-light text-ink transition-colors hover:bg-wash disabled:text-line-strong"
          >
            +
          </button>
        </div>
        <OccupancyBar occupancy={capacity ? 1 - shown / capacity : 1} status={willShow} className="mx-auto mt-6 h-1.5 max-w-xs" />
        <p className="mt-4 text-lg text-muted">{t("mitra.ofCapacity", { cap: capacity })}</p>
        <p className="mt-2 flex items-center justify-center gap-2 text-lg text-muted">
          {t("mitra.willShow")} <StatusMark status={willShow} size="lg" />
        </p>
      </section>

      <button
        type="button"
        onClick={update}
        disabled={sending}
        className="gp-press mt-8 h-20 w-full rounded-2xl bg-accent text-2xl font-semibold text-white transition-colors hover:bg-accent-hover disabled:bg-line-strong disabled:text-muted"
      >
        {sending ? t("mitra.sending") : t("mitra.update")}
      </button>

      <div aria-live="polite" className="mt-6">
        {result?.kind === "ok" && (
          <div className="animate-rise border-l-[3px] border-free-paint pl-5">
            <p className="text-2xl font-semibold">{t("mitra.thanks")}</p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-lg text-muted">
              {t("mitra.nowShows")} <StatusMark status={result.status} size="lg" />
            </p>
            {result.status !== result.reported && <p className="mt-2 text-[15px] text-muted">{t("mitra.blended")}</p>}
            <SpeakButton className="mt-4" text={`${t("mitra.thanks")} ${t("mitra.nowShows")} ${t(`status.${result.status}`)}.`} />
          </div>
        )}
        {result?.kind === "cooldown" && <p className="text-lg text-muted">{t("mitra.cooldown")}</p>}
        {result?.kind === "error" && <p className="text-lg text-full">{result.message}</p>}
      </div>

      <p className="mt-10 text-[15px] leading-relaxed text-muted">{t("mitra.why")}</p>
    </>
  );
}
