"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { buildTrack, pointAtDistance } from "@/lib/track/track";
import { applyAtmosphere, buildScenery } from "@/game/scenery";

/** Preview of the track scenery: a camera glides along the centerline at road level. */
export default function TrackPreview() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    const track = buildTrack();
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    applyAtmosphere(scene);
    scene.add(buildScenery(track).group);
    const camera = new THREE.PerspectiveCamera(70, el.clientWidth / el.clientHeight, 0.1, 6000);

    let raf = 0;
    const start = performance.now();
    const loop = () => {
      const d = ((performance.now() - start) / 1000) * 35;
      const p = pointAtDistance(track, d);
      const ahead = pointAtDistance(track, d + 20);
      camera.position.set(p.position.x, p.position.y + 1.2, p.position.z);
      camera.lookAt(ahead.position.x, ahead.position.y + 1.2, ahead.position.z);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();
    const onResize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={host} style={{ width: "100vw", height: "100vh" }} />;
}
