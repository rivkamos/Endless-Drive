/** Single source of truth for the visual palette ("cinematic cockpit at sunset"). */
export const theme = {
  colors: {
    bg: "#07060b",
    skyTop: "#1a1033",
    skyMid: "#3b1d4a",
    sunset: "#ff8a1f",
    sunGlow: "#ffb347",
    accent: "#ff6a00",
    danger: "#ff2a2a",
    text: "#f4efe9",
    muted: "#9a8fa3",
    panel: "rgba(10, 8, 14, 0.78)",
    snow: "#e8f0ff",
  },
  glow: {
    accent: "0 0 18px rgba(255, 106, 0, 0.55)",
    danger: "0 0 14px rgba(255, 42, 42, 0.8)",
  },
  fonts: {
    digital: '"Orbitron", "Segoe UI", "Consolas", monospace',
    ui: '"Segoe UI", "Arial", sans-serif',
  },
} as const;

/** Emits the palette as CSS custom properties for use in globals.css. */
export function themeCssVars(): string {
  const c = theme.colors;
  return [
    `--bg:${c.bg}`, `--sky-top:${c.skyTop}`, `--sky-mid:${c.skyMid}`,
    `--sunset:${c.sunset}`, `--sun-glow:${c.sunGlow}`, `--accent:${c.accent}`,
    `--danger:${c.danger}`, `--text:${c.text}`, `--muted:${c.muted}`,
    `--panel:${c.panel}`, `--snow:${c.snow}`,
    `--glow-accent:${theme.glow.accent}`, `--font-digital:${theme.fonts.digital}`,
    `--font-ui:${theme.fonts.ui}`,
  ].join(";");
}
