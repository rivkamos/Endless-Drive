/**
 * Closed track built from a Catmull-Rom spline.
 * Pure functions only: no rendering dependencies. Ground plane is X/Z, Y is elevation.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TrackPoint {
  position: Vec3;
  /** Unit tangent on the ground plane (x, z). */
  tangent: { x: number; z: number };
  /** Heading in radians, 0 = +Z, positive towards +X. */
  heading: number;
  /** Distance along the track in metres, in [0, length). */
  distance: number;
}

export interface TrackProjection {
  /** Distance along the track of the nearest centerline point. */
  distance: number;
  /** Signed lateral offset in metres; positive = right of travel direction. */
  lateral: number;
  /** Absolute distance from the centerline in metres. */
  offset: number;
}

export interface Track {
  readonly length: number;
  readonly roadWidth: number;
  readonly sampleSpacing: number;
  readonly samples: readonly TrackPoint[];
  /** Distances along the track of the lap checkpoints (index 0 is start/finish at 0). */
  readonly checkpoints: readonly number[];
}

/** Tuning for the mountain track, kept in one place. */
export const TRACK_CONFIG = {
  roadWidth: 12,
  /** Target centerline spacing between resampled points, metres. */
  sampleSpacing: 2.5,
  checkpointCount: 8,
  /** Typical average racing speed used to estimate lap time, m/s (~130 km/h). */
  expectedAverageSpeed: 34,
  /** Horizontal scale applied to the control points to reach ~2.5 km. */
  horizontalScale: 1.265,
  /** Control points: x, z in metres, y elevation in metres. Closed loop. */
  controlPoints: [
    [0, 0, 0], [160, -10, 4], [300, 40, 12], [390, 150, 22], [380, 290, 30],
    [290, 370, 26], [160, 340, 16], [90, 420, 10], [-30, 500, 14], [-170, 470, 24],
    [-260, 360, 30], [-250, 230, 22], [-150, 160, 14], [-170, 60, 8], [-90, -20, 3],
  ] as ReadonlyArray<readonly [number, number, number]>,
} as const;

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Dense sampling of the closed spline, not yet uniform in arc length. */
function sampleSpline(ctrl: ReadonlyArray<readonly [number, number, number]>, perSegment: number): Vec3[] {
  const n = ctrl.length;
  const out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [ctrl[(i + n - 1) % n], ctrl[i], ctrl[(i + 1) % n], ctrl[(i + 2) % n]];
    for (let k = 0; k < perSegment; k++) {
      const t = k / perSegment;
      out.push({
        x: catmullRom(a[0], b[0], c[0], d[0], t),
        y: catmullRom(a[1], b[1], c[1], d[1], t),
        z: catmullRom(a[2], b[2], c[2], d[2], t),
      });
    }
  }
  return out;
}

/** Builds a track from control points, resampled at uniform arc-length spacing. */
export function buildTrack(
  controlPoints: ReadonlyArray<readonly [number, number, number]> = TRACK_CONFIG.controlPoints,
  roadWidth: number = TRACK_CONFIG.roadWidth,
  spacing: number = TRACK_CONFIG.sampleSpacing,
  checkpointCount: number = TRACK_CONFIG.checkpointCount,
): Track {
  // Control points are [x, z, y]; remap to (x, y, z) and apply the horizontal scale.
  const k = TRACK_CONFIG.horizontalScale;
  const dense = sampleSpline(controlPoints.map(([x, z, y]) => [x * k, y, z * k] as const), 64);
  const m = dense.length;
  const cum: number[] = [0];
  for (let i = 0; i < m; i++) {
    const a = dense[i];
    const b = dense[(i + 1) % m];
    cum.push(cum[i] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }
  const total = cum[m];
  const count = Math.max(8, Math.round(total / spacing));
  const step = total / count;

  const positions: Vec3[] = [];
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const s = i * step;
    while (cum[seg + 1] < s) seg++;
    const a = dense[seg];
    const b = dense[(seg + 1) % m];
    const f = (s - cum[seg]) / (cum[seg + 1] - cum[seg]);
    positions.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f });
  }

  const samples: TrackPoint[] = positions.map((p, i) => {
    const prev = positions[(i + count - 1) % count];
    const next = positions[(i + 1) % count];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    return { position: p, tangent: { x: dx / len, z: dz / len }, heading: Math.atan2(dx, dz), distance: i * step };
  });

  const checkpoints = Array.from({ length: checkpointCount }, (_, i) => (i * total) / checkpointCount);
  return { length: total, roadWidth, sampleSpacing: step, samples, checkpoints };
}

