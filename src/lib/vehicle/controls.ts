/** Keyboard mapping and steering smoothing. Pure functions; key codes are KeyboardEvent.code values. */
import { pointAtDistance, projectOnTrack, type Track } from "../track/track";
import type { VehicleInput } from "./sim";

export const CONTROL_CONFIG = {
  /** Steering ramp towards a pressed key, per second (full lock in ~0.28 s). */
  steerInRate: 3.5,
  /** Steering return rate to centre when released, per second. */
  steerOutRate: 6,
} as const;

const has = (keys: ReadonlySet<string>, ...codes: string[]) => codes.some((c) => keys.has(c));

export function inputFromKeys(keys: ReadonlySet<string>): VehicleInput {
  const left = has(keys, "ArrowLeft", "KeyA");
  const right = has(keys, "ArrowRight", "KeyD");
  return {
    throttle: has(keys, "ArrowUp", "KeyW") ? 1 : 0,
    brake: has(keys, "ArrowDown", "KeyS") ? 1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    handbrake: keys.has("Space"),
  };
}

/** Moves the smoothed steering value towards the target; centring is quicker than turning in. */
export function stepSteer(current: number, target: number, dt: number): number {
  const rate = target === 0 || Math.abs(target) < Math.abs(current) ? CONTROL_CONFIG.steerOutRate : CONTROL_CONFIG.steerInRate;
  const delta = target - current;
  const maxStep = rate * dt;
  return Math.abs(delta) <= maxStep ? target : current + Math.sign(delta) * maxStep;
}

/** Pose that puts a car back on the road: centerline point nearest to (x, z), facing along the track. */
export function resetPose(track: Track, x: number, z: number): { x: number; z: number; heading: number } {
  const p = pointAtDistance(track, projectOnTrack(track, x, z).distance);
  return { x: p.position.x, z: p.position.z, heading: p.heading };
}
