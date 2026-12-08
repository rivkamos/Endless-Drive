import { describe, it, expect } from "vitest";
import { buildStandings, loadPersonalBest, recordRace } from "../src/lib/race/results";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("buildStandings", () => {
  it("orders finishers by total time, then unfinished by progress", () => {
    const s = buildStandings([
      { name: "slow", self: false, lapTimes: [70, 70, 70], progress: 7500 },
      { name: "me", self: true, lapTimes: [60, 65, 62], progress: 7500 },
      { name: "far", self: false, lapTimes: [60, 60], progress: 6000 },
      { name: "near", self: false, lapTimes: [60], progress: 3000 },
    ]);
    expect(s.map((r) => r.name)).toEqual(["me", "slow", "far", "near"]);
    expect(s.map((r) => r.place)).toEqual([1, 2, 3, 4]);
    expect(s[0].total).toBe(187);
    expect(s[0].best).toBe(60);
    expect(s[2].total).toBeNull();
  });
});

describe("personal best", () => {
  it("is empty without storage data or with corrupt data", () => {
    expect(loadPersonalBest(memory())).toEqual({ bestLap: null, bestRace: null });
    expect(loadPersonalBest({ getItem: () => "{oops" })).toEqual({ bestLap: null, bestRace: null });
  });
  it("saves the first race as a record and reloads it", () => {
    const st = memory();
    const r = recordRace(st, [62, 60, 61], 183);
    expect(r.newBestLap && r.newBestRace).toBe(true);
    expect(loadPersonalBest(st)).toEqual({ bestLap: 60, bestRace: 183 });
  });
  it("only improves, per category", () => {
    const st = memory();
    recordRace(st, [62, 60, 61], 183);
    const r = recordRace(st, [59, 70, 70], 199);
    expect(r.newBestLap).toBe(true);
    expect(r.newBestRace).toBe(false);
    expect(loadPersonalBest(st)).toEqual({ bestLap: 59, bestRace: 183 });
  });
});
