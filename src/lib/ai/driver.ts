/**
 * Pure AI driver: follows the track centerline with a slowly drifting random lateral offset and a
 * difficulty-dependent pace. Produces the same VehicleInput a player would, so the vehicle simulation is shared.
 */
import { pointAtDistance, projectOnTrack, type Track } from "../track/track";
import type { VehicleInput, VehicleState } from "../vehicle/sim";
import { speedOf } from "../vehicle/sim";
import { VEHICLE_PROFILES, type VehicleProfile } from "../vehicle/config";

export type Difficulty = "easy" | "medium" | "hard";

export interface DifficultyConfig {
  /** Fraction of the car's top speed the AI aims for on straights. */
  pace: number;
  /** Max lateral drift from the racing line, metres. */
  wander: number;
  /** Lateral acceleration the AI is willing to take in corners, m/s^2 (lower = brakes earlier). */
  cornerAccel: number;
}

export const AI_CONFIG = {
  difficulty: {
    easy: { pace: 0.6, wander: 3.2, cornerAccel: 5 },
    medium: { pace: 0.78, wander: 2.2, cornerAccel: 6.5 },
    hard: { pace: 0.93, wander: 1.2, cornerAccel: 8 },
  } as Record<Difficulty, DifficultyConfig>,
  /** Seconds between picking a new lateral drift target. */
  wanderPeriod: 2.2,
  /** How fast the lateral offset eases to its target, per second. */
  wanderResponse: 0.8,
  /** Metres ahead on the line that the car steers towards, plus per m/s of speed. */
  lookaheadBase: 8,
  lookaheadPerSpeed: 0.7,
  /** Window ahead used to measure curvature for corner speed, metres. */
  curveWindow: 70,
  steerGain: 2.2,
  /** Per-car pace variation, +/- fraction. */
  paceJitter: 0.03,
} as const;

export interface AiDriver {
  difficulty: Difficulty;
  /** Personal pace multiplier, fixed per car. */
  paceFactor: number;
  rng: number;
  wanderTarget: number;
  wander: number;
  timer: number;
}

/** Deterministic PRNG step: returns [value in [0,1), next state]. */
function nextRandom(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) >>> 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function createAiDriver(difficulty: Difficulty, seed: number): AiDriver {
  const [r, rng] = nextRandom(seed >>> 0);
  return {
    difficulty,
    paceFactor: 1 + (r * 2 - 1) * AI_CONFIG.paceJitter,
    rng,
    wanderTarget: 0,
    wander: 0,
    timer: 0,
  };
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Target speed in m/s for the given difficulty, from the curvature ahead of `distance`. */
export function targetSpeed(track: Track, distance: number, driver: AiDriver, profile: VehicleProfile): number {
  const cfg = AI_CONFIG.difficulty[driver.difficulty];
  const straight = profile.topSpeed * cfg.pace * driver.paceFactor;
  // Worst curvature in the window ahead (heading change per metre, sampled in steps).
  let worst = 0;
  const step = 10;
  let prev = pointAtDistance(track, distance).heading;
  for (let d = step; d <= AI_CONFIG.curveWindow; d += step) {
    const h = pointAtDistance(track, distance + d).heading;
    worst = Math.max(worst, Math.abs(wrapAngle(h - prev)) / step);
    prev = h;
  }
  const corner = worst > 1e-4 ? Math.sqrt(cfg.cornerAccel / worst) : Infinity;
  return Math.min(straight, Math.max(corner, 12));
}

export interface AiStep {
  driver: AiDriver;
  input: VehicleInput;
}

/** One AI control update at the given vehicle state. */
export function stepAi(
  driver: AiDriver,
  state: VehicleState,
  track: Track,
  dt: number,
  profile: VehicleProfile = VEHICLE_PROFILES.balanced,
): AiStep {
  const cfg = AI_CONFIG.difficulty[driver.difficulty];
  let { rng, wanderTarget, wander, timer } = driver;
  timer -= dt;
  if (timer <= 0) {
    const [r, next] = nextRandom(rng);
    rng = next;
    wanderTarget = (r * 2 - 1) * cfg.wander;
    timer = AI_CONFIG.wanderPeriod;
  }
  wander += (wanderTarget - wander) * Math.min(1, AI_CONFIG.wanderResponse * dt);

  const speed = speedOf(state);
  const here = projectOnTrack(track, state.x, state.z);
  const ahead = pointAtDistance(track, here.distance + AI_CONFIG.lookaheadBase + speed * AI_CONFIG.lookaheadPerSpeed);
  // Right-hand normal of the tangent (heading 0 = +Z, right = +X).
  const tx = ahead.position.x + ahead.tangent.z * wander;
  const tz = ahead.position.z - ahead.tangent.x * wander;
  const desired = Math.atan2(tx - state.x, tz - state.z);
  const steer = clamp(wrapAngle(desired - state.heading) * AI_CONFIG.steerGain, -1, 1);

  const want = targetSpeed(track, here.distance, { ...driver, wander }, profile);
  const over = speed - want;
  const throttle = clamp(-over / 4, 0, 1);
  const brake = over > 1 ? clamp(over / 8, 0, 1) : 0;

  return {
    driver: { ...driver, rng, wanderTarget, wander, timer },
    input: { throttle, brake, steer, handbrake: false },
  };
}
