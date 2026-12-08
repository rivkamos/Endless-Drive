"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { buildTrack, pointAtDistance, projectOnTrack } from "@/lib/track/track";
import { applyAtmosphere, buildScenery } from "@/game/scenery";
import { buildCockpit } from "@/game/cockpit";
import { buildCarBody } from "@/game/carBody";
import { lookFromKeys, nextView, stepLook, viewPose, type CameraView } from "@/lib/camera/views";
import {
  NO_INPUT, createVehicleState, stepVehicle, surfaceFromTrack, speedKmh, type VehicleState,
} from "@/lib/vehicle/sim";
import { VEHICLE_CONFIG } from "@/lib/vehicle/config";
import { bestLap, countdownPhase, createLapState, rankOf, totalProgress, updateLaps } from "@/lib/race/laps";
import { beep } from "@/game/beep";
import { EMPTY_HUD, type HudData } from "@/game/Hud";
import { inputFromKeys, resetPose, stepSteer } from "@/lib/vehicle/controls";

const EYE_HEIGHT = 1.15;
const MAX_FRAME = 0.1;
const MIRROR_SIZE = { width: 384, height: 96 };
const MIRROR_EYE = new THREE.Vector3(0.3, 0.33, -0.5);
const HUD_INTERVAL = 0.1;
const GAME_KEYS = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Space", "KeyR", "Escape", "KeyC", "KeyQ", "KeyE",
]);

/** Runs the solo driving loop inside `host`. Returns pause state and controls for the React overlay. */
export function useDrive(host: React.RefObject<HTMLDivElement | null>) {
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [hud, setHud] = useState<HudData>(EMPTY_HUD);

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
    // The rig follows the car (position and heading); the camera turns inside it for head-look.
    const rig = new THREE.Group();
    const cockpit = buildCockpit();
    const body = buildCarBody(EYE_HEIGHT);
    rig.add(cockpit.group, body.group, camera);
    scene.add(rig);
    // Rear-view mirror: a second camera looking backwards, rendered to a small target shown on the mirror glass.
    const mirrorTarget = new THREE.WebGLRenderTarget(MIRROR_SIZE.width, MIRROR_SIZE.height);
    mirrorTarget.texture.colorSpace = THREE.SRGBColorSpace;
    cockpit.setMirrorTexture(mirrorTarget.texture);
    const mirrorCam = new THREE.PerspectiveCamera(40, MIRROR_SIZE.width / MIRROR_SIZE.height, 0.2, 3000);
    mirrorCam.position.copy(MIRROR_EYE);
    mirrorCam.rotation.y = Math.PI;
    rig.add(mirrorCam);
    let view: CameraView = "cockpit";
    let look = 0;
    let frameNo = 0;

    const start = pointAtDistance(track, 0);
    let state: VehicleState = createVehicleState(start.position.x, start.position.z, start.heading);
    let steer = 0;
    // Dev/test hook: ?debugProgress=<metres> starts that far into the lap (never in production builds).
    const debugProgress = process.env.NODE_ENV !== "production"
      ? Number(new URLSearchParams(window.location.search).get("debugProgress")) || 0 : 0;
    if (debugProgress > 0) {
      const p = pointAtDistance(track, debugProgress);
      state = createVehicleState(p.position.x, p.position.z, p.heading);
    }
    let laps = createLapState(track.length, debugProgress, 0, debugProgress);
    let countdown = 0;
    let lastLabel = "";
    let raceTime = 0;
    let hudAcc = 0;
    let acc = 0;
    let racing = false;
    let countdownLabel = "3";
    let last = performance.now();
    const keys = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (!GAME_KEYS.has(e.code)) return;
      e.preventDefault();
      if (e.code === "Escape") {
        if (!e.repeat) setPausedBoth(!pausedRef.current);
        return;
      }
      if (e.code === "KeyC") {
        if (!e.repeat && !pausedRef.current) view = nextView(view);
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
        countdown += frame;
        const phase = countdownPhase(countdown);
        if (phase.label !== lastLabel) {
          lastLabel = phase.label;
          if (phase.beep) beep(phase.beep);
        }
        racing = phase.racing;
        countdownLabel = phase.label;
        const input = racing ? inputFromKeys(keys) : { steer: 0, throttle: 0, brake: 0, handbrake: false };
        steer = stepSteer(steer, input.steer, frame);
        acc += frame;
        const dt = VEHICLE_CONFIG.fixedDt;
        while (acc >= dt) {
          state = stepVehicle(state, { ...NO_INPUT, ...input, steer }, dt, surfaceFromTrack(track, state.x, state.z));
          acc -= dt;
        }
        if (racing) {
          raceTime += frame;
          laps = updateLaps(laps, projectOnTrack(track, state.x, state.z).distance, raceTime);
        }
      }
      const near = pointAtDistance(track, projectOnTrack(track, state.x, state.z).distance);
      rig.position.set(state.x, near.position.y + EYE_HEIGHT, state.z);
      rig.rotation.set(0, state.heading + Math.PI, 0);
      const pose = viewPose(view);
      if (!pausedRef.current) look = stepLook(look, pose.allowLook ? lookFromKeys(keys) : 0, frame);
      camera.position.set(pose.offset.x, pose.offset.y, pose.offset.z);
      camera.rotation.set(-pose.pitch, pose.allowLook ? -look : 0, 0);
      cockpit.group.visible = pose.showCockpit;
      body.group.visible = pose.showBody;
      cockpit.update(steer, speedKmh(state), state.rpm, state.gear);
      el.dataset.speed = speedKmh(state).toFixed(1);
      el.dataset.x = state.x.toFixed(2);
      el.dataset.z = state.z.toFixed(2);
      el.dataset.view = view;
      el.dataset.look = look.toFixed(2);
      el.dataset.lap = String(laps.lap);
      el.dataset.laps = laps.lapTimes.map((t) => t.toFixed(2)).join(",");
      el.dataset.racing = String(racing);
      hudAcc += frame;
      if (hudAcc >= HUD_INTERVAL) {
        hudAcc = 0;
        setHud({
          label: countdownLabel,
          place: rankOf([totalProgress(laps)], 0),
          total: 1,
          lap: laps.lap,
          time: raceTime,
          lapTimes: laps.lapTimes,
          best: bestLap(laps),
          finished: laps.finished,
          cars: [{ x: state.x, z: state.z, self: true }],
        });
      }
      // Mirror image every other frame, only while the cockpit (and so the mirror) is visible.
      if (pose.showCockpit && frameNo++ % 2 === 0) {
        cockpit.group.visible = false;
        renderer.setRenderTarget(mirrorTarget);
        renderer.render(scene, mirrorCam);
        renderer.setRenderTarget(null);
        cockpit.group.visible = true;
      }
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
      body.dispose();
      mirrorTarget.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host]);

  return { paused, hud, resume: () => setPausedBoth(false) };
}
