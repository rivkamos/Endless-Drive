/**
 * Procedural cockpit: steering wheel, gloved hands, dashboard with live gauges, centre screen,
 * vents, A-pillars and windshield frame. No external models or textures.
 * The group is meant to be a child of the camera (camera space: -Z forward, +X right, +Y up),
 * with the camera at the driver's eye.
 */
import * as THREE from "three";
import { theme } from "@/lib/theme";
import { VEHICLE_CONFIG } from "@/lib/vehicle/config";

export const COCKPIT_CONFIG = {
  /** Steering wheel rotation at full lock, radians. */
  maxWheelAngle: 2.2,
  /** Gauge needle sweep, radians (from lower left, clockwise). */
  gaugeSweep: Math.PI * 1.5,
  maxSpeedKmh: 240,
  canvasSize: 1024,
} as const;

export interface Cockpit {
  group: THREE.Group;
  /** steer in -1..1; speed in km/h; rpm in engine rpm; gear 1-based. */
  update(steer: number, speedKmh: number, rpm: number, gear: number): void;
  /** Shows the rear-view camera image on the mirror glass (flipped so it reads like a real mirror). */
  setMirrorTexture(texture: THREE.Texture): void;
  dispose(): void;
}

const black = (c = 0x0b0a0d) => new THREE.MeshLambertMaterial({ color: c });
const glove = () => new THREE.MeshLambertMaterial({ color: 0x141012 });

