"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { LogoMark } from "@/components/ui/Logo";
import { EmptyLanes } from "@/components/brand/EmptyLanes";
import { useI18n, localName } from "@/lib/i18n/LanguageProvider";
import { formatClock } from "@/lib/driver/areas";
import { leaveParking, useOnline, useParked, useVehicle } from "@/lib/driver/store";
import type { Vehicle } from "@/lib/types";

/** MapLibre needs window: load the shared map only in the browser. */
export const LazyZoneMap = dynamic(() => import("@/components/map/ZoneMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-[#f5f4f0]" />,
});

// ---- Icons (plain strokes, never inside tinted boxes) ----

type IconProps = { size?: number; className?: string };

export function NavIcon({ size = 20, className = "" }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 11l18-8-8 18-2-8-8-2z" />
    </svg>
  );
}

export function PinIcon({ size = 20, className = "" }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}

export function ChevronIcon({ size = 18, className = "", dir = "right" }: IconProps & { dir?: "right" | "left" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {dir === "right" ? <path d="M9 6l6 6-6 6" /> : <path d="M15 6l-6 6 6 6" />}
    </svg>
  );
}

export function SearchIcon({ size = 20, className = "" }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2" />
    </svg>
  );
}

export function CheckIcon({ size = 20, className = "" }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

export function CloseIcon({ size = 20, className = "" }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

// ---- Vehicle toggle ----

const VEHICLES: Vehicle[] = ["4w", "2w"];

/** Car / Two-wheeler, remembered in localStorage ("gp.vehicle"). A segmented control in one hairline frame. */
export function VehicleToggle({ className = "", large = false }: { className?: string; large?: boolean }) {
  const { t } = useI18n();
  const [vehicle, setVehicle] = useVehicle();
  return (
    <div role="group" aria-label={t("drv.vehicle.label")} className={`inline-flex gap-1 rounded-xl border border-line-strong bg-surface p-1 ${className}`}>
      {VEHICLES.map((v) => {
        const on = vehicle === v;
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            onClick={() => setVehicle(v)}
            className={`gp-press inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[9px] font-semibold ${
              large ? "h-14 px-5 text-lg" : "h-11 px-4 text-[15px]"
            } ${on ? "bg-accent text-white" : "text-muted hover:bg-wash hover:text-ink"}`}
          >
            <VehicleIcon kind={v} />
            {t(`vehicle.${v}`)}
          </button>
        );
      })}
    </div>
  );
}

function VehicleIcon({ kind }: { kind: Vehicle }) {
  return kind === "4w" ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 16H3.5v-4l2-5h13l2 5v4H19M5 12h14" />
      <circle cx="7.5" cy="16.5" r="1.8" />
      <circle cx="16.5" cy="16.5" r="1.8" />
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="5.5" cy="16.5" r="3" />
      <circle cx="18.5" cy="16.5" r="3" />
      <path d="M5.5 16.5 9 10h6l3.5 6.5M14 6h2.5l2 4" />
    </svg>
  );
}

// ---- Parked banner ----

/** "Parked at <lane> · since 10:42 · I left". Shown on every driver page while parked. */
export function ParkedBanner() {
  const { t, lang } = useI18n();
  const parked = useParked();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!parked) return null;
  const name = parked.names ? localName(parked.names, lang) : parked.zoneName;

  async function onLeave() {
    if (!parked) return;
    setBusy(true);
    setError(null);
    try {
      await leaveParking(parked);
    } catch {
      setError(t("error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-accent-line bg-accent-soft text-ink" role="status">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 sm:px-6">
        <svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0" aria-hidden>
          <rect width="24" height="24" rx="6" fill="#1f4fd1" />
          <path d="M8.5 18V6h4.4a3.6 3.6 0 0 1 0 7.2H8.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <Link href={`/zone/${parked.zoneId}`} className="min-w-0 flex-1 py-1 text-[15px] leading-snug">
          <span className="font-semibold text-ink">{t("drv.parked.at", { lane: name })}</span>
          <span className="text-muted"> · {t("drv.parked.since", { time: formatClock(parked.parkedAt, lang) })}</span>
          {error && <span className="block text-sm text-full">{error}</span>}
        </Link>
        <Button variant="secondary" onClick={onLeave} disabled={busy} className="shrink-0">
          {busy ? t("drv.wait") : t("drv.parked.left")}
        </Button>
      </div>
    </div>
  );
}

// ---- States ----

export function OfflineNote() {
  const { t } = useI18n();
  const online = useOnline();
  if (online) return null;
  return (
    <p role="status" className="border-b border-[#fed7aa] bg-filling-soft px-4 py-2.5 text-center text-[15px] font-medium text-filling">
      {t("drv.offline")}
    </p>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  const text = message === "offline" ? t("error.offline") : t("error.generic");
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <EmptyLanes className="h-20 w-auto" />
      <p className="mt-4 text-lg font-medium text-ink">{text}</p>
      {onRetry && (
        <Button variant="secondary" size="lg" className="mt-4" onClick={onRetry}>
          {t("action.retry")}
        </Button>
      )}
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  const { t } = useI18n();
  return (
    <div aria-busy="true" aria-label={t("loading")}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-4 border-b border-line px-4 py-5">
          <div className="flex-1 space-y-2.5">
            <div className="h-4 w-2/3 rounded-md bg-wash" />
            <div className="h-3 w-1/2 rounded-md bg-wash" />
          </div>
          <div className="h-9 w-10 rounded-md bg-wash" />
        </div>
      ))}
    </div>
  );
}

// ---- Footer ----

export function DriverFooter() {
  const { t } = useI18n();
  const links: [string, string][] = [
    ["/nmc", t("drv.footer.nmc")],
    ["/mitra", t("drv.footer.mitra")],
    ["/leaderboard", t("drv.footer.leaderboard")],
    ["/about", t("drv.footer.about")],
  ];
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6">
        <div>
          <div className="flex items-center gap-2.5 text-[19px] font-semibold tracking-tight text-ink">
            <LogoMark size={26} />
            {t("app.name")}
          </div>
          <p className="mt-2 max-w-xs text-[15px] text-muted">{t("drv.footer.tagline")}</p>
        </div>
        <nav className="flex flex-col text-[15px] sm:items-end" aria-label={t("app.name")}>
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center gap-1 font-medium text-ink hover:text-accent">
              {label}
              <ChevronIcon size={16} className="text-faint" />
            </Link>
          ))}
        </nav>
        <p className="border-t border-line pt-6 text-[13px] text-faint sm:col-span-2">
          {t("simulated.note")} · {t("drv.footer.made")}
        </p>
      </div>
    </footer>
  );
}
