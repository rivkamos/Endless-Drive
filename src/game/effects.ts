/**
 * Atmosphere and speed effects: wipers on the windshield, snow streaks that stretch with speed,
 * radial edge blur and a warm sunset sheen (DOM overlay), and a light camera shake.
 */
import * as THREE from "three";
import { theme } from "@/lib/theme";
import { cameraShake, speedIntensity, wiperAngle } from "@/lib/effects/speedFx";

const FLAKES = 700;
const BOX = { halfWidth: 14, minY: -1.5, maxY: 9, near: 3, far: 45 };

export interface Effects {
  /** Wiper arms; add to the cockpit group so they only show from the cockpit view. */
  wipers: THREE.Group;
  /** Snow streaks; add to the car rig. */
  snow: THREE.LineSegments;
  /** Advances all effects; returns the camera shake offset (metres) to add to the camera position. */
  update(dt: number, timeSec: number, speedKmh: number): { x: number; y: number };
  dispose(): void;
}

function buildWipers(disposables: { dispose(): void }[]): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x15110f });
  disposables.push(mat);
  const armGeo = new THREE.BoxGeometry(0.5, 0.02, 0.012);
  const bladeGeo = new THREE.BoxGeometry(0.3, 0.03, 0.012);
  disposables.push(armGeo, bladeGeo);
  for (const x of [-0.55, 0.05]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.08, -1.0);
    const arm = new THREE.Mesh(armGeo, mat);
    arm.position.x = 0.25;
    const blade = new THREE.Mesh(bladeGeo, mat);
    blade.position.set(0.3, 0.02, 0);
    pivot.add(arm, blade);
    pivot.userData.wiper = true;
    group.add(pivot);
  }
  return group;
}

export function buildEffects(host: HTMLElement): Effects {
  const disposables: { dispose(): void }[] = [];
  const wipers = buildWipers(disposables);

  // Snow streaks, stored as head positions in car space (-Z forward); each flake is a line segment.
  const rnd = Math.random;
  const heads = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES; i++) {
    heads[i * 3] = (rnd() * 2 - 1) * BOX.halfWidth;
    heads[i * 3 + 1] = BOX.minY + rnd() * (BOX.maxY - BOX.minY);
    heads[i * 3 + 2] = -(BOX.near + rnd() * (BOX.far - BOX.near));
  }
  const positions = new Float32Array(FLAKES * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.LineBasicMaterial({ color: theme.colors.snow, transparent: true, opacity: 0.55, fog: false });
  disposables.push(geo, mat);
  const snow = new THREE.LineSegments(geo, mat);
  snow.frustumCulled = false;

  // Edge blur + warm sheen overlay. The backdrop blur is masked to the screen edges only.
  const overlay = document.createElement("div");
  overlay.dataset.testid = "speed-fx";
  overlay.style.cssText = [
    "position:absolute", "inset:0", "pointer-events:none", "opacity:0",
    "backdrop-filter:blur(7px)", "-webkit-backdrop-filter:blur(7px)",
    "-webkit-mask-image:radial-gradient(ellipse at center, transparent 42%, #000 100%)",
    "mask-image:radial-gradient(ellipse at center, transparent 42%, #000 100%)",
    "background:radial-gradient(ellipse at center, transparent 50%, rgba(7,6,11,.55) 100%)",
  ].join(";");
  host.appendChild(overlay);
  const sheen = document.createElement("div");
  sheen.style.cssText = [
    "position:absolute", "inset:0", "pointer-events:none", "mix-blend-mode:screen",
    `background:radial-gradient(ellipse at 28% 38%, ${theme.colors.sunset}33 0%, transparent 55%)`,
  ].join(";");
  host.appendChild(sheen);

  function update(dt: number, timeSec: number, speedKmh: number) {
    const k = speedIntensity(speedKmh);
    const v = speedKmh / 3.6;
    const tail = 0.08 + k * 2.2;
    for (let i = 0; i < FLAKES; i++) {
      const o = i * 3;
      heads[o + 2] += v * dt; // the car drives into the snow
      heads[o + 1] -= 1.2 * dt;
      heads[o] += Math.sin(timeSec + i) * 0.1 * dt;
      if (heads[o + 2] > 1.5 || heads[o + 1] < BOX.minY) {
        heads[o] = (rnd() * 2 - 1) * BOX.halfWidth;
        heads[o + 1] = BOX.minY + rnd() * (BOX.maxY - BOX.minY);
        heads[o + 2] = -(BOX.far - rnd() * 8);
      }
      const p = i * 6;
      positions[p] = heads[o]; positions[p + 1] = heads[o + 1]; positions[p + 2] = heads[o + 2];
      positions[p + 3] = heads[o]; positions[p + 4] = heads[o + 1]; positions[p + 5] = heads[o + 2] - tail;
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 0.35 + 0.35 * k;

    const angle = wiperAngle(timeSec);
    for (const w of wipers.children) w.rotation.z = angle;

    overlay.style.opacity = String(k * 0.95);
    overlay.dataset.intensity = k.toFixed(2);
    return cameraShake(timeSec, speedKmh);
  }

  function dispose() {
    disposables.forEach((d) => d.dispose());
    overlay.remove();
    sheen.remove();
  }

  return { wipers, snow, update, dispose };
}