/** Draws one round gauge with ticks and a needle onto the 2D context. */
function drawGauge(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number,
  value: number, max: number, tickStep: number, labelEvery: number, digits: string, sub: string,
  redFrom?: number,
) {
  const start = Math.PI * 0.75;
  const sweep = COCKPIT_CONFIG.gaugeSweep;
  const accent = theme.colors.accent;
  ctx.save();
  ctx.fillStyle = "#050304";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = r * 0.04; ctx.strokeStyle = accent; ctx.shadowColor = accent; ctx.shadowBlur = r * 0.12;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `${r * 0.13}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (let v = 0, i = 0; v <= max; v += tickStep, i++) {
    const a = start + (v / max) * sweep;
    const major = labelEvery < 100 && i % labelEvery === 0;
    ctx.strokeStyle = redFrom !== undefined && v >= redFrom ? theme.colors.danger : theme.colors.sunGlow;
    ctx.lineWidth = r * (major ? 0.035 : 0.018);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * (major ? 0.78 : 0.84), cy + Math.sin(a) * r * (major ? 0.78 : 0.84));
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = theme.colors.text; ctx.shadowBlur = 0;
      ctx.fillText(String(Math.round(redFrom !== undefined ? v / 1000 : v)), cx + Math.cos(a) * r * 0.64, cy + Math.sin(a) * r * 0.64);
    }
  }
  // Needle.
  const na = start + Math.min(1, Math.max(0, value / max)) * sweep;
  ctx.shadowColor = theme.colors.danger; ctx.shadowBlur = r * 0.1;
  ctx.strokeStyle = theme.colors.danger; ctx.lineWidth = r * 0.04; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * r * 0.86, cy + Math.sin(na) * r * 0.86); ctx.stroke();
  ctx.fillStyle = "#1a1012"; ctx.beginPath(); ctx.arc(cx, cy, r * 0.08, 0, Math.PI * 2); ctx.fill();
  // Digital readout (left-to-right digits).
  ctx.shadowColor = accent; ctx.shadowBlur = r * 0.1;
  ctx.fillStyle = theme.colors.sunGlow; ctx.font = `bold ${r * 0.3}px ${theme.fonts.digital}`;
  ctx.fillText(digits, cx, cy + r * 0.38);
  ctx.font = `${r * 0.11}px ${theme.fonts.digital}`; ctx.fillStyle = theme.colors.muted; ctx.shadowBlur = 0;
  ctx.fillText(sub, cx, cy + r * 0.56);
  ctx.restore();
}

function makeSteeringWheel(): { wheel: THREE.Group; mats: THREE.Material[]; geos: THREE.BufferGeometry[] } {
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const m = (mat: THREE.Material) => (mats.push(mat), mat);
  const g = <T extends THREE.BufferGeometry>(geo: T) => (geos.push(geo), geo);
  const wheel = new THREE.Group();
  const rimR = 0.19;
  const rim = new THREE.Mesh(g(new THREE.TorusGeometry(rimR, 0.019, 14, 40)), m(black(0x0d0c0e)));
  wheel.add(rim);
  const hub = new THREE.Mesh(g(new THREE.CylinderGeometry(0.06, 0.07, 0.035, 24)), m(black(0x121014)));
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  const ring = new THREE.Mesh(
    g(new THREE.TorusGeometry(0.052, 0.004, 8, 24)),
    m(new THREE.MeshBasicMaterial({ color: theme.colors.accent })),
  );
  ring.position.z = 0.019;
  wheel.add(ring);
  for (const a of [0, Math.PI, Math.PI * 1.5]) {
    const spoke = new THREE.Mesh(g(new THREE.BoxGeometry(rimR - 0.03, 0.03, 0.016)), m(black(0x121014)));
    spoke.position.set(Math.cos(a) * (rimR / 2 + 0.02), Math.sin(a) * (rimR / 2 + 0.02), 0);
    spoke.rotation.z = a;
    wheel.add(spoke);
  }
  // Gloved hands at 9 and 3 o'clock, with sleeved forearms; they turn with the wheel.
  for (const side of [-1, 1]) {
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(g(new THREE.BoxGeometry(0.07, 0.085, 0.06)), m(glove()));
    const fingers = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.03, 0.06, 4, 10)), m(glove()));
    fingers.rotation.x = Math.PI / 2; fingers.rotation.z = Math.PI / 2;
    fingers.position.set(0, 0, 0.0);
    const thumb = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.014, 0.04, 4, 8)), m(glove()));
    thumb.position.set(-side * 0.03, 0.045, 0.02); thumb.rotation.z = side * 0.6;
    const arm = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.038, 0.28, 4, 10)), m(black(0x1a1618)));
    arm.position.set(side * 0.04, -0.2, 0.12); arm.rotation.set(0.9, 0, side * -0.25);
    hand.add(palm, fingers, thumb, arm);
    hand.position.set(side * (rimR + 0.002), 0.0, 0);
    wheel.add(hand);
  }
  return { wheel, mats, geos };
}

export function buildCockpit(): Cockpit {
  const group = new THREE.Group();
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.Material | THREE.BufferGeometry>(o: T): T => {
    if (o instanceof THREE.Material) mats.push(o); else geos.push(o as THREE.BufferGeometry);
    return o;
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color = 0x0b0a0d) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), track(black(color)));
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  // Dashboard body: a sloped top and a lower cowl.
  const dash = box(1.5, 0.2, 0.55, 0, -0.5, -0.8);
  dash.rotation.x = -0.14;
  box(1.5, 0.5, 0.2, 0, -0.7, -0.62);
  // Gauge cluster texture (speed centre, tachometer left, small fuel/temperature right).
  const canvas = document.createElement("canvas");
  canvas.width = COCKPIT_CONFIG.canvasSize;
  canvas.height = COCKPIT_CONFIG.canvasSize / 2;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const cluster = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.66, 0.33)),
    track(new THREE.MeshBasicMaterial({ map: tex })),
  );
  cluster.position.set(0, -0.14, -0.8);
  cluster.rotation.x = -0.25;
  group.add(cluster);

  // Centre multimedia screen with a faint glowing map line.
  const screen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.21, 0.12)),
    track(new THREE.MeshBasicMaterial({ color: 0x2a1204 })),
  );
  screen.position.set(0.42, -0.24, -0.78);
  screen.rotation.set(-0.3, -0.2, 0);
  group.add(screen);
  const screenGlow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.17, 0.008)),
    track(new THREE.MeshBasicMaterial({ color: theme.colors.accent })),
  );
  screenGlow.position.set(0.42, -0.24, -0.778);
  screenGlow.rotation.copy(screen.rotation);
  group.add(screenGlow);

  // Air vents on both sides.
  for (const x of [-0.62, 0.62]) {
    const vent = box(0.14, 0.05, 0.03, x, -0.3, -0.7, 0x050405);
    vent.rotation.set(-0.45, x < 0 ? 0.3 : -0.3, 0);
    for (let i = -1; i <= 1; i++) {
      const slat = box(0.12, 0.004, 0.005, x, -0.3 + i * 0.013, -0.68, 0x2a2024);
      slat.rotation.copy(vent.rotation);
    }
  }

  // Roof frame, A-pillars and windshield base frame.
  box(1.7, 0.12, 0.7, 0, 0.58, -0.45);
  const pillar = (side: number) => {
    const p = box(0.07, 0.95, 0.1, side * 0.78, 0.2, -0.78);
    p.rotation.set(0, 0, side * -0.38);
    p.position.set(side * 0.95, 0.12, -0.75);
  };
  pillar(-1); pillar(1);
  box(1.6, 0.04, 0.05, 0, -0.29, -1.05, 0x050405);
  // Rear-view mirror hanging top right: housing plus a glass plane showing the live rear camera.
  const mirror = box(0.36, 0.11, 0.03, 0.3, 0.33, -0.6, 0x0a090b);
  mirror.rotation.y = -0.3;
  const mirrorGlass = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.33, 0.085)),
    track(new THREE.MeshBasicMaterial({ color: 0x120a08 })),
  );
  mirrorGlass.position.copy(mirror.position);
  mirrorGlass.rotation.y = -0.3;
  mirrorGlass.translateZ(0.018);
  group.add(mirrorGlass);

  function setMirrorTexture(texture: THREE.Texture) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.x = -1;
    texture.offset.x = 1;
    const mat = mirrorGlass.material as THREE.MeshBasicMaterial;
    mat.map = texture;
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
  }

  const { wheel, mats: wm, geos: wg } = makeSteeringWheel();
  mats.push(...wm); geos.push(...wg);
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, -0.34, -0.55);
  wheelPivot.rotation.x = -0.35; // tilted back towards the driver
  wheelPivot.add(wheel);
  group.add(wheelPivot);

  // Warm interior light so the dark materials still read.
  const lamp = new THREE.PointLight(0xff7a30, 1.3, 2.5, 1.2);
  lamp.position.set(0, -0.1, -0.5);
  group.add(lamp, new THREE.AmbientLight(0x2a1810, 1.2));

  function update(steer: number, speedKmh: number, rpm: number, gear: number) {
    wheel.rotation.z = -steer * COCKPIT_CONFIG.maxWheelAngle;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#050304";
    ctx.fillRect(0, 0, w, h);
    const r = h * 0.47;
    drawGauge(ctx, w / 2, h / 2, r, speedKmh, COCKPIT_CONFIG.maxSpeedKmh, 10, 4,
      String(Math.round(speedKmh)).padStart(3, "0"), `KM/H  D${gear}`);
    const rpmMax = VEHICLE_CONFIG.redlineRpm + 1000;
    drawGauge(ctx, w * 0.17, h / 2, r * 0.72, rpm, rpmMax, 500, 2,
      String(Math.round(rpm / 10) * 10).padStart(4, "0"), "RPM", VEHICLE_CONFIG.redlineRpm);
    drawGauge(ctx, w * 0.83, h / 2, r * 0.72, 0.62, 1, 0.125, 999, "", "FUEL");
    tex.needsUpdate = true;
  }

  function dispose() {
    tex.dispose();
    geos.forEach((x) => x.dispose());
    mats.forEach((x) => x.dispose());
  }

  update(0, 0, VEHICLE_CONFIG.idleRpm, 1);
  return { group, update, setMirrorTexture, dispose };
}
