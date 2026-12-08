"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { buildTrack, pointAtDistance, projectOnTrack } from "@/lib/track/track";
import { applyAtmosphere, buildScenery } from "@/game/scenery";
import { buildCockpit } from "@/game/cockpit";
import {
  NO_INPUT, createVehicleState, stepVehicle, surfaceFromTrack, speedKmh, type VehicleState,
} from "@/lib/vehicle/sim";
import { VEHICLE_CONFIG } from "@/lib/vehicle/config";
import { inputFromKeys, resetPose, stepSteer } from "@/lib/vehicle/controls";

const EYE_HEIGHT = 1.15;
const MAX_FRAME = 0.1;
const GAME_KEYS = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Space", "KeyR", "Escape",
]);

/** Runs the solo driving loop inside `host`. Returns pause state and controls for the React overlay. */
export function useDrive(host: React.RefObject<HTMLDivElement | null>) {
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  function setPausedBoth(v: boolean) {
    pausedRef.current = v;
    setPaused(v);
  }

  useEffect(() => {
    const el = host.current!;
    const track = buildTrack();
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    applyAtmosphere(scene);
    const scenery = buildScenery(track);
    scene.add(scenery.group);
    const camera = new THREE.PerspectiveCamera(75, el.clientWidth / el.clientHeight, 0.05, 6000);
    camera.rotation.order = "YXZ";
    const cockpit = buildCockpit();
    camera.add(cockpit.group);
    scene.add(camera);

    const start = pointAtDistance(track, 0);
    let state: VehicleState = createVehicleState(start.position.x, start.position.z, start.heading);
    let steer = 0;
    let acc = 0;
    let last = performance.now();
    const keys = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (!GAME_KEYS.has(e.code)) return;
      e.preventDefault();
      if (e.code === "Escape") {
        if (!e.repeat) setPausedBoth(!pausedRef.current);
        return;
      }
      if (e.code === "KeyR") {
        if (!pausedRef.current) {
          const pose = resetPose(track, state.x, state.z);
          state = createVehicleState(pose.x, pose.z, pose.heading);
          steer = 0;
        }
        return;
      }
      keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onBlur = () => keys.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const frame = Math.min((now - last) / 1000, MAX_FRAME);
      last = now;
      if (!pausedRef.current) {
        const input = inputFromKeys(keys);
        steer = stepSteer(steer, input.steer, frame);
        acc += frame;
        const dt = VEHICLE_CONFIG.fixedDt;
        while (acc >= dt) {
          state = stepVehicle(state, { ...NO_INPUT, ...input, steer }, dt, surfaceFromTrack(track, state.x, state.z));
          acc -= dt;
        }
      }
      const near = pointAtDistance(track, projectOnTrack(track, state.x, state.z).distance);
      camera.position.set(state.x, near.position.y + EYE_HEIGHT, state.z);
      camera.rotation.set(0, state.heading + Math.PI, 0);
      cockpit.update(steer, speedKmh(state), state.rpm, state.gear);
      el.dataset.speed = speedKmh(state).toFixed(1);
      el.dataset.x = state.x.toFixed(2);
      el.dataset.z = state.z.toFixed(2);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", onResize);
      cockpit.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host]);

  return { paused, resume: () => setPausedBoth(false) };
}
