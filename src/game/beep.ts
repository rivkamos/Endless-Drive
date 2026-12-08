/** Countdown beeps via Web Audio, created lazily. Silent if audio is unavailable or blocked. */
let ctx: AudioContext | null = null;

export function beep(kind: "low" | "high"): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    const long = kind === "high";
    osc.frequency.value = long ? 880 : 440;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (long ? 0.6 : 0.25));
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + (long ? 0.65 : 0.3));
  } catch {
    /* audio is optional */
  }
}
