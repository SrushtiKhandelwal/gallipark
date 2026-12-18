"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { OccupancyBar, StatusMark } from "@/components/ui/StatusMark";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import type { ZoneStat } from "@/lib/server/nmc";
import type { Vehicle, ZoneDTO } from "@/lib/types";
import { fmtPct } from "./format";
import { useAgo } from "./ZoneTable";

async function patchZone(id: number, body: Record<string, unknown>) {
  const res = await fetch(`/api/nmc/zones/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data;
}

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-3 text-[15px] last:border-b-0">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium text-ink tabular-nums">{children}</dd>
    </div>
  );
}

/** Summary when nothing is selected: how many lanes are free / filling / full right now. */
function Overview({ zones, vehicle }: { zones: ZoneDTO[]; vehicle: Vehicle }) {
  const { t } = useI18n();
  const count = (s: string) => zones.filter((z) => z.availability.status === s).length;
  const free = zones.reduce((a, z) => a + z.availability.freeSpots, 0);
  const cap = zones.reduce((a, z) => a + z.availability.capacity, 0);
  return (
    <div>
      <div className="gp-kicker text-faint">{t("nmc.panel.now")}</div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="gp-num text-[64px] font-semibold text-free">{free}</span>
        <span className="gp-num text-2xl font-medium text-faint">/ {cap}</span>
      </div>
      <div className="mt-2 text-[15px] text-muted">{t("nmc.panel.freeSpaces", { vehicle: t(`vehicle.${vehicle}`) })}</div>
      <OccupancyBar occupancy={cap ? 1 - free / cap : 0} status={cap && free / cap < 0.1 ? "full" : cap && free / cap < 0.3 ? "filling" : "free"} className="mt-4 h-1.5" />
      <dl className="mt-6">
        {(["free", "filling", "full"] as const).map((s) => (
          <Row key={s} label={<StatusMark status={s} size="md" />}>
            <span className="gp-num text-xl font-semibold">{count(s)}</span>
          </Row>
        ))}
      </dl>
      <p className="mt-6 text-[15px] leading-relaxed text-muted">{t("nmc.panel.hint")}</p>
    </div>
  );
}

function Manage({ zone, onSaved }: { zone: ZoneDTO; onSaved: () => void }) {
  const { t } = useI18n();
  const [cap2, setCap2] = useState(String(zone.capacity2w));
  const [cap4, setCap4] = useState(String(zone.capacity4w));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (body: Record<string, unknown>) => {
    setBusy(true);
    setMsg(null);
    try {
      await patchZone(zone.id, body);
      setMsg({ ok: true, text: t("nmc.manage.saved") });
      onSaved();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const c2 = Number(cap2);
  const c4 = Number(cap4);
  const valid = Number.isInteger(c2) && c2 >= 0 && c2 <= 400 && Number.isInteger(c4) && c4 >= 0 && c4 <= 150 && cap2 !== "" && cap4 !== "";
  const changed = c2 !== zone.capacity2w || c4 !== zone.capacity4w;

  return (
    <div className="mt-8 border-t-2 border-ink pt-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[17px] font-semibold text-ink">{t("nmc.manage.title")}</h3>
        <span className="text-[13px] text-faint">{t("nmc.manage.demo")}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className={`text-[15px] font-medium ${zone.verifiedByNmc ? "text-free" : "text-muted"}`}>{zone.verifiedByNmc ? t("badge.nmcVerified") : t("badge.proposed")}</span>
        <Button variant="secondary" size="md" className="gp-press" disabled={busy} onClick={() => run({ verifiedByNmc: !zone.verifiedByNmc })}>
          {zone.verifiedByNmc ? t("nmc.manage.unverify") : t("nmc.manage.verify")}
        </Button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="text-[13px] font-medium text-muted">
          {t("nmc.manage.cap2")}
          <input type="number" inputMode="numeric" min={0} max={400} value={cap2} onChange={(e) => setCap2(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-line-strong bg-white px-3 text-[15px] text-ink tabular-nums outline-none focus:border-accent" />
        </label>
        <label className="text-[13px] font-medium text-muted">
          {t("nmc.manage.cap4")}
          <input type="number" inputMode="numeric" min={0} max={150} value={cap4} onChange={(e) => setCap4(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-line-strong bg-white px-3 text-[15px] text-ink tabular-nums outline-none focus:border-accent" />
        </label>
      </div>
      <Button className="gp-press mt-3 w-full" size="md" disabled={busy || !valid || !changed} onClick={() => run({ capacity2w: c2, capacity4w: c4 })}>
        {t("nmc.manage.saveCap")}
      </Button>
      {msg && <p className={`mt-2 text-[13px] font-medium ${msg.ok ? "text-free" : "text-full"}`} role="status">{msg.text}</p>}
    </div>
  );
}

/** Details of the selected lane + demo-mode zone management. */
export function ZonePanel({ zone, zones, stat, vehicle, onClose, onSaved }: {
  zone: ZoneDTO | null; zones: ZoneDTO[]; stat: ZoneStat | undefined; vehicle: Vehicle; onClose: () => void; onSaved: () => void;
}) {
  const { t, lang } = useI18n();
  const ago = useAgo();
  if (!zone) return <Overview zones={zones} vehicle={vehicle} />;
  const a = zone.availability;
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] text-faint">{t(`area.${zone.areaId}`)}{zone.joinsMainRoad ? ` · ${zone.joinsMainRoad}` : ""}</div>
          <h3 className="mt-1 text-2xl font-semibold leading-snug tracking-tight text-ink">{localName(zone, lang)}</h3>
        </div>
        <button type="button" onClick={onClose} className="gp-press -mr-2 inline-flex h-11 shrink-0 items-center rounded-xl px-3 text-[15px] font-medium text-muted hover:bg-wash hover:text-ink">{t("action.close")}</button>
      </div>
      <div className="mt-4 flex items-baseline gap-3">
        <StatusMark status={a.status} size="lg" />
        <span className="text-[15px] text-muted tabular-nums">{t("spots.ofCapacity", { free: a.freeSpots, cap: a.capacity })}</span>
      </div>
      <dl className="mt-4">
        <Row label={t("nmc.panel.occNow")}>{fmtPct(a.occupancy)}</Row>
        <Row label={t("nmc.panel.util7")}>{fmtPct(stat?.util7)}</Row>
        <Row label={t("nmc.panel.full7")}>{fmtPct(stat?.full7)}</Row>
        <Row label={t("nmc.table.last")}>{ago(stat?.lastReportAt ?? a.lastReportAt)}</Row>
        <Row label={t("nmc.table.today")}>{stat?.reportsToday ?? 0}</Row>
        <Row label={t("nmc.panel.capacity")}>{zone.capacity2w} · {zone.capacity4w}</Row>
        <Row label={t("nmc.panel.hours")}>{zone.hours}{zone.feePerHour ? ` · ${t("fee.perHour", { n: zone.feePerHour })}` : ` · ${t("fee.free")}`}</Row>
        <Row label={t("badge.mitra")}>{zone.hasMitra ? t("nmc.yes") : t("nmc.no")}</Row>
      </dl>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
        <Link href={`/zone/${zone.id}`} className="inline-flex min-h-11 items-center font-semibold text-accent underline decoration-accent-line underline-offset-4 hover:decoration-accent">{t("nmc.panel.open")}</Link>
        <Link href={`/nmc/qr#zone-${zone.id}`} className="inline-flex min-h-11 items-center font-semibold text-accent underline decoration-accent-line underline-offset-4 hover:decoration-accent">{t("nmc.panel.qr")}</Link>
      </div>
      <Manage key={zone.id} zone={zone} onSaved={onSaved} />
    </div>
  );
}
