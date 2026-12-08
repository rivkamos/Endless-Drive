/** Pure helpers for atmosphere and speed effects (wipers, snow streaks, edge blur, shake). */
export const SPEED_FX = {
  /** Speed at which all speed-driven effects reach full strength. */
  fullSpeedKmh: 200,
  /** Shake only starts above this speed. */
  shakeStartKmh: 60,
  /** Maximum camera shake offset in metres. */
  shakeMax: 0.006,
  wiperSweep: 1.0,
  wiperPeriod: 1.6,
} as const;

/** 0..1 effect strength for a given speed; smooth and monotonic. */
export function speedIntensity(speedKmh: number): number {
  const x = Math.min(1, Math.max(0, speedKmh / SPEED_FX.fullSpeedKmh));
  return x * x * (3 - 2 * x);
}

/** Wiper rotation in radians (0..wiperSweep) at time t seconds: a smooth back-and-forth sweep. */
export function wiperAngle(t: number): number {
  return (SPEED_FX.wiperSweep / 2) * (1 - Math.cos((2 * Math.PI * t) / SPEED_FX.wiperPeriod));
}

/** Small camera offset (metres) simulating road vibration, growing with speed. */
export function cameraShake(t: number, speedKmh: number): { x: number; y: number } {
  const k = Math.max(0, (speedKmh - SPEED_FX.shakeStartKmh) / (SPEED_FX.fullSpeedKmh - SPEED_FX.shakeStartKmh));
  const amp = SPEED_FX.shakeMax * Math.min(1, k);
  if (amp === 0) return { x: 0, y: 0 };
  return { x: amp * 0.5 * Math.sin(t * 61.3), y: amp * Math.sin(t * 47.1 + 1.3) };
}
