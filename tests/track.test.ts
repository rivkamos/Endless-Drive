import { describe, it, expect } from "vitest";
import {
  buildTrack, pointAtDistance, projectOnTrack, isOnRoad, distanceFromCenterline,
  estimatedLapTime, checkpointIndexAt, wrapDistance,
} from "../src/lib/track/track";

const track = buildTrack();

describe("track", () => {
  it("is about 2.5 km long", () => {
    expect(track.length).toBeGreaterThan(2400);
    expect(track.length).toBeLessThan(2600);
  });
  it("has an expected lap time of 60-90 seconds", () => {
    const t = estimatedLapTime(track);
    expect(t).toBeGreaterThanOrEqual(60);
    expect(t).toBeLessThanOrEqual(90);
  });
  it("is closed: the end meets the start", () => {
    const a = pointAtDistance(track, 0).position;
    const b = pointAtDistance(track, track.length - 0.01).position;
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(track.sampleSpacing);
  });
  it("has elevation changes (climbs and descents)", () => {
    const ys = track.samples.map((s) => s.position.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(15);
  });
  it("wraps distances past the lap length", () => {
    expect(wrapDistance(track, track.length + 10)).toBeCloseTo(10);
    expect(wrapDistance(track, -10)).toBeCloseTo(track.length - 10);
    const a = pointAtDistance(track, 100).position;
    const b = pointAtDistance(track, 100 + track.length).position;
    expect(b.x).toBeCloseTo(a.x);
  });
  it("returns points spaced consistently along the track", () => {
    const a = pointAtDistance(track, 500).position;
    const b = pointAtDistance(track, 510).position;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    expect(d).toBeGreaterThan(8);
    expect(d).toBeLessThan(10.1);
  });
  it("projects a centerline point back to its own distance with zero offset", () => {
    for (const d of [0, 123, 900, 2000]) {
      const p = pointAtDistance(track, d).position;
      const proj = projectOnTrack(track, p.x, p.z);
      expect(proj.offset).toBeLessThan(0.5);
      expect(Math.abs(proj.distance - d)).toBeLessThan(1);
    }
  });
  it("measures lateral offset with sign (right is positive)", () => {
    const p = pointAtDistance(track, 700);
    const rx = -p.tangent.z;
    const rz = p.tangent.x;
    const right = projectOnTrack(track, p.position.x + rx * 4, p.position.z + rz * 4);
    const left = projectOnTrack(track, p.position.x - rx * 4, p.position.z - rz * 4);
    expect(right.lateral).toBeCloseTo(4, 0);
    expect(left.lateral).toBeCloseTo(-4, 0);
    expect(distanceFromCenterline(track, p.position.x + rx * 4, p.position.z + rz * 4)).toBeCloseTo(4, 0);
  });
  it("detects on-road and off-road", () => {
    const p = pointAtDistance(track, 1200);
    const rx = -p.tangent.z;
    const rz = p.tangent.x;
    const half = track.roadWidth / 2;
    expect(isOnRoad(track, p.position.x, p.position.z)).toBe(true);
    expect(isOnRoad(track, p.position.x + rx * (half - 1), p.position.z + rz * (half - 1))).toBe(true);
    expect(isOnRoad(track, p.position.x + rx * (half + 3), p.position.z + rz * (half + 3))).toBe(false);
    expect(isOnRoad(track, 5000, 5000)).toBe(false);
  });
  it("maps distances to checkpoints, starting at the start line", () => {
    expect(track.checkpoints[0]).toBe(0);
    expect(checkpointIndexAt(track, 1)).toBe(0);
    expect(checkpointIndexAt(track, track.length - 1)).toBe(track.checkpoints.length - 1);
    expect(checkpointIndexAt(track, track.checkpoints[3] + 1)).toBe(3);
  });
  it("does not self-intersect the road corridor", () => {
    // Points far apart along the track must be farther apart in space than the road width.
    const n = track.samples.length;
    for (let i = 0; i < n; i += 5) {
      for (let j = i + 1; j < n; j += 5) {
        const gap = Math.min((j - i) * track.sampleSpacing, track.length - (j - i) * track.sampleSpacing);
        if (gap < 60) continue;
        const a = track.samples[i].position;
        const b = track.samples[j].position;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(track.roadWidth * 1.5);
      }
    }
  });
});
