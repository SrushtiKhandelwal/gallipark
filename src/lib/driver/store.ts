"use client";

// Tiny browser-storage store for the driver pages. Values live in localStorage /
// sessionStorage and every component reading them re-renders when they change
// (in this tab via notify(), in other tabs via the "storage" event).

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { postJson } from "@/lib/device";
import type { Lang } from "@/lib/i18n/types";
import type { Vehicle, ZoneDTO } from "@/lib/types";

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function notify() {
  listeners.forEach((l) => l());
}

function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: string | null) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* private mode: keep going */
  }
  notify();
}

function useLocal(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => readLocal(key),
    () => null,
  );
}

// ---- Vehicle (2W / 4W), remembered everywhere ----

const VEHICLE_KEY = "gp.vehicle";

export function useVehicle(): [Vehicle, (v: Vehicle) => void] {
  const raw = useLocal(VEHICLE_KEY);
  const vehicle: Vehicle = raw === "2w" ? "2w" : "4w";
  const set = useCallback((v: Vehicle) => writeLocal(VEHICLE_KEY, v), []);
  return [vehicle, set];
}

// ---- Easy mode (big buttons, voice first) ----

const EASY_KEY = "gp.easy";

export function useEasyMode(): [boolean, (on: boolean) => void] {
  const raw = useLocal(EASY_KEY);
  const set = useCallback((on: boolean) => writeLocal(EASY_KEY, on ? "1" : null), []);
  return [raw === "1", set];
}

// ---- Search start (for the search-time metric) ----

const SEARCH_KEY = "gp.searchStartedAt";

/** Remember when this search began. Keeps an earlier start if it is under 45 minutes old. */
export function markSearchStart() {
  try {
    const cur = window.sessionStorage.getItem(SEARCH_KEY);
    if (cur && Date.now() - Date.parse(cur) < 45 * 60000) return;
    window.sessionStorage.setItem(SEARCH_KEY, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

/** Log a search for the NMC metrics. Never blocks or throws. */
export function logSearch(input: { areaId: string | null; query?: string; lang: Lang; voice: boolean }) {
  postJson("/api/searches", { ...input, query: input.query?.slice(0, 200) }).catch(() => {});
}

// ---- Current parking (one at a time) ----

const PARKED_KEY = "gp.parked";

export type Parked = {
  checkinId: number;
  zoneId: number;
  parkedAt: string;
  zoneName: string;
  names?: { nameEn: string; nameHi: string; nameMr: string };
  areaId?: string;
};

export function useParked(): Parked | null {
  const raw = useLocal(PARKED_KEY);
  return useMemo(() => {
    if (!raw) return null;
    try {
      const p = JSON.parse(raw) as Parked;
      return typeof p?.checkinId === "number" && typeof p?.zoneId === "number" ? p : null;
    } catch {
      return null;
    }
  }, [raw]);
}

/** "I parked here": opens a check-in on the server and remembers it. */
export async function checkIn(zone: ZoneDTO, vehicle: Vehicle) {
  let searchStartedAt: string | null = null;
  try {
    searchStartedAt = window.sessionStorage.getItem(SEARCH_KEY);
  } catch {
    /* ignore */
  }
  const res = await postJson<{ checkin: { id: number; parkedAt: string } }>("/api/checkins", {
    zoneId: zone.id,
    vehicle,
    ...(searchStartedAt ? { searchStartedAt } : {}),
  });
  try {
    window.sessionStorage.removeItem(SEARCH_KEY);
  } catch {
    /* ignore */
  }
  const parked: Parked = {
    checkinId: res.checkin.id,
    zoneId: zone.id,
    parkedAt: res.checkin.parkedAt ?? new Date().toISOString(),
    zoneName: zone.nameEn,
    names: { nameEn: zone.nameEn, nameHi: zone.nameHi, nameMr: zone.nameMr },
    areaId: zone.areaId,
  };
  writeLocal(PARKED_KEY, JSON.stringify(parked));
  return parked;
}

/** "I left": closes the check-in. If the server no longer has it open, just forget it. */
export async function leaveParking(p: Parked) {
  try {
    await postJson(`/api/checkins/${p.checkinId}/leave`, {});
  } catch (e) {
    if (!/no open check-in/i.test((e as Error).message)) throw e;
  }
  writeLocal(PARKED_KEY, null);
}

// ---- Online / offline ----

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}
