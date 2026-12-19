"use client";

import Link from "next/link";
import type { ZoneStatus } from "@/lib/availability";
import { navigateUrl } from "@/lib/geo";
import { useI18n, localName } from "@/lib/i18n/LanguageProvider";
import type { Vehicle, ZoneDTO } from "@/lib/types";
import { buttonClass } from "@/components/ui/Button";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { ConfidenceLine, OccupancyBar, STATUS_COLOR, StatusMark } from "@/components/ui/StatusMark";
import { SpeakButton } from "@/components/voice/SpeakButton";
import { FlagLaneButton } from "@/components/platform/FlagLaneButton";
import { ForecastStrip } from "@/components/platform/ForecastStrip";
import { SaveLaneButton } from "@/components/platform/SavedLanes";
import { CheckIcon, ChevronIcon, CloseIcon, NavIcon } from "./bits";
import { CameraBlock, CameraLiveLine, isCameraLane } from "./CameraBits";
import { ParkButton, ReportButtons } from "./LaneActions";

export const STATUS_TEXT: Record<ZoneStatus, string> = { free: "text-free", filling: "text-filling", full: "text-full" };

function useLaneText(zone: ZoneDTO) {
  const { t } = useI18n();
  const parts: string[] = [];
  // Skip the landmark when the lane is already named after it ("Lane near Sitabuldi Fort").
  if (zone.landmark && !zone.nameEn.toLowerCase().includes(zone.landmark.toLowerCase())) parts.push(t("drv.lane.near", { place: zone.landmark }));
  if (zone.joinsMainRoad) parts.push(t("drv.lane.off", { road: zone.joinsMainRoad }));
  const fee = zone.feePerHour > 0 ? t("fee.perHour", { n: zone.feePerHour }) : t("fee.free");
  return { sub: parts.join(" · "), fee };
}

