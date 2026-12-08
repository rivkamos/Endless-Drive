/**
 * Gentle car-to-car contact. Each car is two circles along its length; overlapping circles are eased apart
 * and given a small, capped velocity nudge, so touching feels like a light shove rather than a crash.
 */
import type { VehicleState } from "./sim";

export const CONTACT_CONFIG = {
  circleRadius: 0.95,
  /** Offset of the two circle centres from the car centre along its heading, metres. */
  circleOffset: 1.1,
  /** Fraction of the overlap removed per call (spread over both cars). */
  separation: 0.25,
  /** Cap on the velocity change per car per call along the contact normal, m/s. */
  maxNudge: 0.35,
  /** Nudge per metre of overlap. */
  nudgePerMetre: 3,
} as const;

function centres(s: VehicleState): [number, number][] {
  const sx = Math.sin(s.heading);
  const cz = Math.cos(s.heading);
  const o = CONTACT_CONFIG.circleOffset;
  return [[s.x + sx * o, s.z + cz * o], [s.x - sx * o, s.z - cz * o]];
}

/** Returns both cars after one contact pass; unchanged when they do not touch. */
export function resolveContact(a: VehicleState, b: VehicleState): [VehicleState, VehicleState] {
  const min = CONTACT_CONFIG.circleRadius * 2;
  let best = 0, nx = 0, nz = 0;
  for (const [ax, az] of centres(a)) {
    for (const [bx, bz] of centres(b)) {
      const dx = bx - ax, dz = bz - az;
      const d = Math.hypot(dx, dz);
      const overlap = min - d;
      if (overlap > best) {
        best = overlap;
        // Normal points from a to b; fall back to the centre line when circles coincide.
        const cx = b.x - a.x, cz = b.z - a.z, cl = Math.hypot(cx, cz);
        nx = d > 1e-6 ? dx / d : cl > 1e-6 ? cx / cl : 1;
        nz = d > 1e-6 ? dz / d : cl > 1e-6 ? cz / cl : 0;
      }
    }
  }
  if (best <= 0) return [a, b];

  const move = (best * CONTACT_CONFIG.separation) / 2;
  const nudge = Math.min(best * CONTACT_CONFIG.nudgePerMetre, CONTACT_CONFIG.maxNudge);
  return [
    { ...a, x: a.x - nx * move, z: a.z - nz * move, vx: a.vx - nx * nudge, vz: a.vz - nz * nudge },
    { ...b, x: b.x + nx * move, z: b.z + nz * move, vx: b.vx + nx * nudge, vz: b.vz + nz * nudge },
  ];
}
