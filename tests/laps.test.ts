import { describe, it, expect } from "vitest";
import { buildTrack } from "../src/lib/track/track";
import {
  createLapState, updateLaps, bestLap, rankOf, countdownPhase, formatTime, LAP_CONFIG,
} from "../src/lib/race/laps";

const track = buildTrack();
const L = track.length;

/** Feeds distances (metres along the track) at 0.1 s intervals. */
function drive(distances: number[], start = createLapState(L)) {
  let s = start;
  let t = 0;
  for (const d of distances) {
    t += 0.1;
    s = updateLaps(s, d, t);
  }
  return s;
}
const ramp = (from: number, to: number, step = 5) => {
  const out: number[] = [];
  const dir = to >= from ? 1 : -1;
  for (let d = from; dir * (to - d) > 0; d += dir * step) out.push(((d % L) + L) % L);
  out.push(((to % L) + L) % L);
  return out;
};

describe("laps", () => {
  it("starts on lap 1 with no times", () => {
    const s = createLapState(L);
    expect(s.lap).toBe(1);
    expect(s.lapTimes).toEqual([]);
    expect(s.finished).toBe(false);
  });
  it("registers a lap when the start line is crossed after a full circuit", () => {
    const s = drive(ramp(0, L + 20));
    expect(s.lapTimes).toHaveLength(1);
    expect(s.lap).toBe(2);
    expect(s.lapTimes[0]).toBeGreaterThan(0);
  });
  it("interpolates the crossing time between updates", () => {
    // 50 m per 1 s step, then a final step that ends 20 m past the line.
    let s = createLapState(L, 0, 0);
    let d = 0;
    let t = 0;
    while (d + 50 < L) { d += 50; t += 1; s = updateLaps(s, d, t); }
    const toLine = L - d;
    s = updateLaps(s, 20, t + 1);
    expect(s.lapTimes).toHaveLength(1);
    expect(s.lapTimes[0]).toBeCloseTo(t + toLine / (toLine + 20), 5);
  });
  it("does not count the first step backwards over the line as a lap", () => {
    const s = drive([L - 5, L - 10, 0, 5, 10]);
    expect(s.lapTimes).toEqual([]);
    expect(s.lap).toBe(1);
  });
  it("reversing over the line and back does not score a lap", () => {
    const s = drive([...ramp(0, 200), ...ramp(200, -20), ...ramp(-20, 100)]);
    expect(s.lapTimes).toEqual([]);
  });
  it("a shortcut jump forward does not score a lap", () => {
    const s = drive([...ramp(0, 600), ...ramp(L - 300, L - 1), 0, 10]);
    expect(s.lapTimes).toEqual([]);
    expect(s.lap).toBe(1);
  });
  it("jumping across the line without driving the circuit does not score", () => {
    const s = drive([...ramp(0, 100), L - 100, L - 90, 0, 10]);
    expect(s.lapTimes).toEqual([]);
  });
  it("finishes after the configured number of laps and ignores further crossings", () => {
    const s = drive(ramp(0, L * (LAP_CONFIG.totalLaps + 1)));
    expect(s.lapTimes).toHaveLength(LAP_CONFIG.totalLaps);
    expect(s.finished).toBe(true);
    expect(s.lap).toBe(LAP_CONFIG.totalLaps);
  });
  it("tracks the best lap", () => {
    const s = { ...createLapState(L), lapTimes: [80, 72.5, 90] };
    expect(bestLap(s)).toBe(72.5);
    expect(bestLap(createLapState(L))).toBeNull();
  });
});

describe("rankOf", () => {
  it("ranks by total progress, highest first", () => {
    expect(rankOf([5000, 4000, 7000], 0)).toBe(2);
    expect(rankOf([5000, 4000, 7000], 2)).toBe(1);
    expect(rankOf([3000], 0)).toBe(1);
  });
});

describe("countdown", () => {
  it("counts 3, 2, 1, GO and then releases the race", () => {
    expect(countdownPhase(0.2)).toMatchObject({ label: "3", beep: "low", racing: false });
    expect(countdownPhase(1.2).label).toBe("2");
    expect(countdownPhase(2.2).label).toBe("1");
    expect(countdownPhase(3.2)).toMatchObject({ label: "GO", beep: "high", racing: true });
    expect(countdownPhase(5).label).toBe("");
    expect(countdownPhase(5).racing).toBe(true);
  });
});

describe("formatTime", () => {
  it("formats as m:ss.cc", () => {
    expect(formatTime(0)).toBe("0:00.00");
    expect(formatTime(72.5)).toBe("1:12.50");
    expect(formatTime(null)).toBe("-:--.--");
  });
});