/** One lane in the list: a road-paint rail in its status colour, name, where it is, walk, fee, trust; big free count on the right. */
export function LaneRow({ zone, walk, selected, onSelect }: { zone: ZoneDTO; walk: number; selected: boolean; onSelect: () => void }) {
  const { t, lang } = useI18n();
  const { sub, fee } = useLaneText(zone);
  const a = zone.availability;
  return (
    <li className={`relative flex items-stretch transition-colors ${selected ? "bg-accent-soft" : "hover:bg-surface"}`}>
      <span className="absolute inset-y-3 left-0 w-1 rounded-r-full" style={{ background: STATUS_COLOR[a.status] }} aria-hidden />
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className="flex min-w-0 flex-1 items-start gap-3 py-4 pl-5 pr-1 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[17px] font-semibold leading-snug text-ink">{localName(zone, lang)}</div>
          {sub && <div className="mt-0.5 truncate text-sm text-muted">{sub}</div>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <StatusMark status={a.status} size="sm" className="text-sm" />
            <span className="font-medium text-ink">{t("time.walkMin", { n: walk })}</span>
            <span className="text-muted">{fee}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            {zone.verifiedByNmc ? (
              <span className="inline-flex items-center gap-1 font-medium text-ink">
                <CheckIcon size={14} className="text-accent" />
                {t("badge.nmcVerified")}
              </span>
            ) : (
              <span>{t("badge.proposed")}</span>
            )}
            {isCameraLane(zone) ? <CameraLiveLine zone={zone} /> : <ConfidenceLine availability={a} />}
          </div>
        </div>
        <div className="shrink-0 pt-0.5 text-right" aria-label={t("spots.ofCapacity", { free: a.freeSpots, cap: a.capacity })}>
          <div className={`gp-num text-[34px] font-semibold ${STATUS_TEXT[a.status]}`}>
            <AnimatedNumber value={a.freeSpots} />
          </div>
          <div className="mt-1 text-[13px] text-muted">{t("drv.lane.ofCap", { cap: a.capacity })}</div>
        </div>
      </button>
      <div className="flex shrink-0 items-start pr-2 pt-3">
        <SaveLaneButton zoneId={zone.id} names={zone} className="h-11 min-w-11" />
      </div>
    </li>
  );
}

/** Full detail of one lane: status, listen, navigate, park, forecast, report, rules and trust notes. */
export function LaneDetail({
  zone,
  vehicle,
  walk,
  walkText,
  mitra,
  onClose,
  onChanged,
  showPageLink = true,
}: {
  zone: ZoneDTO;
  vehicle: Vehicle;
  walk: number;
  /** Full walking text, e.g. "3 min walk from you". */
  walkText?: string;
  mitra?: { name: string; shopName: string | null } | null;
  onClose?: () => void;
  onChanged?: () => void;
  showPageLink?: boolean;
}) {
  const { t, lang } = useI18n();
  const { sub, fee } = useLaneText(zone);
  const a = zone.availability;
  const name = localName(zone, lang);
  const walkLine = walkText ?? t("time.walkMin", { n: walk });

  const safety: string[] = [];
  if (zone.lit) safety.push(t("badge.lit"));
  if (zone.watched) safety.push(t("drv.detail.watched"));

  const spoken = [name, t(`status.${a.status}`), t("drv.listen.spots", { free: a.freeSpots, cap: a.capacity }), walkLine].join(". ");

  return (
    <div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight text-ink">{name}</h2>
          {sub && <p className="mt-1 text-[15px] text-muted">{sub}</p>}
        </div>
        <SaveLaneButton zoneId={zone.id} names={zone} className="-mt-1 h-11 min-w-11" />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("action.close")}
            className="gp-press -mr-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-wash hover:text-ink"
          >
            <CloseIcon />
          </button>
        )}
      </div>

      {/* Status: the big number is the answer */}
      <div className="mt-5">
        <div className="flex items-end gap-3">
          <div className={`gp-num text-[64px] font-semibold ${STATUS_TEXT[a.status]}`} aria-hidden>
            <AnimatedNumber value={a.freeSpots} />
          </div>
          <div className="pb-1.5 text-[15px] leading-snug">
            <div className="font-semibold text-ink">{t("drv.detail.ofCap", { cap: a.capacity })}</div>
            <div className="text-muted">{t(`drv.detail.free.${vehicle}`)}</div>
          </div>
        </div>
        <p className="sr-only">{t("spots.ofCapacity", { free: a.freeSpots, cap: a.capacity })}</p>
        <OccupancyBar occupancy={a.occupancy} status={a.status} className="mt-3 h-1.5" />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusMark status={a.status} size="lg" />
            {isCameraLane(zone) ? <CameraLiveLine zone={zone} /> : <ConfidenceLine availability={a} />}
          </div>
          <SpeakButton text={spoken} className="h-11 rounded-xl" />
        </div>
      </div>

      <CameraBlock zone={zone} className="mt-6" />

      <div className="mt-6 space-y-3">
        <a href={navigateUrl(zone.entry.lat, zone.entry.lng)} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "xl", "w-full")}>
          <NavIcon />
          {t("drv.navigate")}
        </a>
        <ParkButton zone={zone} onChange={onChanged} />
      </div>

      <ForecastStrip zoneId={zone.id} vehicle={vehicle} className="mt-8 border-t border-line pt-6" />

      <section className="mt-8 border-t border-line pt-6">
        <h3 className="text-[17px] font-semibold text-ink">{t("drv.report.ask")}</h3>
        <p className="mb-3 mt-0.5 text-[15px] text-muted">{t("drv.report.why")}</p>
        <ReportButtons zoneId={zone.id} source="driver" onDone={() => onChanged?.()} />
      </section>

      <section className="mt-6">
        <h3 className="gp-kicker text-muted">{t("drv.detail.facts")}</h3>
        <dl className="mt-2 divide-y divide-line border-y border-line text-[15px]">
          <Fact label={t("drv.detail.walk")} value={walkLine} />
          <Fact label={t("drv.detail.hours")} value={zone.hours.replace("-", "–")} />
          <Fact label={t("drv.detail.fee")} value={fee} />
          <Fact label={t("drv.detail.spaces")} value={t("drv.detail.spacesValue", { car: zone.capacity4w, bike: zone.capacity2w })} />
          <Fact label={t("drv.detail.legal")} value={zone.verifiedByNmc ? `✓ ${t("badge.nmcVerified")}` : t("drv.detail.proposed")} />
          {zone.rules && <Fact label={t("drv.detail.rules")} value={zone.rules} />}
          {(zone.hasMitra || mitra) && (
            <Fact label={t("badge.mitra")} value={mitra ? `${mitra.name}${mitra.shopName ? `, ${mitra.shopName}` : ""}` : t("drv.detail.mitraYes")} />
          )}
          <Fact label={t("drv.detail.safety")} value={safety.length ? safety.join(" · ") : t("drv.detail.safetyNone")} />
        </dl>
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {showPageLink ? (
          <Link href={`/zone/${zone.id}`} className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-accent hover:underline">
            {t("drv.detail.openPage")}
            <ChevronIcon size={16} />
          </Link>
        ) : (
          <span />
        )}
        <FlagLaneButton zoneId={zone.id} className="min-h-11" />
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 py-3">
      <dt className="w-28 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 text-ink">{value}</dd>
    </div>
  );
}
