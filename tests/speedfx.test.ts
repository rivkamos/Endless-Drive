import { describe, expect, it } from "vitest";
import { SPEED_FX, cameraShake, speedIntensity, wiperAngle } from "@/lib/effects/speedFx";

describe("speedIntensity", () => {
  it("is 0 when standing and 1 at/above the full-effect speed", () => {
    expect(speedIntensity(0)).toBe(0);
    expect(speedIntensity(SPEED_FX.fullSpeedKmh)).toBe(1);
    expect(speedIntensity(500)).toBe(1);
  });
  it("rises monotonically with speed", () => {
    let prev = -1;
    for (let v = 0; v <= 240; v += 20) {
      const i = speedIntensity(v);
      expect(i).toBeGreaterThanOrEqual(prev);
      prev = i;
    }
    expect(speedIntensity(120)).toBeGreaterThan(speedIntensity(40));
  });
});

describe("wiperAngle", () => {
  it("stays within the sweep range and is periodic", () => {
    for (let t = 0; t < 10; t += 0.1) {
      const a = wiperAngle(t);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(SPEED_FX.wiperSweep + 1e-9);
    }
    expect(wiperAngle(0.3)).toBeCloseTo(wiperAngle(0.3 + SPEED_FX.wiperPeriod), 6);
  });
  it("actually moves", () => {
    expect(wiperAngle(0)).not.toBeCloseTo(wiperAngle(SPEED_FX.wiperPeriod / 4), 3);
  });
});

describe("cameraShake", () => {
  it("is zero at low speed and grows with speed but stays small", () => {
    expect(cameraShake(1, 0)).toEqual({ x: 0, y: 0 });
    const amp = (v: number) => {
      let m = 0;
      for (let t = 0; t < 5; t += 0.01) m = Math.max(m, Math.abs(cameraShake(t, v).y));
      return m;
    };
    expect(amp(200)).toBeGreaterThan(amp(100));
    expect(amp(240)).toBeLessThanOrEqual(SPEED_FX.shakeMax + 1e-9);
  });
});
