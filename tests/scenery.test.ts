import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { buildTrack } from "../src/lib/track/track";
import { buildScenery, applyAtmosphere, SCENERY_CONFIG } from "../src/game/scenery";

describe("scenery", () => {
  const { group, sunDirection } = buildScenery(buildTrack());

  it("builds the pines, rocks, fences and terrain", () => {
    const meshes: THREE.Object3D[] = [];
    group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o); });
    const instanced = meshes.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
    expect(instanced.some((m) => m.count === SCENERY_CONFIG.pineCount)).toBe(true);
    expect(instanced.some((m) => m.count === SCENERY_CONFIG.rockCount)).toBe(true);
    expect(meshes.length).toBeGreaterThan(10);
  });
  it("has a low sun (near the horizon)", () => {
    expect(sunDirection.y).toBeGreaterThan(0);
    expect(sunDirection.y).toBeLessThan(0.3);
  });
  it("adds sunset fog and sky colour to a scene", () => {
    const scene = new THREE.Scene();
    applyAtmosphere(scene);
    expect(scene.fog).toBeInstanceOf(THREE.FogExp2);
    expect(scene.background).toBeInstanceOf(THREE.Color);
  });
});
