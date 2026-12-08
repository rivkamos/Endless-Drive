/**
 * Pure race logic: lap counting, ranking, countdown and time formatting.
 * No rendering or timing dependencies; callers pass distances and clock values in.
 */

export const LAP_CONFIG = {
  totalLaps: 3,
  /** Largest per-update advance (metres) accepted as real driving. Bigger jumps are shortcuts or teleports. */
  maxStep: 100,
  /** Seconds of the "3, 2, 1" before GO. */
  countdownSeconds: 3,
  /** How long the GO label stays on screen, seconds. */
  goSeconds: 1,
} as const;

export interface LapState {
  readonly trackLength: number;
  /** Last seen distance along the track, in [0, trackLength). */
  readonly lastDistance: number;
  /** Last seen race time, seconds. */
  readonly lastTime: number;
  /** Net forward distance driven in the current lap; negative when behind the start line. */
  readonly progress: number;
  /** Current lap, 1-based, capped at totalLaps. */
  readonly lap: number;
  readonly lapTimes: readonly number[];
  /** Race time at which the current lap began. */
  readonly lapStart: number;
  readonly finished: boolean;
}

export function createLapState(trackLength: number, distance = 0, time = 0, progress = 0): LapState {
  return { trackLength, lastDistance: distance, lastTime: time, progress, lap: 1, lapTimes: [], lapStart: time, finished: false };
}

/**
 * Advances lap tracking. Progress is the net forward distance since the start line, so driving backwards
 * undoes progress (no double counting), and jumps larger than `maxStep` (shortcuts, teleports) are ignored.
 * A lap scores only once a full track length has been driven.
 */
export function updateLaps(s: LapState, distance: number, time: number): LapState {
  if (s.finished) return { ...s, lastDistance: distance, lastTime: time };
  const L = s.trackLength;
  let delta = distance - s.lastDistance;
  if (delta > L / 2) delta -= L;
  else if (delta < -L / 2) delta += L;
  if (Math.abs(delta) > LAP_CONFIG.maxStep) delta = 0;

  const progress = s.progress + delta;
  if (progress < L) return { ...s, lastDistance: distance, lastTime: time, progress };

  // Lap complete: interpolate the crossing time inside this update.
  const frac = delta > 0 ? (L - s.progress) / delta : 1;
  const crossing = s.lastTime + (time - s.lastTime) * Math.min(Math.max(frac, 0), 1);
  const lapTimes = [...s.lapTimes, crossing - s.lapStart];
  const finished = lapTimes.length >= LAP_CONFIG.totalLaps;
  return {
    ...s,
    lastDistance: distance,
    lastTime: time,
    progress: progress - L,
    lap: finished ? LAP_CONFIG.totalLaps : s.lap + 1,
    lapTimes,
    lapStart: crossing,
    finished,
  };
}

export function bestLap(s: LapState): number | null {
  return s.lapTimes.length ? Math.min(...s.lapTimes) : null;
}

/** Total race progress in metres (completed laps plus the current one). */
export function totalProgress(s: LapState): number {
  return s.lapTimes.length * s.trackLength + s.progress;
}

/** 1-based rank of `index` among the given total progress values (higher is ahead). */
export function rankOf(progresses: readonly number[], index: number): number {
  return progresses.filter((p) => p > progresses[index]).length + 1;
}

export interface CountdownPhase {
  label: "3" | "2" | "1" | "GO" | "";
  beep: "low" | "high" | null;
  racing: boolean;
}

/** Countdown phase at `elapsed` seconds since the countdown began. The race clock starts at GO. */
export function countdownPhase(elapsed: number): CountdownPhase {
  const n = LAP_CONFIG.countdownSeconds;
  if (elapsed < n) {
    const left = n - Math.floor(elapsed);
    return { label: String(left) as "3" | "2" | "1", beep: "low", racing: false };
  }
  if (elapsed < n + LAP_CONFIG.goSeconds) return { label: "GO", beep: "high", racing: true };
  return { label: "", beep: null, racing: true };
}

/** Formats seconds as m:ss.cc; null renders as a placeholder. */
export function formatTime(seconds: number | null): string {
  if (seconds === null) return "-:--.--";
  const total = Math.round(seconds * 100);
  const m = Math.floor(total / 6000);
  const s = Math.floor((total % 6000) / 100);
  const c = total % 100;
  return `${m}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}
