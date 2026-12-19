"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import type { AreaSummary, CameraKind, CameraRegisterResponse, ZoneDTO } from "@/lib/types";
import type { SavedCamera } from "@/lib/camera/counting";
import { KindIcon, StepCount, StepSee, StepSend } from "./art";

const KINDS: CameraKind[] = ["phone", "shop", "city"];
/** Stored name when none is typed (shown localised on this screen; the NMC dashboard gets English). */
const DEFAULT_NAME: Record<CameraKind, string> = { phone: "Phone camera", shop: "Shop CCTV", city: "Smart City CCTV" };

const fieldClass =
  "h-14 w-full rounded-xl border border-line-strong bg-surface px-4 text-[17px] text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:bg-wash disabled:text-faint";

export function SetupScreen({ onRegistered }: { onRegistered: (c: SavedCamera) => void }) {
  const { t, lang } = useI18n();
  const [areas, setAreas] = useState<AreaSummary[] | null>(null);
  const [areaId, setAreaId] = useState("");
  const [zones, setZones] = useState<ZoneDTO[] | null>(null);
  const [zoneId, setZoneId] = useState<number | null>(null);
  const [kind, setKind] = useState<CameraKind>("phone");
  const [name, setName] = useState("");
  const [spots, setSpots] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/areas")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { areas: AreaSummary[] }) => {
        if (!alive) return;
        setAreas(d.areas);
        if (d.areas[0]) setAreaId(d.areas[0].id);
      })
      .catch(() => alive && setError(t("cam.setup.loadError")));
    return () => {
      alive = false;
    };
  }, [t]);

  useEffect(() => {
    if (!areaId) return;
    let alive = true;
    fetch(`/api/zones?area=${encodeURIComponent(areaId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { zones: ZoneDTO[] }) => {
        if (!alive) return;
        setZones(d.zones);
        // Prefer a lane that has no camera yet.
        const pick = d.zones.find((z) => !z.camera) ?? d.zones[0];
        setZoneId(pick ? pick.id : null);
      })
      .catch(() => alive && setError(t("cam.setup.loadError")));
    return () => {
      alive = false;
    };
  }, [areaId, t]);

  const zone = useMemo(() => zones?.find((z) => z.id === zoneId) ?? null, [zones, zoneId]);

  async function start() {
    if (!zone) return;
    setBusy(true);
    setError(null);
    const typed = name.trim();
    const displayName = typed || DEFAULT_NAME[kind];
    const host = kind === "shop" ? typed || undefined : kind === "city" ? "NMC Smart City" : undefined;
    try {
      const res = await fetch("/api/cameras", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ zoneId: zone.id, name: displayName, kind, host, spotsInView: spots }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as CameraRegisterResponse;
      onRegistered({
        id: data.camera.id,
        key: data.key,
        zoneId: zone.id,
        areaId: zone.areaId,
        zoneNameEn: zone.nameEn,
        zoneNameHi: zone.nameHi,
        zoneNameMr: zone.nameMr,
        name: typed ? data.camera.name : "",
        kind,
        spotsInView: spots,
      });
    } catch {
      setError(t("cam.setup.registerError"));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
      {/* Pitch */}
      <section className="max-w-3xl animate-rise">
        <p className="gp-kicker text-accent">{t("cam.kicker")}</p>
        <h1 className="gp-display mt-3 text-[40px] font-semibold sm:text-[56px]">{t("cam.title")}</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted sm:text-lg">{t("cam.lead")}</p>
      </section>

      {/* Three steps */}
      <ol className="mt-10 grid gap-0 divide-y divide-line border-y border-line sm:grid-cols-3 sm:gap-8 sm:divide-y-0 sm:border-y-0">
        {[
          { art: <StepSee />, k: "1" },
          { art: <StepCount />, k: "2" },
          { art: <StepSend />, k: "3" },
        ].map((s) => (
          <li key={s.k} className="flex items-center gap-4 py-4 sm:flex-col sm:items-start sm:gap-3 sm:border-t-2 sm:border-ink sm:pt-5">
            <div className="w-28 shrink-0 sm:w-auto">{s.art}</div>
            <div>
              <p className="gp-num text-[15px] font-semibold text-accent">0{s.k}</p>
              <p className="mt-0.5 text-[17px] font-semibold">{t(`cam.step${s.k}.title`)}</p>
              <p className="mt-1 text-[15px] leading-snug text-muted">{t(`cam.step${s.k}.body`)}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* Setup form */}
      <section className="mt-12 max-w-2xl sm:mt-16">
        <h2 className="text-2xl font-semibold tracking-tight">{t("cam.setup.title")}</h2>
        <p className="mt-1 text-[15px] text-muted">{t("cam.setup.sub")}</p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="text-[15px] font-semibold">{t("cam.setup.area")}</span>
            <select className={`${fieldClass} mt-2`} value={areaId} onChange={(e) => setAreaId(e.target.value)} disabled={!areas}>
              {!areas && <option>{t("cam.setup.loading")}</option>}
              {areas?.map((a) => (
                <option key={a.id} value={a.id}>
                  {localName(a, lang)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[15px] font-semibold">{t("cam.setup.lane")}</span>
            <select
              className={`${fieldClass} mt-2`}
              value={zoneId ?? ""}
              onChange={(e) => setZoneId(Number(e.target.value))}
              disabled={!zones || zones.length === 0}
            >
              {!zones && <option>{t("cam.setup.loading")}</option>}
              {zones?.map((z) => (
                <option key={z.id} value={z.id}>
                  {localName(z, lang)}
                  {z.camera ? ` · ${t("cam.setup.hasCamera")}` : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className="mt-6">
          <legend className="text-[15px] font-semibold">{t("cam.setup.kind")}</legend>
          <div className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line-strong bg-surface">
            {KINDS.map((k) => {
              const on = kind === k;
              return (
                <label key={k} className={`flex min-h-16 cursor-pointer items-center gap-4 px-4 py-3 ${on ? "bg-accent-soft" : "hover:bg-wash"}`}>
                  <input type="radio" name="kind" value={k} checked={on} onChange={() => setKind(k)} className="sr-only" />
                  <span className={on ? "text-accent" : "text-muted"}>
                    <KindIcon kind={k} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[17px] font-semibold ${on ? "text-accent-deep" : ""}`}>{t(`cam.kind.${k}`)}</span>
                    <span className="block text-[15px] leading-snug text-muted">{t(`cam.kind.${k}.hint`)}</span>
                  </span>
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${on ? "border-accent" : "border-line-strong"}`}
                    aria-hidden
                  >
                    {on && <span className="h-3 w-3 rounded-full bg-accent" />}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="text-[15px] font-semibold">{t(`cam.name.${kind}`)}</span>
            <span className="text-[15px] text-faint"> · {t("cam.setup.optional")}</span>
            <input
              className={`${fieldClass} mt-2`}
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              placeholder={t(`cam.name.${kind}.placeholder`)}
            />
          </label>
          <div>
            <span className="text-[15px] font-semibold">{t("cam.setup.spots")}</span>
            <div className="mt-2 flex h-14 items-stretch overflow-hidden rounded-xl border border-line-strong bg-surface">
              <button
                type="button"
                className="gp-press w-16 text-2xl font-semibold text-ink hover:bg-wash disabled:text-faint"
                onClick={() => setSpots((s) => Math.max(1, s - 1))}
                disabled={spots <= 1}
                aria-label={t("cam.setup.fewer")}
              >
                −
              </button>
              <output className="gp-num flex flex-1 items-center justify-center border-x border-line text-2xl font-semibold" aria-live="polite">
                {spots}
              </output>
              <button
                type="button"
                className="gp-press w-16 text-2xl font-semibold text-ink hover:bg-wash disabled:text-faint"
                onClick={() => setSpots((s) => Math.min(40, s + 1))}
                disabled={spots >= 40}
                aria-label={t("cam.setup.more")}
              >
                +
              </button>
            </div>
            <p className="mt-1.5 text-[13px] text-faint">{t("cam.setup.spotsHint")}</p>
          </div>
        </div>

        {error && (
          <p className="mt-6 rounded-xl border border-full/20 bg-full-soft px-4 py-3 text-[15px] text-full" role="alert">
            {error}
          </p>
        )}

        <Button size="xl" className="mt-8 w-full sm:w-auto sm:min-w-72" onClick={start} disabled={!zone || busy}>
          {busy ? t("cam.setup.starting") : t("cam.setup.start")}
        </Button>
        <p className="mt-3 text-[13px] text-faint">{t("cam.setup.privacyNote")}</p>
      </section>
    </div>
  );
}
