import { expect, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { confirmedAccount, NEW_CHAT, REAL_API, useApi } from "./stack";

/**
 * Setup (47-setup.md) in the production image, for an account just made: asked before the workspace
 * opens, and saved in one request. Against a real eulen-backend it is `e2e/backend/onboarding.spec.ts`.
 */

test.skip(REAL_API, "e2e/backend/onboarding.spec.ts covers setup against a real backend");

const NEW = { role: null, country: null, profile_missing: ["country", "role"] };
const COUNTRIES = { body: [{ code: "JO", name_en: "Jordan", name_ar: "الأردن" }] };

for (const { locale, words } of [
  {
    locale: "en",
    words: {
      country: "Jordan",
      next: "Continue",
      skip: "Skip",
      role: "Researcher",
      finish: "Skip and finish",
      home: NEW_CHAT,
    },
  },
  {
    locale: "ar",
    words: {
      country: "الأردن",
      next: "متابعة",
      skip: "تخطَّ",
      role: "باحث",
      finish: "تخطَّ وأنهِ",
      home: /^محادثة جديدة$/,
    },
  },
] as const) {
  test(`a new account is set up before the workspace opens, in ${locale}`, async ({
    page,
    context,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const api = await useApi(
      context,
      { ...NEW, preferred_language: locale },
      { "GET /v1/catalogue/countries": COUNTRIES, "GET /v1/catalogue/universities": { body: [] } },
    );
    const account = await confirmedAccount();
    await page.goto("/sign-in");
    await page.locator('input[name="email"]').fill(account.email);
    await page.locator('input[type="password"]').fill(account.password);
    await page.locator('button[type="submit"]').click();

    await page.getByRole("radio", { name: words.country }).check({ timeout: 30_000 });
    expect(await wcagViolations(page)).toEqual([]);
    for (let step = 0; step < 3; step += 1) {
      await page.getByRole("button", { name: words.next, exact: true }).click();
    }
    await page.getByRole("button", { name: words.skip, exact: true }).click();
    await page.getByRole("radio", { name: words.role }).check();
    expect(await wcagViolations(page)).toEqual([]);
    await page.getByRole("button", { name: words.next, exact: true }).click();
    await page.getByRole("button", { name: words.finish, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(words.home);
    const saves = api.requests.filter(({ path }) => path === "/v1/me/profile");
    expect(saves.map(({ body }) => body)).toEqual([{ country: "JO", role: "researcher" }]);
  });
}
