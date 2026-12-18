"use client";

// Small localStorage-backed hooks for platform features (arrival time, saved lanes, install
// prompt). Same pattern as src/lib/driver/store.ts: useSyncExternalStore so every component
// re-renders when a value changes, in this tab (notify) or another tab ("storage" event).
// Server render always sees the default (null), so there is no hydration mismatch.

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { ARRIVAL_OPTIONS, type ArrivalOffset } from "./forecast";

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

export function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string | null) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* private mode or storage full: keep going */
  }
  notify();
}

/** Raw string from localStorage, reactive. null on the server and before hydration. */
export function useLocalValue(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readLocal(key),
    () => null,
  );
}

// ---- Arrival offset ("Arriving: Now / 20 min / 40 min / 1 h") ----

const ARRIVE_KEY = "gp.arriveIn";

/**
 * Minutes until the driver expects to arrive (0, 20, 40 or 60), remembered in localStorage
 * under gp.arriveIn. Use it to sort lanes by predicted availability at arrival time.
 */
export function useArrivalOffset(): [ArrivalOffset, (m: ArrivalOffset) => void] {
  const raw = useLocalValue(ARRIVE_KEY);
  const n = Number(raw);
  const value = ((ARRIVAL_OPTIONS as readonly number[]).includes(n) ? n : 0) as ArrivalOffset;
  const set = useCallback((m: ArrivalOffset) => writeLocal(ARRIVE_KEY, m === 0 ? null : String(m)), []);
  return [value, set];
}

// ---- Saved lanes (star a lane, see it on the home screen and offline) ----

const SAVED_KEY = "gp.saved";
const MAX_SAVED = 20;

export type SavedLane = { id: number; nameEn?: string; nameHi?: string; nameMr?: string; areaId?: string; savedAt: number };

function parseSaved(raw: string | null): SavedLane[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    // Accept both [3, 7] (ids only) and [{id: 3, …}] shapes.
    return arr
      .map((v): SavedLane | null => (typeof v === "number" ? { id: v, savedAt: 0 } : v && typeof v.id === "number" ? (v as SavedLane) : null))
      .filter((v): v is SavedLane => v !== null);
  } catch {
    return [];
  }
}

export type SavedLaneNames = { nameEn: string; nameHi: string; nameMr: string; areaId?: string };

/** Starred lanes, newest first. `toggle(id, names?)` adds or removes; names let the offline page show them. */
export function useSavedLanes() {
  const raw = useLocalValue(SAVED_KEY);
  const lanes = useMemo(() => parseSaved(raw), [raw]);
  const ids = useMemo(() => new Set(lanes.map((l) => l.id)), [lanes]);

  const toggle = useCallback((id: number, names?: SavedLaneNames) => {
    const current = parseSaved(readLocal(SAVED_KEY));
    const next = current.some((l) => l.id === id)
      ? current.filter((l) => l.id !== id)
      : [{ id, ...names, savedAt: Date.now() }, ...current].slice(0, MAX_SAVED);
    writeLocal(SAVED_KEY, next.length ? JSON.stringify(next) : null);
  }, []);

  const isSaved = useCallback((id: number) => ids.has(id), [ids]);
  return { lanes, isSaved, toggle };
}
