import { describe, it, expect } from "vitest";
import { inputFromKeys, stepSteer, resetPose } from "../src/lib/vehicle/controls";
import { buildTrack, pointAtDistance, projectOnTrack } from "../src/lib/track/track";

const keys = (...codes: string[]) => new Set(codes);

describe("inputFromKeys", () => {
  it("maps arrows and WASD to throttle, brake and steering", () => {
    expect(inputFromKeys(keys("ArrowUp")).throttle).toBe(1);
    expect(inputFromKeys(keys("KeyW")).throttle).toBe(1);
    expect(inputFromKeys(keys("ArrowDown")).brake).toBe(1);
    expect(inputFromKeys(keys("KeyS")).brake).toBe(1);
    expect(inputFromKeys(keys("ArrowLeft")).steer).toBe(-1);
    expect(inputFromKeys(keys("KeyD")).steer).toBe(1);
  });
  it("cancels opposite steering keys and maps space to handbrake", () => {
    expect(inputFromKeys(keys("ArrowLeft", "ArrowRight")).steer).toBe(0);
    expect(inputFromKeys(keys("Space")).handbrake).toBe(true);
    expect(inputFromKeys(keys()).handbrake).toBe(false);
  });
});

describe("stepSteer", () => {
  it("moves towards the target without overshooting", () => {
    const s = stepSteer(0, 1, 1 / 60);
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThan(1);
    expect(stepSteer(0.99, 1, 1)).toBe(1);
    expect(stepSteer(0.5, -1, 10)).toBe(-1);
  });
  it("returns to centre faster than it turns in", () => {
    expect(0.5 - stepSteer(0.5, 0, 0.1)).toBeGreaterThan(stepSteer(0, 0.5, 0.1));
  });
});

describe("resetPose", () => {
  it("puts the car on the centerline facing along the track", () => {
    const track = buildTrack();
    const c = pointAtDistance(track, 400);
    const pose = resetPose(track, c.position.x + c.tangent.z * 20, c.position.z - c.tangent.x * 20);
    const p = projectOnTrack(track, pose.x, pose.z);
    expect(p.offset).toBeLessThan(0.5);
    expect(Math.abs(p.distance - 400)).toBeLessThan(1);
    expect(Number.isFinite(pose.heading)).toBe(true);
  });
});
