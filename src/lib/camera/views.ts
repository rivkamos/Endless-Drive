/** Camera views and head-look. Pure functions; key codes are KeyboardEvent.code values. */

export const CAMERA_VIEWS = ["cockpit", "hood", "chase"] as const;
export type CameraView = (typeof CAMERA_VIEWS)[number];

export const VIEW_CONFIG = {
  /** Head turn at full look, radians (about 70 degrees). */
  maxLookYaw: 1.2,
  /** Head turn rate towards the target, radians per second. */
  lookRate: 7,
} as const;

/** Next view in the C cycle: cockpit, hood, chase, back to cockpit. */
export function nextView(view: CameraView): CameraView {
  return CAMERA_VIEWS[(CAMERA_VIEWS.indexOf(view) + 1) % CAMERA_VIEWS.length];
}

/** Look target in -1..1: Q looks left (-1), E looks right (+1), both cancel out. */
export function lookFromKeys(keys: ReadonlySet<string>): number {
  return (keys.has("KeyE") ? 1 : 0) - (keys.has("KeyQ") ? 1 : 0);
}

/** Moves the head yaw (radians, positive = right) towards the target without overshooting; the head returns on release. */
export function stepLook(current: number, target: number, dt: number): number {
  const goal = target * VIEW_CONFIG.maxLookYaw;
  const maxStep = VIEW_CONFIG.lookRate * dt;
  const delta = goal - current;
  return Math.abs(delta) <= maxStep ? goal : current + Math.sign(delta) * maxStep;
}

export interface ViewPose {
  /** Camera offset from the driver's eye, in car space (-Z forward, +X right, +Y up). */
  offset: { x: number; y: number; z: number };
  /** Downward pitch, radians. */
  pitch: number;
  /** Whether the cockpit interior is shown. */
  showCockpit: boolean;
  /** Whether the exterior car body is shown. */
  showBody: boolean;
  /** Whether Q/E head-look applies (cockpit only). */
  allowLook: boolean;
}

export function viewPose(view: CameraView): ViewPose {
  switch (view) {
    case "cockpit":
      return { offset: { x: 0, y: 0, z: 0 }, pitch: 0, showCockpit: true, showBody: false, allowLook: true };
    case "hood":
      return { offset: { x: 0, y: -0.05, z: -1.1 }, pitch: 0.04, showCockpit: false, showBody: true, allowLook: false };
    case "chase":
      return { offset: { x: 0, y: 1.1, z: 5.2 }, pitch: 0.16, showCockpit: false, showBody: true, allowLook: false };
  }
}
