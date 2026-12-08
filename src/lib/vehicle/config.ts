/** All vehicle tuning values live here. Speeds in m/s unless noted, angles in radians. */

export const KMH = 1 / 3.6;

export interface VehicleProfile {
  id: "fast" | "balanced" | "stable";
  label: string;
  /** Top speed in m/s. */
  topSpeed: number;
  /** Peak acceleration at low speed, m/s^2. */
  acceleration: number;
  /** Multiplier on lateral grip (higher = less sliding). */
  grip: number;
  /** Multiplier on steering rate. */
  steering: number;
}

export const VEHICLE_PROFILES: Record<VehicleProfile["id"], VehicleProfile> = {
  fast: { id: "fast", label: "Fast", topSpeed: 220 * KMH, acceleration: 11, grip: 0.8, steering: 0.95 },
  balanced: { id: "balanced", label: "Balanced", topSpeed: 205 * KMH, acceleration: 10, grip: 1, steering: 1 },
  stable: { id: "stable", label: "Stable", topSpeed: 190 * KMH, acceleration: 9, grip: 1.3, steering: 1.05 },
};

export const VEHICLE_CONFIG = {
  /** Fixed physics step, seconds. */
  fixedDt: 1 / 60,
  idleRpm: 900,
  redlineRpm: 7000,
  upshiftRpm: 6500,
  downshiftRpm: 3000,
  /** Fraction of top speed reached at redline in each gear (ascending, last must be 1). */
  gearTopSpeedFractions: [0.2, 0.36, 0.52, 0.69, 0.85, 1] as readonly number[],
  /** Minimum seconds between gear changes. */
  shiftCooldown: 0.25,
  /** How fast RPM chases its target, per second (rise and fall). */
  rpmResponse: 14,
  brakeDecel: 28,
  /** Engine braking and rolling resistance when coasting, m/s^2. */
  coastDecel: 2.5,
  handbrakeDecel: 14,
  /** Max yaw rate at full steer, rad/s. */
  maxYawRate: 1.5,
  /** Forward speed at which steering reaches full authority, m/s. */
  steerFullSpeed: 6,
  /** Speed scale over which steering authority falls off, m/s. */
  steerFalloffSpeed: 70,
  /** Lateral velocity decay rate (1/s) at standstill on snow; high = grippy. */
  baseGrip: 7,
  /** Grip loss at speed: grip *= 1 - gripSpeedLoss * min(1, speed / topSpeed). */
  gripSpeedLoss: 0.7,
  minGrip: 0.6,
  /** Grip multiplier while the handbrake is held. */
  handbrakeGripFactor: 0.12,
  /** Extra yaw rate multiplier while the handbrake is held (helps rotation into corners). */
  handbrakeYawBoost: 1.5,
  /** Grip multiplier in deep snow beside the road. */
  offRoadGripFactor: 0.6,
  /** Extra deceleration coefficient in deep snow: decel = offRoadDrag * speed (1/s). */
  offRoadDrag: 0.9,
  /** Max speed in deep snow as a fraction of top speed. */
  offRoadSpeedFraction: 0.4,
  /** Distance beyond the road edge where the fence stands, metres. */
  fenceMargin: 9,
  /** Fraction of the velocity component into the fence that bounces back. */
  fenceRestitution: 0.25,
  /** Fraction of tangential speed kept on a fence hit (soft scrape). */
  fenceScrape: 0.9,
} as const;
