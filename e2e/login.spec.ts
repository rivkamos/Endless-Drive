import { test, expect } from "@playwright/test";

test("הכניסה עם כינוי מובילה לתפריט הראשי והכינוי נשמר בביקור חוזר", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "he");

  await page.getByLabel("כינוי").fill("רוכב");
  await page.getByRole("button", { name: "כניסה" }).click();

  await expect(page.getByRole("button", { name: "נגד המחשב" })).toBeVisible();
  await expect(page.getByRole("button", { name: "נגד חברים" })).toBeVisible();
  await expect(page.getByText("רוכב")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "נגד המחשב" })).toBeVisible();
  await expect(page.getByText("רוכב")).toBeVisible();
});

test("כינוי ריק לא מאפשר כניסה", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("button", { name: "נגד המחשב" })).toHaveCount(0);
});

test("ספרות מחוונים מוצגות LTR", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("כינוי").fill("רוכב");
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.locator(".gauge-digits")).toHaveCSS("direction", "ltr");
});
