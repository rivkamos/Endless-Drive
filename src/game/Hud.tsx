"use client";
import { useEffect, useRef } from "react";
import { buildTrack, type Track } from "@/lib/track/track";
import { formatTime, LAP_CONFIG } from "@/lib/race/laps";
import { theme } from "@/lib/theme";

export interface MapCar { x: number; z: number; self: boolean }

export interface HudData {
  label: string;
  place: number;
  total: number;
  lap: number;
  time: number;
  lapTimes: readonly number[];
  best: number | null;
  finished: boolean;
  cars: readonly MapCar[];
}

export const EMPTY_HUD: HudData = {
  label: "", place: 1, total: 1, lap: 1, time: 0, lapTimes: [], best: null, finished: false, cars: [],
};

const MAP_SIZE = 140;
let mapTrack: Track | null = null;

function drawMap(canvas: HTMLCanvasElement, cars: readonly MapCar[]) {
  const track = (mapTrack ??= buildTrack());
  const g = canvas.getContext("2d");
  if (!g) return;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of track.samples) {
    minX = Math.min(minX, s.position.x); maxX = Math.max(maxX, s.position.x);
    minZ = Math.min(minZ, s.position.z); maxZ = Math.max(maxZ, s.position.z);
  }
  const pad = 10;
  const scale = (MAP_SIZE - pad * 2) / Math.max(maxX - minX, maxZ - minZ);
  // North up: +Z is drawn upwards, +X to the right.
  const px = (x: number) => pad + (x - minX) * scale;
  const py = (z: number) => MAP_SIZE - pad - (z - minZ) * scale;
  g.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
  g.lineWidth = 3;
  g.lineJoin = "round";
  g.strokeStyle = "rgba(244,239,233,0.55)";
  g.beginPath();
  track.samples.forEach((s, i) => (i ? g.lineTo(px(s.position.x), py(s.position.z)) : g.moveTo(px(s.position.x), py(s.position.z))));
  g.closePath();
  g.stroke();
  const start = track.samples[0].position;
  g.fillStyle = theme.colors.text;
  g.fillRect(px(start.x) - 3, py(start.z) - 1, 6, 2);
  for (const c of [...cars].sort((a, b) => Number(a.self) - Number(b.self))) {
    g.fillStyle = c.self ? theme.colors.accent : theme.colors.danger;
    g.shadowColor = g.fillStyle;
    g.shadowBlur = c.self ? 8 : 4;
    g.beginPath();
    g.arc(px(c.x), py(c.z), c.self ? 4.5 : 3.5, 0, Math.PI * 2);
    g.fill();
  }
  g.shadowBlur = 0;
}

/** Minimal HUD: place, lap and time at the top, lap times on the side, minimap in a corner, countdown in the middle. */
export function Hud({ hud }: { hud: HudData }) {
  const map = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (map.current) drawMap(map.current, hud.cars);
  }, [hud.cars]);

  return (
    <div className="hud" aria-live="off">
      <div className="hud-top">
        <span>מקום <b className="gauge-digits" data-testid="hud-place">{hud.place}/{hud.total}</b></span>
        <span>הקפה <b className="gauge-digits" data-testid="hud-lap">{hud.lap}/{LAP_CONFIG.totalLaps}</b></span>
        <span className="gauge-digits" data-testid="hud-time">{formatTime(hud.time)}</span>
      </div>
      <ul className="hud-laps" data-testid="hud-laps">
        {hud.lapTimes.map((t, i) => (
          <li key={i} className={t === hud.best ? "best" : undefined}>
            <span>הקפה {i + 1}</span> <span className="gauge-digits">{formatTime(t)}</span>
          </li>
        ))}
        {hud.best !== null && (
          <li className="best-line">
            <span>הטובה ביותר</span> <span className="gauge-digits" data-testid="hud-best">{formatTime(hud.best)}</span>
          </li>
        )}
      </ul>
      <canvas ref={map} className="hud-map" width={MAP_SIZE} height={MAP_SIZE} data-testid="hud-map" />
      {hud.label && <div className="hud-count gauge-digits" data-testid="hud-count">{hud.label}</div>}
      {hud.finished && <div className="hud-count small">סיימת את המרוץ</div>}
    </div>
  );
}
