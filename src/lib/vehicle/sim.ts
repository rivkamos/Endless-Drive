/**
 * Pure vehicle simulation: (state, input, dt, surface) -> new state.
 * Ground plane is X/Z. Heading 0 = +Z, positive towards +X (same as the track module).
 */
import { VEHICLE_CONFIG as C, VEHICLE_PROFILES, type VehicleProfile } from "./config";
import { pointAtDistance, projectOnTrack, type Track } from "../track/track";

export interface VehicleInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 */
  brake: number;
  /** -1 (left) .. 1 (right) */
  steer: number;
  handbrake: boolean;
}

export interface VehicleState {
  x: number;
  z: number;
  heading: number;
  /** World-space velocity on the ground plane, m/s. */
  vx: number;
  vz: number;
  /** 1-based gear. */
  gear: number;
  rpm: number;
  /** Seconds until another gear change is allowed. */
  shiftTimer: number;
}

/** What the vehicle is driving on, derived from the track by the caller. */
export interface Surface {
  /** Distance from the centerline, metres. */
  offset: number;
  /** Unit vector pointing from the vehicle towards the centerline. */
  inwardX: number;
  inwardZ: number;
  roadHalfWidth: number;
}

export const NO_INPUT: VehicleInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };

export function createVehicleState(x = 0, z = 0, heading = 0): VehicleState {
  return { x, z, heading, vx: 0, vz: 0, gear: 1, rpm: C.idleRpm, shiftTimer: 0 };
}

export function surfaceFromTrack(track: Track, x: number, z: number): Surface {
  const p = projectOnTrack(track, x, z);
  const c = pointAtDistance(track, p.distance).position;
  const dx = c.x - x;
  const dz = c.z - z;
  const len = Math.hypot(dx, dz);
  return {
    offset: p.offset,
    inwardX: len > 1e-6 ? dx / len : 0,
    inwardZ: len > 1e-6 ? dz / len : 0,
    roadHalfWidth: track.roadWidth / 2,
  };
}

export function forwardSpeed(s: VehicleState): number {
  return s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
}

/** Sideways (slip) speed; positive = sliding to the right. */
export function lateralSpeed(s: VehicleState): number {
  return s.vx * Math.cos(s.heading) - s.vz * Math.sin(s.heading);
}

export function speedOf(s: VehicleState): number {
  return Math.hypot(s.vx, s.vz);
}

export function speedKmh(s: VehicleState): number {
  return speedOf(s) * 3.6;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Speed in m/s at which the given gear hits redline. */
function gearTopSpeed(profile: VehicleProfile, gear: number): number {
  return profile.topSpeed * C.gearTopSpeedFractions[gear - 1];
}

function rpmForSpeed(profile: VehicleProfile, gear: number, speed: number): number {
  const frac = clamp(speed / gearTopSpeed(profile, gear), 0, 1.05);
  return C.idleRpm + frac * (C.redlineRpm - C.idleRpm);
}

export function stepVehicle(
  state: VehicleState,
  input: VehicleInput,
  dt: number,
  surface: Surface,
  profile: VehicleProfile = VEHICLE_PROFILES.balanced,
): VehicleState {
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const steer = clamp(input.steer, -1, 1);
  const offRoad = surface.offset > surface.roadHalfWidth;
  const topSpeed = offRoad ? profile.topSpeed * C.offRoadSpeedFraction : profile.topSpeed;

  // Steering: heading rotates immediately, velocity follows through grip (this creates the slide).
  const fwd0 = forwardSpeed(state);
  const authority = clamp(Math.abs(fwd0) / C.steerFullSpeed, 0, 1) / (1 + Math.abs(fwd0) / C.steerFalloffSpeed);
  const yawRate = steer * C.maxYawRate * profile.steering * authority * (input.handbrake ? C.handbrakeYawBoost : 1);
  const heading = state.heading + yawRate * dt;

  // Decompose the unchanged world velocity in the new heading frame.
  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  let fwd = state.vx * sinH + state.vz * cosH;
  let side = state.vx * cosH - state.vz * sinH;

  // Longitudinal forces.
  const speedFraction = clamp(Math.abs(fwd) / topSpeed, 0, 1);
  let accel = throttle * profile.acceleration * (1 - speedFraction * speedFraction);
  if (fwd > topSpeed) accel -= (fwd - topSpeed) * 3;
  let decel = C.coastDecel * (1 - throttle);
  decel += brake * C.brakeDecel;
  if (input.handbrake) decel += C.handbrakeDecel;
  if (offRoad) decel += C.offRoadDrag * Math.abs(fwd);
  const fwdNext = fwd + accel * dt;
  const drag = decel * dt;
  fwd = fwdNext > 0 ? Math.max(0, fwdNext - drag) : Math.min(0, fwdNext + drag);

  // Lateral grip: lose grip at speed, with the handbrake and in deep snow.
  let grip = C.baseGrip * profile.grip * (1 - C.gripSpeedLoss * clamp(Math.hypot(fwd, side) / profile.topSpeed, 0, 1));
  if (offRoad) grip *= C.offRoadGripFactor;
  if (input.handbrake) grip *= C.handbrakeGripFactor;
  grip = Math.max(grip, C.minGrip);
  side *= Math.exp(-grip * dt);

  let vx = fwd * sinH + side * cosH;
  let vz = fwd * cosH - side * sinH;
  let x = state.x + vx * dt;
  let z = state.z + vz * dt;

  // Soft fence: clamp position, reflect part of the inward-bound component, scrape the rest.
  const fenceOffset = surface.roadHalfWidth + C.fenceMargin;
  if (surface.offset > fenceOffset) {
    const push = surface.offset - fenceOffset;
    x += surface.inwardX * push;
    z += surface.inwardZ * push;
    const into = -(vx * surface.inwardX + vz * surface.inwardZ); // speed towards the fence
    if (into > 0) {
      const tx = vx + surface.inwardX * into;
      const tz = vz + surface.inwardZ * into;
      vx = tx * C.fenceScrape + surface.inwardX * into * C.fenceRestitution;
      vz = tz * C.fenceScrape + surface.inwardZ * into * C.fenceRestitution;
    }
  }

  // Automatic gearbox.
  const speed = Math.hypot(vx, vz);
  let gear = state.gear;
  let shiftTimer = Math.max(0, state.shiftTimer - dt);
  let rpm = state.rpm;
  const gears = C.gearTopSpeedFractions.length;
  if (shiftTimer === 0) {
    if (rpm >= C.upshiftRpm && gear < gears) {
      gear += 1;
      shiftTimer = C.shiftCooldown;
    } else if (rpm <= C.downshiftRpm && gear > 1) {
      gear -= 1;
      shiftTimer = C.shiftCooldown;
    }
  }
  // RPM follows wheel speed in the current gear, with a small throttle-driven lift while accelerating.
  const target = clamp(rpmForSpeed(profile, gear, speed) + throttle * 150, C.idleRpm, C.redlineRpm);
  rpm += (target - rpm) * Math.min(1, C.rpmResponse * dt);
  // A gear change drops RPM immediately (new ratio), rather than waiting for the response lag.
  if (gear !== state.gear) rpm = Math.min(rpm, rpmForSpeed(profile, gear, speed) + 300);

  return { x, z, heading, vx, vz, gear, rpm, shiftTimer };
}
