import { expect, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { confirmedAccount, NEW_CHAT, REAL_API, useApi } from "./stack";

/**
 * The consent step (docs/design/55-consent.md) in the production image: it comes before the workspace and
 * records what was shown. Against a real eulen-backend it is `e2e/backend/onboarding.spec.ts`.
 */

test.skip(REAL_API, "e2e/backend/onboarding.spec.ts covers consent against a real backend");

const ASKED = {
  required: true,
  reason: "not_given",
  version: "2026-12-25",
  accepted_version: null,
  accepted_at: null,
};
const GIVEN = {
  required: false,
  reason: null,
  version: "2026-12-25",
  accepted_version: "2026-12-25",
  accepted_at: "2026-12-26T09:00:00+00:00",
};

for (const { locale, agree, home, terms } of [
  {
    locale: "en",
    agree: "Agree and continue",
    home: NEW_CHAT,
    terms: "https://eulen.ai/terms",
  },
  {
    locale: "ar",
    agree: "أوافق وأتابع",
    home: /^محادثة جديدة$/,
    terms: "https://eulen.ai/ar/terms",
  },
] as const) {
  test(`the texts are accepted before the workspace opens, in ${locale}`, async ({
    page,
    context,
    browserName,
  }) => {
    await guardFirefoxAriaReflection(page, browserName);
    const api = await useApi(
      context,
      { consent: ASKED, preferred_language: locale },
      { "POST /v1/me/consent": { body: GIVEN } },
    );
    const account = await confirmedAccount();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/sign-in");
    await page.locator('input[name="email"]').fill(account.email);
    await page.locator('input[type="password"]').fill(account.password);
    await page.locator('button[type="submit"]').click();

    const boxes = page.getByRole("checkbox");
    await expect(boxes).toHaveCount(3, { timeout: 30_000 });
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator(`a[href="${terms}"]`)).toBeVisible();
    expect(await wcagViolations(page)).toEqual([]);
    for (const box of await boxes.all()) await box.click();
    await page.getByRole("button", { name: agree }).click();
    await expect(page.getByRole("heading", { level: 1, name: home })).toBeVisible();
    expect(
      api.requests.filter((request) => request.path === "/v1/me/consent").map(({ body }) => body),
    ).toEqual([
      {
        version: "2026-12-25",
        language: locale,
        terms: true,
        privacy_policy: true,
        processing_abroad: true,
        adult: true,
      },
    ]);
  });
}
