import { test, type Page } from "@playwright/test";
import { confirmedAccount, useApi } from "./stack";
const OUT = "C:/Users/Moe/Desktop/aimware/shots";
const variants = [
  { name: "en-light", locale: "en", appearance: "light", contrast: "standard" },
  { name: "en-dark", locale: "en", appearance: "dark", contrast: "standard" },
  { name: "ar-light", locale: "ar", appearance: "light", contrast: "standard" },
  { name: "ar-dark-more", locale: "ar", appearance: "dark", contrast: "more" },
] as const;
async function prep(page: Page, v: (typeof variants)[number]) {
  await page.addInitScript(
    ([l, a, c]) => {
      localStorage.setItem("eulen.locale", l);
      localStorage.setItem("eulen.appearance", a);
      localStorage.setItem("eulen.contrast", c);
    },
    [v.locale, v.appearance, v.contrast] as const,
  );
}
for (const v of variants)
  for (const width of [390, 1280])
    test(`${v.name} ${width}`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 860 });
      await prep(page, v);
      await page.goto("/sign-in");
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${OUT}/${v.name}-${width}-sign-in.png`, fullPage: true });
      await page.locator('button[type="submit"]').click();
      await page.waitForTimeout(400);
      await page.screenshot({
        path: `${OUT}/${v.name}-${width}-sign-in-missing.png`,
        fullPage: true,
      });
      await page.goto("/no-such-page");
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page.screenshot({ path: `${OUT}/${v.name}-${width}-not-found.png`, fullPage: true });
      await useApi(context, {
        preferred_language: v.locale,
        email_verified: false,
        display_name: v.locale === "ar" ? "ليلى حسن" : "Layla Hassan",
      });
      const account = await confirmedAccount();
      await page.goto("/sign-in");
      await page.locator('input[name="email"]').fill(account.email);
      await page.locator('input[type="password"]').fill(account.password);
      await page.locator('button[type="submit"]').click();
      await page.waitForURL(/\/$/);
      await page.locator(".eulen-banner").waitFor();
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${OUT}/${v.name}-${width}-new-chat.png`, fullPage: true });
      if (width >= 1024) await page.locator(".eulen-rail-account button").click();
      else await page.locator(".eulen-workspace-rail-button").click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/${v.name}-${width}-menu.png` });
      await page.keyboard.press("Escape");
      await page.goto("/settings");
      await page.getByRole("radiogroup").first().waitFor();
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${OUT}/${v.name}-${width}-settings.png`, fullPage: true });
    });
test("forced colors and 200% text", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/sign-in");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/forced-colors-sign-in.png`, fullPage: true });
  await page.emulateMedia({ forcedColors: "none" });
  await page.setViewportSize({ width: 390, height: 860 });
  await page.addStyleTag({ content: "html{font-size:200% !important}" }).catch(() => undefined);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/large-text-sign-in.png`, fullPage: true });
});
