import * as THREE from "three";
import { theme } from "@/lib/theme";
import { type Track, pointAtDistance } from "@/lib/track/track";

/** Tuning for the scenery, kept in one place. */
export const SCENERY_CONFIG = {
  seed: 1337,
  fenceOffset: 8.5,
  fenceHeight: 1.1,
  fenceSegmentLength: 10,
  /** Lateral offsets (from the centerline) of the terrain ribbon vertices; road edge is roadWidth / 2. */
  terrainOffsets: [-60, -30, -14, -7, 7, 14, 30, 60],
  /** Terrain rises outwards: metres of height per metre beyond the road edge. */
  slopeGradient: 0.35,
  pineCount: 1400,
  rockCount: 160,
  fogDensity: 0.0016,
} as const;

/** Small deterministic PRNG so the scenery is identical on every load. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function frame(track: Track, d: number) {
  const p = pointAtDistance(track, d);
  // Right-hand normal on the ground plane.
  return { p, nx: -p.tangent.z, nz: p.tangent.x };
}

function buildRoad(track: Track): THREE.Mesh {
  const half = track.roadWidth / 2;
  const n = track.samples.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const { p, nx, nz } = frame(track, (i % n) * track.sampleSpacing);
    pos.push(p.position.x - nx * half, p.position.y + 0.02, p.position.z - nz * half);
    pos.push(p.position.x + nx * half, p.position.y + 0.02, p.position.z + nz * half);
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Wet dark tarmac that picks up the orange sun reflection.
  const m = new THREE.MeshStandardMaterial({ color: 0x1a1820, roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide });
  return new THREE.Mesh(g, m);
}

function buildTerrain(track: Track): THREE.Mesh {
  const half = track.roadWidth / 2;
  const offs = SCENERY_CONFIG.terrainOffsets;
  const n = track.samples.length;
  const stride = offs.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const { p, nx, nz } = frame(track, (i % n) * track.sampleSpacing);
    for (const o of offs) {
      const beyond = Math.max(0, Math.abs(o) - half);
      // Snow banks slope up away from the road; vertices next to the road sit just below it.
      const y = p.position.y - 0.05 + beyond * SCENERY_CONFIG.slopeGradient;
      pos.push(p.position.x + nx * o, y, p.position.z + nz * o);
    }
    if (i < n) {
      for (let k = 0; k < stride - 1; k++) {
        if (offs[k] < 0 && offs[k + 1] > 0) continue; // leave the road gap open
        const a = i * stride + k;
        const b = a + stride;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: theme.colors.snow, roughness: 0.9, side: THREE.DoubleSide });
  return new THREE.Mesh(g, m);
}

function buildFences(track: Track): THREE.Group {
  const group = new THREE.Group();
  const segLen = SCENERY_CONFIG.fenceSegmentLength;
  const count = Math.floor(track.length / segLen);
  const rail = new THREE.BoxGeometry(0.12, 0.14, segLen);
  const post = new THREE.BoxGeometry(0.18, SCENERY_CONFIG.fenceHeight, 0.18);
  const mat = new THREE.MeshStandardMaterial({ color: 0x3a2e2a, roughness: 0.8 });
  const rails = new THREE.InstancedMesh(rail, mat, count * 4);
  const posts = new THREE.InstancedMesh(post, mat, count * 2);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  let r = 0;
  let s = 0;
  for (let i = 0; i < count; i++) {
    const { p, nx, nz } = frame(track, (i + 0.5) * segLen);
    q.setFromAxisAngle(up, p.heading);
    for (const side of [-1, 1]) {
      const x = p.position.x + nx * side * SCENERY_CONFIG.fenceOffset;
      const z = p.position.z + nz * side * SCENERY_CONFIG.fenceOffset;
      for (const h of [0.55, 0.95]) {
        m.compose(new THREE.Vector3(x, p.position.y + h, z), q, one);
        rails.setMatrixAt(r++, m);
      }
      m.compose(new THREE.Vector3(x, p.position.y + SCENERY_CONFIG.fenceHeight / 2, z), q, one);
      posts.setMatrixAt(s++, m);
    }
  }
  rails.count = r;
  posts.count = s;
  group.add(rails, posts);
  return group;
}

function buildPines(track: Track, rand: () => number): THREE.Group {
  const group = new THREE.Group();
  const count = SCENERY_CONFIG.pineCount;
  // Three stacked cones per tree plus a trunk, in dark green.
  const cone = new THREE.ConeGeometry(1, 1, 7);
  const trunk = new THREE.CylinderGeometry(0.15, 0.2, 1, 5);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x0b1f17, roughness: 1 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 1 });
  const tiers = [
    { r: 2.4, h: 3.2, y: 2.2 },
    { r: 1.8, h: 2.8, y: 3.9 },
    { r: 1.1, h: 2.4, y: 5.4 },
  ];
  const tierMeshes = tiers.map(() => new THREE.InstancedMesh(cone, foliageMat, count));
  const trunks = new THREE.InstancedMesh(trunk, trunkMat, count);
  const m = new THREE.Matrix4();
  const half = track.roadWidth / 2;
  const noRotation = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    const d = rand() * track.length;
    const side = rand() < 0.5 ? -1 : 1;
    // Mostly lining the road just beyond the fences, thinning out up the slope.
    const lateral = SCENERY_CONFIG.fenceOffset + 3 + Math.pow(rand(), 1.6) * 45;
    const { p, nx, nz } = frame(track, d);
    const x = p.position.x + nx * side * lateral;
    const z = p.position.z + nz * side * lateral;
    const y = p.position.y - 0.05 + Math.max(0, lateral - half) * SCENERY_CONFIG.slopeGradient;
    const scale = 0.8 + rand() * 1.1;
    m.compose(new THREE.Vector3(x, y + scale * 0.5, z), noRotation, new THREE.Vector3(1, scale * 2, 1));
    trunks.setMatrixAt(i, m);
    tiers.forEach((t, k) => {
      m.compose(
        new THREE.Vector3(x, y + t.y * scale, z),
        noRotation,
        new THREE.Vector3(t.r * scale, t.h * scale, t.r * scale),
      );
      tierMeshes[k].setMatrixAt(i, m);
    });
  }
  group.add(trunks, ...tierMeshes);
  return group;
}

function buildRocks(track: Track, rand: () => number): THREE.InstancedMesh {
  const count = SCENERY_CONFIG.rockCount;
  const mesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0x3b3640, roughness: 0.95, flatShading: true }),
    count,
  );
  const m = new THREE.Matrix4();
  const half = track.roadWidth / 2;
  for (let i = 0; i < count; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const lateral = SCENERY_CONFIG.fenceOffset + 2 + rand() * 30;
    const { p, nx, nz } = frame(track, rand() * track.length);
    const s = 0.5 + rand() * 1.8;
    const y = p.position.y + Math.max(0, lateral - half) * SCENERY_CONFIG.slopeGradient;
    m.compose(
      new THREE.Vector3(p.position.x + nx * side * lateral, y + s * 0.3, p.position.z + nz * side * lateral),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3)),
      new THREE.Vector3(s * 1.2, s * 0.8, s),
    );
    mesh.setMatrixAt(i, m);
  }
  return mesh;
}

function buildMountains(track: Track, rand: () => number): THREE.Group {
  const group = new THREE.Group();
  const bounds = new THREE.Box3();
  for (const s of track.samples) bounds.expandByPoint(new THREE.Vector3(s.position.x, s.position.y, s.position.z));
  const center = bounds.getCenter(new THREE.Vector3());
  const radius = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) / 2 + 700;
  const rock = new THREE.MeshStandardMaterial({ color: 0x2c2740, roughness: 1, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: theme.colors.snow, roughness: 0.9, flatShading: true, emissive: 0x2a1a30 });
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + rand() * 0.2;
    const r = radius + rand() * 500;
    const h = 220 + rand() * 360;
    const w = 180 + rand() * 220;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), rock);
    peak.position.set(center.x + Math.cos(a) * r, h / 2 - 10, center.z + Math.sin(a) * r);
    // Snow cap.
    const capH = h * 0.38;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.38, capH, 6), capMat);
    cap.position.set(peak.position.x, h - capH / 2 - 10, peak.position.z);
    group.add(peak, cap);
  }
  return group;
}

function buildSky(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(theme.colors.skyTop) },
      mid: { value: new THREE.Color(theme.colors.skyMid) },
      horizon: { value: new THREE.Color(theme.colors.sunset) },
    },
    vertexShader:
      "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader:
      "varying vec3 vDir; uniform vec3 top; uniform vec3 mid; uniform vec3 horizon;" +
      "void main(){ float h = clamp(vDir.y, 0.0, 1.0);" +
      " vec3 c = mix(horizon, mid, smoothstep(0.0, 0.25, h)); c = mix(c, top, smoothstep(0.2, 0.8, h));" +
      " gl_FragColor = vec4(c, 1.0); }",
  });
  return new THREE.Mesh(new THREE.SphereGeometry(4000, 24, 16), mat);
}

export interface Scenery {
  group: THREE.Group;
  /** Direction towards the sun. */
  sunDirection: THREE.Vector3;
}