/** Wraps a distance into [0, length). */
export function wrapDistance(track: Track, d: number): number {
  const r = d % track.length;
  return r < 0 ? r + track.length : r;
}

/** Point on the centerline at a given distance along the track (linear between samples). */
export function pointAtDistance(track: Track, distance: number): TrackPoint {
  const d = wrapDistance(track, distance);
  const n = track.samples.length;
  const f = d / track.sampleSpacing;
  const i = Math.min(Math.floor(f), n - 1);
  const t = f - i;
  const a = track.samples[i];
  const b = track.samples[(i + 1) % n];
  const tx = a.tangent.x + (b.tangent.x - a.tangent.x) * t;
  const tz = a.tangent.z + (b.tangent.z - a.tangent.z) * t;
  const tl = Math.hypot(tx, tz) || 1;
  return {
    position: {
      x: a.position.x + (b.position.x - a.position.x) * t,
      y: a.position.y + (b.position.y - a.position.y) * t,
      z: a.position.z + (b.position.z - a.position.z) * t,
    },
    tangent: { x: tx / tl, z: tz / tl },
    heading: Math.atan2(tx, tz),
    distance: d,
  };
}

/**
 * Projects a ground position onto the centerline.
 * Brute-force over all segments; track has ~1000 samples, which is cheap enough per vehicle per frame.
 */
export function projectOnTrack(track: Track, x: number, z: number): TrackProjection {
  const n = track.samples.length;
  let bestD2 = Infinity;
  let bestDist = 0;
  let bestLat = 0;
  for (let i = 0; i < n; i++) {
    const a = track.samples[i].position;
    const b = track.samples[(i + 1) % n].position;
    const sx = b.x - a.x;
    const sz = b.z - a.z;
    const l2 = sx * sx + sz * sz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * sx + (z - a.z) * sz) / l2));
    const px = a.x + sx * t;
    const pz = a.z + sz * t;
    const d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestDist = i * track.sampleSpacing + t * track.sampleSpacing;
      // Right of travel (heading 0 = +Z, +X to the right): cross of tangent with offset.
      const len = Math.sqrt(l2);
      bestLat = ((x - px) * (-sz / len)) + ((z - pz) * (sx / len));
      // Sign: right-hand normal of tangent (tx, tz) is (-tz, tx) in this X/Z convention.
    }
  }
  return { distance: wrapDistance(track, bestDist), lateral: bestLat, offset: Math.sqrt(bestD2) };
}

/** Distance in metres from the centerline. */
export function distanceFromCenterline(track: Track, x: number, z: number): number {
  return projectOnTrack(track, x, z).offset;
}

/** True when the position lies on the tarmac (within half the road width of the centerline). */
export function isOnRoad(track: Track, x: number, z: number, margin = 0): boolean {
  return distanceFromCenterline(track, x, z) <= track.roadWidth / 2 + margin;
}

/** Estimated lap time in seconds at a typical average speed. */
export function estimatedLapTime(track: Track, averageSpeed: number = TRACK_CONFIG.expectedAverageSpeed): number {
  return track.length / averageSpeed;
}

/** Index of the checkpoint most recently passed for a given distance along the track. */
export function checkpointIndexAt(track: Track, distance: number): number {
  const d = wrapDistance(track, distance);
  let idx = 0;
  for (let i = 0; i < track.checkpoints.length; i++) if (track.checkpoints[i] <= d) idx = i;
  return idx;
}
