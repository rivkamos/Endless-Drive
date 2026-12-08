import { describe, it, expect } from "vitest";
import { AI_CONFIG, createAiDriver, stepAi, targetSpeed, type AiDriver, type Difficulty } from "../src/lib/ai/driver";
import { resolveContact, CONTACT_CONFIG } from "../src/lib/vehicle/contact";
import { createVehicleState, stepVehicle, surfaceFromTrack, speedOf, type VehicleState } from "../src/lib/vehicle/sim";
import { VEHICLE_CONFIG, VEHICLE_PROFILES } from "../src/lib/vehicle/config";
import { buildTrack, pointAtDistance, projectOnTrack } from "../src/lib/track/track";

const track = buildTrack();
const DT = VEHICLE_CONFIG.fixedDt;

function drive(difficulty: Difficulty, seed: number, seconds: number) {
  const p = pointAtDistance(track, 0);
  let s: VehicleState = createVehicleState(p.position.x, p.position.z, p.heading);
  let d: AiDriver = createAiDriver(difficulty, seed);
  let maxOffset = 0, travelled = 0, last = 0;
  for (let t = 0; t < seconds; t += DT) {
    const r = stepAi(d, s, track, DT);
    d = r.driver;
    s = stepVehicle(s, r.input, DT, surfaceFromTrack(track, s.x, s.z));
    const proj = projectOnTrack(track, s.x, s.z);
    maxOffset = Math.max(maxOffset, proj.offset);
    let delta = proj.distance - last;
    if (delta < -track.length / 2) delta += track.length;
    if (delta > track.length / 2) delta -= track.length;
    travelled += delta;
    last = proj.distance;
  }
  return { maxOffset, travelled, s };
}

describe("AI driver", () => {
  it("is deterministic for a seed", () => {
    expect(drive("medium", 7, 20).s).toEqual(drive("medium", 7, 20).s);
  });

  it("follows the track line on every difficulty (stays on the road)", () => {
    for (const diff of ["easy", "medium", "hard"] as const) {
      const r = drive(diff, 3, 60);
      expect(r.maxOffset, diff).toBeLessThan(track.roadWidth / 2);
      expect(r.travelled, diff).toBeGreaterThan(300);
    }
  });

  it("covers more ground on harder difficulties", () => {
    const e = drive("easy", 1, 60).travelled;
    const m = drive("medium", 1, 60).travelled;
    const h = drive("hard", 1, 60).travelled;
    expect(m).toBeGreaterThan(e * 1.1);
    expect(h).toBeGreaterThan(m * 1.05);
  });

  it("aims for a higher straight-line speed as difficulty rises", () => {
    const profile = VEHICLE_PROFILES.balanced;
    const speeds = (["easy", "medium", "hard"] as const).map((d) => targetSpeed(track, 0, { ...createAiDriver(d, 1), paceFactor: 1 }, profile));
    expect(speeds[0]).toBeLessThan(speeds[1]);
    expect(speeds[1]).toBeLessThan(speeds[2]);
    expect(speeds[2]).toBeLessThanOrEqual(profile.topSpeed);
  });

  it("wanders randomly but within the difficulty's limit", () => {
    let d = createAiDriver("easy", 5);
    const p = pointAtDistance(track, 0);
    const s = createVehicleState(p.position.x, p.position.z, p.heading);
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 30; i++) {
      d = stepAi(d, s, track, DT).driver;
      expect(Math.abs(d.wander)).toBeLessThanOrEqual(AI_CONFIG.difficulty.easy.wander);
      seen.add(Math.round(d.wander * 10));
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  it("brakes before a corner it is too fast for", () => {
    const p = pointAtDistance(track, 100);
    const fast: VehicleState = { ...createVehicleState(p.position.x, p.position.z, p.heading), vx: 60 * Math.sin(p.heading), vz: 60 * Math.cos(p.heading) };
    // Find a spot where target speed is far below 60 m/s.
    let found = false;
    for (let dist = 0; dist < track.length && !found; dist += 20) {
      const q = pointAtDistance(track, dist);
      const st = { ...fast, x: q.position.x, z: q.position.z, heading: q.heading, vx: 60 * Math.sin(q.heading), vz: 60 * Math.cos(q.heading) };
      if (targetSpeed(track, dist, createAiDriver("hard", 1), VEHICLE_PROFILES.balanced) < 30) {
        expect(stepAi(createAiDriver("hard", 1), st, track, DT).input.brake).toBeGreaterThan(0);
        found = true;
      }
    }
    expect(found).toBe(true);
  });
});

describe("car contact", () => {
  const at = (x: number, z: number, vz = 0): VehicleState => ({ ...createVehicleState(x, z, 0), vz });

  it("leaves distant cars untouched", () => {
    const a = at(0, 0), b = at(10, 0);
    expect(resolveContact(a, b)).toEqual([a, b]);
  });

  it("pushes overlapping cars apart, gently", () => {
    const a = at(0, 0, 30), b = at(1, 0, 30);
    const [na, nb] = resolveContact(a, b);
    expect(nb.x - na.x).toBeGreaterThan(b.x - a.x);
    const dv = Math.hypot(na.vx - a.vx, na.vz - a.vz);
    expect(dv).toBeLessThanOrEqual(CONTACT_CONFIG.maxNudge + 1e-9);
    expect(Math.abs(na.x - a.x)).toBeLessThan(0.5);
    // Forward speed is barely affected.
    expect(speedOf(na)).toBeGreaterThan(29);
  });

  it("is symmetric and conserves momentum", () => {
    const [na, nb] = resolveContact(at(0, 0, 20), at(1.2, 3, 25));
    expect(na.vx + nb.vx).toBeCloseTo(0, 9);
    expect(na.vz + nb.vz).toBeCloseTo(45, 9);
  });

  it("separates cars that keep touching", () => {
    let a = at(0, 0), b = at(0.5, 0);
    for (let i = 0; i < 120; i++) [a, b] = resolveContact(a, b);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(1.7);
  });
});
