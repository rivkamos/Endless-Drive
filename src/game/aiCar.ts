/** Dark procedural opponent car with glowing red brake lights. Car space: -Z forward, origin at ground level. */
import * as THREE from "three";
import { theme } from "@/lib/theme";

export interface AiCarModel {
  group: THREE.Group;
  /** 0..1: how hard the car is braking; brightens the rear lights and their glow. */
  setBrake(amount: number): void;
  dispose(): void;
}

const IDLE_GLOW = 0.55;

export function buildAiCar(): AiCarModel {
  const group = new THREE.Group();
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geos.push(geo); mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const paint = new THREE.MeshLambertMaterial({ color: 0x15111a });
  const glass = new THREE.MeshLambertMaterial({ color: 0x050409 });
  const wheel = new THREE.MeshLambertMaterial({ color: 0x050505 });
  part(1.8, 0.45, 4.3, 0, 0.55, 0, paint);
  part(1.5, 0.42, 2.0, 0, 0.98, 0.7, glass);
  for (const x of [-0.95, 0.95]) for (const z of [-1.2, 1.4]) part(0.25, 0.6, 0.6, x, 0.3, z, wheel);

  // Tail lights: bright emissive bars plus additive glow sprites.
  const lightMat = new THREE.MeshBasicMaterial({ color: theme.colors.danger });
  const glowMat = new THREE.MeshBasicMaterial({
    color: theme.colors.danger, transparent: true, opacity: IDLE_GLOW, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const glowGeo = new THREE.PlaneGeometry(1.1, 0.55);
  geos.push(glowGeo); mats.push(lightMat, glowMat);
  for (const x of [-0.6, 0.6]) {
    part(0.5, 0.14, 0.06, x, 0.75, 2.17, lightMat);
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.set(x, 0.75, 2.25);
    group.add(glow);
  }
  return {
    group,
    setBrake(amount) {
      const a = Math.min(Math.max(amount, 0), 1);
      glowMat.opacity = IDLE_GLOW + (1 - IDLE_GLOW) * a;
      lightMat.color.set(theme.colors.danger).multiplyScalar(1 + a * 0.6);
    },
    dispose() { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); },
  };
}
