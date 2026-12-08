import { test, expect } from "@playwright/test";

async function startDriving(page: import("@playwright/test").Page, waitForGo = true) {
  await page.goto("/");
  await page.getByLabel("כינוי").fill("רוכב");
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("button", { name: "נגד המחשב" }).click();
  await expect(page.getByTestId("game").locator("canvas")).toBeVisible();
  // Wait out the countdown: the car is held until GO.
  if (waitForGo) await expect(page.getByTestId("game")).toHaveAttribute("data-racing", "true", { timeout: 20000 });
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

test("the HUD shows place, lap and time and the countdown holds the car", async ({ page }) => {
  await startDriving(page, false);
  await expect(page.getByTestId("hud-place")).toHaveText(/^[1-5]\/5$/);
  await expect(page.getByTestId("hud-lap")).toHaveText("1/3");
  await expect(page.getByTestId("hud-map")).toBeVisible();
  await page.keyboard.down("ArrowUp");
  await expect(page.getByTestId("hud-count")).toBeVisible();
  expect(await speed(page)).toBe(0);
  await expect(page.getByTestId("game")).toHaveAttribute("data-racing", "true", { timeout: 20000 });
  await expect.poll(() => speed(page), { timeout: 8000 }).toBeGreaterThan(20);
  await expect.poll(async () => (await page.getByTestId("hud-time").textContent()) ?? "").not.toBe("0:00.00");
  await page.keyboard.up("ArrowUp");
});

test("crossing the start line records a lap time", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("כינוי").fill("רוכב");
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.goto("/drive?debugProgress=2470");
  await expect(page.getByTestId("game").locator("canvas")).toBeVisible();
  await expect(page.getByTestId("game")).toHaveAttribute("data-racing", "true", { timeout: 20000 });
  await page.keyboard.down("ArrowUp");
  await expect(page.getByTestId("hud-lap")).toHaveText("2/3", { timeout: 20000 });
  await page.keyboard.up("ArrowUp");
  await expect(page.getByTestId("hud-laps").locator("li")).not.toHaveCount(0);
  await expect(page.getByTestId("hud-best")).not.toHaveText("-:--.--");
});

test("AI opponents race: they are counted in the HUD and drive after GO", async ({ page }) => {
  await startDriving(page, false);
  await expect(page.getByTestId("game")).toHaveAttribute("data-ai-count", "4");
  expect(Number(await attr(page, "data-ai-speed"))).toBe(0);
  await expect(page.getByTestId("game")).toHaveAttribute("data-racing", "true", { timeout: 20000 });
  await expect.poll(async () => Number(await attr(page, "data-ai-speed")), { timeout: 10000 }).toBeGreaterThan(30);
});

test("a finished race shows the results screen and saves a personal best", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("כינוי").fill("רוכב");
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.goto("/drive?debugProgress=2470&debugLaps=2");
  await expect(page.getByTestId("game")).toHaveAttribute("data-racing", "true", { timeout: 20000 });
  await page.keyboard.down("ArrowUp");
  await expect(page.getByTestId("results")).toBeVisible({ timeout: 30000 });
  await page.keyboard.up("ArrowUp");
  await expect(page.getByTestId("results-row")).toHaveCount(5);
  await expect(page.getByTestId("results-laps").locator("li")).toHaveCount(3);
  await expect(page.getByTestId("results-best-lap")).not.toHaveText("-:--.--");
  await expect(page.getByTestId("results-new-record")).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("endless-drive:personal-best"));
  expect(saved).toContain("bestLap");
});

test("speed effects: wipers exist and effect strength rises with speed", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("כינוי").fill("רוכב");
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.goto("/drive");
  await expect(page.getByTestId("game").locator("canvas")).toBeVisible();
  await expect(page.getByTestId("game")).toHaveAttribute("data-racing", "true", { timeout: 20000 });
  expect(Number(await page.getByTestId("game").getAttribute("data-fx"))).toBe(0);
  await page.keyboard.down("ArrowUp");
  await expect.poll(async () => Number(await page.getByTestId("game").getAttribute("data-fx")), { timeout: 15000 }).toBeGreaterThan(0.2);
  await expect(page.getByTestId("speed-fx")).not.toHaveCSS("opacity", "0");
  await page.keyboard.up("ArrowUp");
});
