"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { localName, useI18n } from "@/lib/i18n/LanguageProvider";
import type { NmcOverview } from "@/lib/server/nmc";

const field = "mt-2 h-12 w-full rounded-xl border border-line-strong bg-white px-3.5 text-[17px] text-ink outline-none focus:border-accent";

/** N6: an officer's spot count of vehicles parked on a main street. Saved as real (not simulated) data. */
export function SpilloverForm({ areas, defaultArea, onSaved }: { areas: NmcOverview["areas"]; defaultArea: string | null; onSaved: () => void }) {
  const { t, lang } = useI18n();
  const [areaId, setAreaId] = useState(defaultArea ?? areas[0]?.id ?? "");
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const [street, setStreet] = useState("");
  const [count, setCount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const chosenStreet = area?.mainStreets.includes(street) ? street : (area?.mainStreets[0] ?? "");
  const n = Number(count);
  const valid = !!area && !!chosenStreet && count !== "" && Number.isInteger(n) && n >= 0 && n <= 500;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/nmc/spillover", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ areaId: area.id, street: chosenStreet, count: n }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
      setMsg({ ok: true, text: t("nmc.spill.saved", { n, street: chosenStreet }) });
      setCount("");
      onSaved();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid max-w-5xl gap-5 border-t-2 border-ink pt-6 sm:grid-cols-[1fr_1.4fr_0.8fr_auto] sm:items-end">
      <label className="text-[13px] font-medium text-muted">
        {t("nmc.spill.area")}
        <select className={field} value={area?.id ?? ""} onChange={(e) => { setAreaId(e.target.value); setStreet(""); }}>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>{localName(a, lang)}</option>
          ))}
        </select>
      </label>
      <label className="text-[13px] font-medium text-muted">
        {t("nmc.spill.street")}
        <select className={field} value={chosenStreet} onChange={(e) => setStreet(e.target.value)}>
          {area?.mainStreets.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="text-[13px] font-medium text-muted">
        {t("nmc.spill.count")}
        <input className={`${field} tabular-nums`} type="number" inputMode="numeric" min={0} max={500} placeholder="0" value={count} onChange={(e) => setCount(e.target.value)} />
      </label>
      <Button type="submit" size="lg" className="gp-press h-12" disabled={busy || !valid}>{t("nmc.spill.submit")}</Button>
      {msg && <p className={`text-[15px] font-medium sm:col-span-4 ${msg.ok ? "text-free" : "text-full"}`} role="status">{msg.text}</p>}
    </form>
  );
}
