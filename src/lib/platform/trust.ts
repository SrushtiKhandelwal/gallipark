// Trust basics (PRD S4). Pure functions: no DB, no clock reads.
//
// Two simple, explainable checks on crowd reports:
//
// 1. Conflict detection: two *different* devices say opposite things ("Free" vs "Full")
//    about the same lane within a few minutes. One of them is probably wrong (or the lane
//    really flipped). We surface these to NMC instead of silently averaging them.
//
// 2. Device reputation: for each report, look at what *other* devices said about the same
//    lane within ±10 minutes (their consensus). A device that usually agrees with everyone
//    else earns a higher score; one that usually contradicts others earns a lower one.
//    Scores use Laplace smoothing, so a brand-new device starts neutral (0.5).
//
// How this could plug into the availability engine (src/lib/availability.ts, not changed here):
//   - Load reports with their deviceHash, run deviceReputation() over the last day,
//     and multiply SOURCE_TRUST[source] by reputation.trustMultiplier (0.5 .. 1.5)
//     inside computeAvailability's weighting loop.
//   - Optionally drop reports that are part of a conflict *and* come from a device with
//     score < 0.3, so one spammer cannot flip a lane to "Full".

import type { ReportSource, ZoneStatus } from "@/lib/availability";

export type TrustReport = {
  id?: number;
  zoneId: number;
  status: ZoneStatus;
  source: ReportSource;
  deviceHash: string;
  createdAt: Date;
};

/** Opposite statuses (free vs full) within this many minutes count as a conflict. */
export const CONFLICT_WINDOW_MIN = 5;
/** Window either side of a report used to build the consensus of other devices. */
export const CONSENSUS_WINDOW_MIN = 10;

const RANK: Record<ZoneStatus, number> = { free: 0, filling: 1, full: 2 };

export type ZoneConflict = {
  zoneId: number;
  /** Number of conflicting pairs (different devices, free vs full, within the window) */
  pairs: number;
  /** Distinct devices involved */
  devices: number;
  firstAt: string;
  lastAt: string;
  /** How many reports of each status are involved */
  statuses: Record<ZoneStatus, number>;
};

/**
 * Lanes where different devices reported opposite statuses (Free vs Full)
 * within `windowMin` minutes of each other. Sorted by most recent conflict first.
 */
export function detectConflicts(reports: TrustReport[], windowMin = CONFLICT_WINDOW_MIN): ZoneConflict[] {
  const windowMs = windowMin * 60000;
  const byZone = groupBy(reports, (r) => r.zoneId);
  const out: ZoneConflict[] = [];

  for (const [zoneId, list] of byZone) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    let pairs = 0;
    const involved = new Set<TrustReport>();
    // Two-pointer sweep: only compare reports inside the time window.
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (b.createdAt.getTime() - a.createdAt.getTime() > windowMs) break;
        if (a.deviceHash === b.deviceHash) continue;
        if (Math.abs(RANK[a.status] - RANK[b.status]) < 2) continue; // only free vs full
        pairs++;
        involved.add(a);
        involved.add(b);
      }
    }
    if (!pairs) continue;
    const times = [...involved].map((r) => r.createdAt.getTime());
    const statuses: Record<ZoneStatus, number> = { free: 0, filling: 0, full: 0 };
    for (const r of involved) statuses[r.status]++;
    out.push({
      zoneId,
      pairs,
      devices: new Set([...involved].map((r) => r.deviceHash)).size,
      firstAt: new Date(Math.min(...times)).toISOString(),
      lastAt: new Date(Math.max(...times)).toISOString(),
      statuses,
    });
  }
  return out.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export type DeviceReputation = {
  deviceHash: string;
  reports: number;
  /** Reports that had a consensus of other devices to compare against */
  compared: number;
  /** Agreement points: 1 for same status, 0.5 for neighbouring status, 0 for opposite */
  agreement: number;
  /** Smoothed agreement share, 0..1 (0.5 = neutral / unknown) */
  score: number;
  /** Suggested multiplier for this device's report weight, 0.5..1.5 */
  trustMultiplier: number;
};

/**
 * Per-device reputation from agreement with the consensus of *other* devices
 * on the same lane within ±`windowMin` minutes.
 */
export function deviceReputation(reports: TrustReport[], windowMin = CONSENSUS_WINDOW_MIN): Map<string, DeviceReputation> {
  const windowMs = windowMin * 60000;
  const byZone = groupBy(reports, (r) => r.zoneId);
  const acc = new Map<string, { reports: number; compared: number; agreement: number }>();

  for (const list of byZone.values()) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    let lo = 0;
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      const entry = acc.get(r.deviceHash) ?? { reports: 0, compared: 0, agreement: 0 };
      entry.reports++;

      // Advance the window start, then collect neighbours from other devices.
      while (list[lo].createdAt.getTime() < r.createdAt.getTime() - windowMs) lo++;
      let sum = 0;
      let n = 0;
      for (let j = lo; j < list.length; j++) {
        const o = list[j];
        if (o.createdAt.getTime() > r.createdAt.getTime() + windowMs) break;
        if (o.deviceHash === r.deviceHash) continue;
        sum += RANK[o.status];
        n++;
      }
      if (n > 0) {
        const consensus = Math.round(sum / n); // 0 free, 1 filling, 2 full
        const diff = Math.abs(consensus - RANK[r.status]);
        entry.compared++;
        entry.agreement += diff === 0 ? 1 : diff === 1 ? 0.5 : 0;
      }
      acc.set(r.deviceHash, entry);
    }
  }

  const out = new Map<string, DeviceReputation>();
  for (const [deviceHash, e] of acc) {
    // Laplace smoothing: one imaginary agreement and one disagreement.
    const score = (e.agreement + 1) / (e.compared + 2);
    out.set(deviceHash, {
      deviceHash,
      ...e,
      score: round2(score),
      trustMultiplier: round2(0.5 + score),
    });
  }
  return out;
}

function groupBy<T, K>(items: T[], key: (t: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const it of items) {
    const k = key(it);
    const list = m.get(k);
    if (list) list.push(it);
    else m.set(k, [it]);
  }
  return m;
}

function round2(v: number) {
  return Math.round(v * 100) / 100;
}
