import { test, expect } from "@playwright/test";

async function startDriving(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByLabel("כינוי").fill("רוכב");
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("button", { name: "נגד המחשב" }).click();
  await expect(page.getByTestId("game").locator("canvas")).toBeVisible();
}

const speed = async (page: import("@playwright/test").Page) =>
  Number(await page.getByTestId("game").getAttribute("data-speed"));

test("holding the up arrow accelerates the car", async ({ page }) => {
  await startDriving(page);
  await expect.poll(() => speed(page)).toBe(0);
  await page.keyboard.down("ArrowUp");
  await expect.poll(() => speed(page), { timeout: 8000 }).toBeGreaterThan(20);
  await page.keyboard.up("ArrowUp");
});

test("R returns the car to the road and Esc opens the pause menu", async ({ page }) => {
  await startDriving(page);
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await expect.poll(() => speed(page), { timeout: 8000 }).toBeGreaterThan(20);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("KeyR");
  await expect.poll(() => speed(page)).toBe(0);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "הפסקה" })).toBeVisible();
  await page.getByRole("button", { name: "המשך" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "יציאה מהמרוץ" }).click();
  await expect(page.getByRole("button", { name: "נגד המחשב" })).toBeVisible();
});

const attr = (page: import("@playwright/test").Page, name: string) => page.getByTestId("game").getAttribute(name);

test("C cycles the three views", async ({ page }) => {
  await startDriving(page);
  await expect.poll(() => attr(page, "data-view")).toBe("cockpit");
  await page.keyboard.press("KeyC");
  await expect.poll(() => attr(page, "data-view")).toBe("hood");
  await page.keyboard.press("KeyC");
  await expect.poll(() => attr(page, "data-view")).toBe("chase");
  await page.keyboard.press("KeyC");
  await expect.poll(() => attr(page, "data-view")).toBe("cockpit");
});

test("Q and E turn the head and it returns on release", async ({ page }) => {
  await startDriving(page);
  await page.keyboard.down("KeyE");
  await expect.poll(async () => Number(await attr(page, "data-look"))).toBeGreaterThan(0.5);
  await page.keyboard.up("KeyE");
  await expect.poll(async () => Number(await attr(page, "data-look"))).toBe(0);
  await page.keyboard.down("KeyQ");
  await expect.poll(async () => Number(await attr(page, "data-look"))).toBeLessThan(-0.5);
  await page.keyboard.up("KeyQ");
  await expect.poll(async () => Number(await attr(page, "data-look"))).toBe(0);
});
