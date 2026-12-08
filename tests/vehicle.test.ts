import { describe, it, expect } from "vitest";
import {
  createVehicleState, stepVehicle, forwardSpeed, lateralSpeed, speedKmh, surfaceFromTrack,
  NO_INPUT, type Surface, type VehicleInput, type VehicleState,
} from "../src/lib/vehicle/sim";
import { VEHICLE_CONFIG, VEHICLE_PROFILES } from "../src/lib/vehicle/config";
import { buildTrack } from "../src/lib/track/track";

const DT = VEHICLE_CONFIG.fixedDt;
const road: Surface = { offset: 0, inwardX: 0, inwardZ: 0, roadHalfWidth: 6 };
const deepSnow: Surface = { ...road, offset: 8 };
const full: VehicleInput = { ...NO_INPUT, throttle: 1 };

function run(s: VehicleState, input: VehicleInput, seconds: number, surface: Surface = road, profile = VEHICLE_PROFILES.balanced) {
  let st = s;
  for (let i = 0; i < Math.round(seconds / DT); i++) st = stepVehicle(st, input, DT, surface, profile);
  return st;
}

function atSpeed(kmh: number): VehicleState {
  const v = kmh / 3.6;
  return { ...createVehicleState(), vz: v, gear: 3, rpm: 4000 };
}

describe("vehicle simulation", () => {
  it("is deterministic", () => {
    const a = run(createVehicleState(), { ...full, steer: 0.3 }, 5);
    const b = run(createVehicleState(), { ...full, steer: 0.3 }, 5);
    expect(a).toEqual(b);
  });

  it("accelerates forward with throttle and coasts down without it", () => {
    const fast = run(createVehicleState(), full, 3);
    expect(forwardSpeed(fast)).toBeGreaterThan(10);
    const slow = run(fast, NO_INPUT, 3);
    expect(forwardSpeed(slow)).toBeLessThan(forwardSpeed(fast));
  });

  it("reaches roughly 220 km/h as the top speed of the fast profile and never exceeds it", () => {
    const s = run(createVehicleState(), full, 60, road, VEHICLE_PROFILES.fast);
    expect(speedKmh(s)).toBeGreaterThan(205);
    expect(speedKmh(s)).toBeLessThanOrEqual(221);
  });

  it("brakes to a stop without reversing", () => {
    const s = run(atSpeed(100), { ...NO_INPUT, brake: 1 }, 6);
    expect(speedKmh(s)).toBeCloseTo(0, 1);
    expect(forwardSpeed(s)).toBeGreaterThanOrEqual(0);
  });

  it("turns right with positive steer and left with negative steer", () => {
    expect(run(atSpeed(60), { ...NO_INPUT, steer: 1 }, 1).heading).toBeGreaterThan(0.2);
    expect(run(atSpeed(60), { ...NO_INPUT, steer: -1 }, 1).heading).toBeLessThan(-0.2);
  });

  it("cannot steer while standing still", () => {
    expect(run(createVehicleState(), { ...NO_INPUT, steer: 1 }, 1).heading).toBe(0);
  });

  it("slides more when entering a corner fast than slowly", () => {
    const slideAt = (kmh: number) => {
      let s = atSpeed(kmh);
      let peak = 0;
      for (let i = 0; i < 60; i++) {
        s = stepVehicle(s, { ...NO_INPUT, steer: 1 }, DT, road);
        peak = Math.max(peak, Math.abs(lateralSpeed(s)));
      }
      return peak;
    };
    expect(slideAt(180)).toBeGreaterThan(slideAt(40) * 2);
    expect(slideAt(180)).toBeGreaterThan(2);
  });

  it("the handbrake increases sliding and sheds speed", () => {
    const grip = run(atSpeed(100), { ...NO_INPUT, steer: 1, throttle: 0.5 }, 0.8);
    const drift = run(atSpeed(100), { ...NO_INPUT, steer: 1, throttle: 0.5, handbrake: true }, 0.8);
    expect(Math.abs(lateralSpeed(drift))).toBeGreaterThan(Math.abs(lateralSpeed(grip)) * 1.5);
    expect(speedKmh(drift)).toBeLessThan(speedKmh(grip));
  });

  it("the stable profile slides less than the fast profile", () => {
    const input = { ...NO_INPUT, steer: 1 };
    const fastSlide = Math.abs(lateralSpeed(run(atSpeed(150), input, 0.5, road, VEHICLE_PROFILES.fast)));
    const stableSlide = Math.abs(lateralSpeed(run(atSpeed(150), input, 0.5, road, VEHICLE_PROFILES.stable)));
    expect(stableSlide).toBeLessThan(fastSlide);
  });

  it("is slowed and capped in deep snow off the road", () => {
    const onRoad = run(createVehicleState(), full, 15);
    const offRoad = run(createVehicleState(), full, 15, deepSnow);
    expect(forwardSpeed(offRoad)).toBeLessThan(forwardSpeed(onRoad) * 0.6);
    const coastRoad = run(atSpeed(120), NO_INPUT, 2);
    const coastSnow = run(atSpeed(120), NO_INPUT, 2, deepSnow);
    expect(speedKmh(coastSnow)).toBeLessThan(speedKmh(coastRoad) * 0.5);
  });

  it("bounces softly off the fence: pushed back inside, slowed but not stopped", () => {
    // Fence is on the +X side; the centerline lies towards -X.
    const fenceOffset = road.roadHalfWidth + VEHICLE_CONFIG.fenceMargin;
    const surface: Surface = { offset: fenceOffset + 0.5, inwardX: -1, inwardZ: 0, roadHalfWidth: 6 };
    const start: VehicleState = { ...createVehicleState(fenceOffset, 0, Math.PI / 2), vx: 30, vz: 0, gear: 3, rpm: 4000 };
    const s = stepVehicle(start, NO_INPUT, DT, surface);
    expect(s.x).toBeLessThan(start.x);
    expect(s.vx).toBeLessThan(30 * 0.5);
    expect(Math.abs(s.vx)).toBeLessThan(30);
  });

  it("keeps most of the speed along the fence when scraping", () => {
    const fenceOffset = road.roadHalfWidth + VEHICLE_CONFIG.fenceMargin;
    const surface: Surface = { offset: fenceOffset + 0.1, inwardX: -1, inwardZ: 0, roadHalfWidth: 6 };
    const start: VehicleState = { ...createVehicleState(fenceOffset, 0, 0), vx: 5, vz: 30, gear: 3, rpm: 4000 };
    const s = stepVehicle(start, { ...NO_INPUT, throttle: 1 }, DT, surface);
    expect(s.vz).toBeGreaterThan(25);
  });

  it("derives the surface from a real track", () => {
    const track = buildTrack();
    const p = track.samples[40].position;
    const on = surfaceFromTrack(track, p.x, p.z);
    expect(on.offset).toBeLessThan(0.5);
    const t = track.samples[40].tangent;
    // Move 20 m sideways from the centerline: inward vector must point back (dot with offset < 0).
    const sx = p.x + -t.z * 20;
    const sz = p.z + t.x * 20;
    const off = surfaceFromTrack(track, sx, sz);
    expect(off.offset).toBeGreaterThan(15);
    expect((sx - p.x) * off.inwardX + (sz - p.z) * off.inwardZ).toBeLessThan(0);
  });
});

