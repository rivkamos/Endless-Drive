/** Pure results logic: final standings and the local personal best. */
import { LAP_CONFIG } from "./laps";

export interface Racer {
  name: string;
  self: boolean;
  lapTimes: readonly number[];
  /** Total race progress in metres, used to order racers who have not finished. */
  progress: number;
}

export interface Standing {
  place: number;
  name: string;
  self: boolean;
  finished: boolean;
  lapTimes: readonly number[];
  /** Total race time; null when the racer has not finished. */
  total: number | null;
  best: number | null;
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** Finishers first by total time, then the rest by distance covered. Ties keep input order. */
export function buildStandings(racers: readonly Racer[]): Standing[] {
  const rows = racers.map((r) => {
    const finished = r.lapTimes.length >= LAP_CONFIG.totalLaps;
    return {
      name: r.name, self: r.self, finished, lapTimes: r.lapTimes,
      total: finished ? sum(r.lapTimes) : null,
      best: r.lapTimes.length ? Math.min(...r.lapTimes) : null,
      progress: r.progress,
    };
  });
  rows.sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished) return (a.total as number) - (b.total as number);
    return b.progress - a.progress;
  });
  return rows.map(({ progress: _p, ...row }, i) => ({ ...row, place: i + 1 }));
}

const PB_KEY = "endless-drive:personal-best";

export interface PersonalBest { bestLap: number | null; bestRace: number | null }

export function loadPersonalBest(storage: Pick<Storage, "getItem">): PersonalBest {
  try {
    const v = JSON.parse(storage.getItem(PB_KEY) ?? "null");
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null);
    if (v && typeof v === "object") return { bestLap: num(v.bestLap), bestRace: num(v.bestRace) };
  } catch {
    // corrupt storage counts as no record
  }
  return { bestLap: null, bestRace: null };
}

export interface PbUpdate { pb: PersonalBest; newBestLap: boolean; newBestRace: boolean }

/** Compares a finished race with the stored best and persists any improvement. */
export function recordRace(
  storage: Pick<Storage, "getItem" | "setItem">,
  lapTimes: readonly number[],
  total: number,
): PbUpdate {
  const prev = loadPersonalBest(storage);
  const lap = lapTimes.length ? Math.min(...lapTimes) : null;
  const newBestLap = lap !== null && (prev.bestLap === null || lap < prev.bestLap);
  const newBestRace = prev.bestRace === null || total < prev.bestRace;
  const pb = { bestLap: newBestLap ? lap : prev.bestLap, bestRace: newBestRace ? total : prev.bestRace };
  if (newBestLap || newBestRace) {
    try { storage.setItem(PB_KEY, JSON.stringify(pb)); } catch { /* storage full or blocked: keep playing */ }
  }
  return { pb, newBestLap, newBestRace };
}