/** Builds the full mountain scene (lighting, sky, terrain, road, fences, trees, rocks, mountains). */
export function buildScenery(track: Track): Scenery {
  const rand = mulberry32(SCENERY_CONFIG.seed);
  const group = new THREE.Group();
  group.add(
    buildSky(),
    buildTerrain(track),
    buildRoad(track),
    buildFences(track),
    buildPines(track, rand),
    buildRocks(track, rand),
    buildMountains(track, rand),
  );

  // Low orange sun, purple ambient fill.
  const sunDirection = new THREE.Vector3(-0.8, 0.18, -0.55).normalize();
  const sun = new THREE.DirectionalLight(theme.colors.sunGlow, 3.2);
  sun.position.copy(sunDirection.clone().multiplyScalar(1000));
  const hemi = new THREE.HemisphereLight(theme.colors.skyMid, 0x1a1420, 0.9);
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(90, 24),
    new THREE.MeshBasicMaterial({ color: theme.colors.sunGlow, fog: false }),
  );
  sunDisc.position.copy(sunDirection.clone().multiplyScalar(3500));
  sunDisc.lookAt(0, 0, 0);
  group.add(sun, hemi, sunDisc);
  return { group, sunDirection };
}

/** Applies atmosphere (fog and background) to a scene. */
export function applyAtmosphere(scene: THREE.Scene): void {
  scene.background = new THREE.Color(theme.colors.skyMid);
  scene.fog = new THREE.FogExp2(0x7a3d4a, SCENERY_CONFIG.fogDensity);
}
