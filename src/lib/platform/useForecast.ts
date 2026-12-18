"use client";

import { useMemo } from "react";
import type { Vehicle } from "@/lib/types";
import { useLive } from "@/lib/useLive";
import type { AreaForecastItem, AreaForecastResponse, ZoneForecastResponse } from "./forecast";

/** Next-3-hours forecast for one lane, refreshed every minute. */
export function useZoneForecast(zoneId: number | null, vehicle: Vehicle) {
  return useLive<ZoneForecastResponse>(zoneId ? `/api/zones/${zoneId}/forecast?vehicle=${vehicle}` : null, 60000);
}

/**
 * Predicted status of every lane in an area `inMin` minutes from now.
 * Returns null while inMin is 0 (use the live availability then) or while loading,
 * so the area list can do: `const at = forecast?.get(zone.id) ?? zone.availability`.
 */
export function useAreaForecast(areaId: string | null, vehicle: Vehicle, inMin: number): Map<number, AreaForecastItem> | null {
  const url = areaId && inMin > 0 ? `/api/zones/forecast?area=${encodeURIComponent(areaId)}&in=${inMin}&vehicle=${vehicle}` : null;
  const { data } = useLive<AreaForecastResponse>(url, 60000);
  return useMemo(() => {
    if (!url || !data || data.inMin !== inMin || data.vehicle !== vehicle) return null;
    return new Map(data.zones.map((z) => [z.zoneId, z]));
  }, [url, data, inMin, vehicle]);
}
