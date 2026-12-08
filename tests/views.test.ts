import { describe, it, expect } from "vitest";
import { nextView, lookFromKeys, stepLook, viewPose, VIEW_CONFIG, CAMERA_VIEWS } from "../src/lib/camera/views";

describe("nextView", () => {
  it("cycles through the three views and wraps around", () => {
    expect(CAMERA_VIEWS).toHaveLength(3);
    expect(nextView("cockpit")).toBe("hood");
    expect(nextView("hood")).toBe("chase");
    expect(nextView("chase")).toBe("cockpit");
  });
});

describe("head look", () => {
  it("maps Q to left, E to right and cancels both", () => {
    expect(lookFromKeys(new Set(["KeyQ"]))).toBe(-1);
    expect(lookFromKeys(new Set(["KeyE"]))).toBe(1);
    expect(lookFromKeys(new Set(["KeyQ", "KeyE"]))).toBe(0);
  });
  it("turns towards the target without overshooting and returns on release", () => {
    let yaw = 0;
    for (let i = 0; i < 120; i++) yaw = stepLook(yaw, 1, 1 / 60);
    expect(yaw).toBeCloseTo(VIEW_CONFIG.maxLookYaw);
    const partial = stepLook(0, -1, 1 / 60);
    expect(partial).toBeLessThan(0);
    expect(partial).toBeGreaterThan(-VIEW_CONFIG.maxLookYaw);
    for (let i = 0; i < 120; i++) yaw = stepLook(yaw, 0, 1 / 60);
    expect(yaw).toBe(0);
  });
});

describe("viewPose", () => {
  it("shows the cockpit and allows look only in the cockpit view", () => {
    expect(viewPose("cockpit")).toMatchObject({ showCockpit: true, showBody: false, allowLook: true });
    expect(viewPose("hood")).toMatchObject({ showCockpit: false, showBody: true, allowLook: false });
    expect(viewPose("chase").offset.z).toBeGreaterThan(viewPose("hood").offset.z);
  });
});
