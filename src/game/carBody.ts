/** Simple procedural exterior of the player's car, shown in the hood and chase views. Car space: -Z forward, ground at y = -groundOffset. */
import * as THREE from "three";
import { theme } from "@/lib/theme";

export interface CarBody {
  group: THREE.Group;
  dispose(): void;
}

export function buildCarBody(groundOffset: number): CarBody {
  const group = new THREE.Group();
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geos.push(geo); mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y - groundOffset, z);
    group.add(mesh);
  };
  const paint = new THREE.MeshLambertMaterial({ color: 0x1a1316 });
  const glass = new THREE.MeshLambertMaterial({ color: 0x07060a });
  const stripe = new THREE.MeshBasicMaterial({ color: theme.colors.accent });
  const tail = new THREE.MeshBasicMaterial({ color: theme.colors.danger });
  // Body, hood (extends forward past the eye), cabin and wheels.
  part(1.8, 0.45, 4.3, 0, 0.55, -0.4, paint);
  part(1.5, 0.45, 2.0, 0, 0.98, 0.35, glass);
  part(0.5, 0.02, 1.5, 0, 0.79, -1.5, stripe);
  part(1.5, 0.12, 0.05, 0, 0.7, 1.76, tail);
  for (const x of [-0.95, 0.95]) for (const z of [-1.4, 1.1]) part(0.25, 0.6, 0.6, x, 0.3, z, new THREE.MeshLambertMaterial({ color: 0x050505 }));
  return { group, dispose: () => { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); } };
}