describe("automatic gearbox and RPM", () => {
  it("RPM rises under throttle, then drops on upshift and rises again", () => {
    let s = createVehicleState();
    const rpms: number[] = [];
    const gears: number[] = [];
    for (let i = 0; i < 20 / DT; i++) {
      s = stepVehicle(s, full, DT, road);
      rpms.push(s.rpm);
      gears.push(s.gear);
    }
    expect(rpms[30]).toBeGreaterThan(VEHICLE_CONFIG.idleRpm + 500);
    // Find the first upshift.
    const i = gears.findIndex((g, k) => k > 0 && g > gears[k - 1]);
    expect(i).toBeGreaterThan(0);
    const before = rpms[i - 1];
    expect(before).toBeGreaterThan(VEHICLE_CONFIG.upshiftRpm - 400);
    // RPM falls sharply right after the shift and then climbs again.
    const after = rpms[i + 2];
    expect(after).toBeLessThan(before - 1500);
    expect(rpms[i + 60]).toBeGreaterThan(after);
    expect(gears[gears.length - 1]).toBeGreaterThanOrEqual(5);
  });

  it("never exceeds redline and never drops below idle", () => {
    let s = createVehicleState();
    for (let i = 0; i < 30 / DT; i++) {
      s = stepVehicle(s, i % 600 < 400 ? full : { ...NO_INPUT, brake: 1 }, DT, road);
      expect(s.rpm).toBeLessThanOrEqual(VEHICLE_CONFIG.redlineRpm);
      expect(s.rpm).toBeGreaterThanOrEqual(VEHICLE_CONFIG.idleRpm);
    }
  });

  it("downshifts when slowing down", () => {
    const s = run(atSpeed(200), { ...NO_INPUT, brake: 1 }, 6);
    expect(s.gear).toBe(1);
  });
});
