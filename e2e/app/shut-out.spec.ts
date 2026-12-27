import { expect, test } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import { confirmedAccount, REAL_API, useApi } from "./stack";

/**
 * An account Eulen has suspended or closed (docs/design/23-settings-account.md §6), in the production
 * image: the workspace stays shut, and what the backend still allows is there.
 */

test.skip(REAL_API, "Suspending an account is an operator's act, which this stack cannot make");

for (const { locale, code, title, plan, remove, confirm } of [
  {
    locale: "en",
    code: "account_suspended",
    title: "This account is suspended",
    plan: "Go to billing",
    remove: "Delete account",
    confirm: "Delete this account?",
  },
  {
    locale: "ar",
    code: "account_closed",
    title: "هذا الحساب مغلق",
    plan: "الانتقال إلى الفوترة",
    remove: "حذف الحساب",
    confirm: "حذف هذا الحساب؟",
  },
] as const) {
  test.describe(locale, () => {
    test.use({ locale });

    test("an account that is shut out keeps its plan and its deletion", async ({
      page,
      context,
      browserName,
    }) => {
      await guardFirefoxAriaReflection(page, browserName);
      await useApi(
        context,
        { preferred_language: locale },
        {
          "GET /v1/me": { status: 403, body: { error: { code, message: null } } },
          "POST /v1/billing/portal": {
            status: 409,
            body: { error: { code: "no_billing_account", message: null } },
          },
        },
      );
      const account = await confirmedAccount();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/sign-in");
      await page.locator('input[name="email"]').fill(account.email);
      await page.locator('input[type="password"]').fill(account.password);
      await page.locator('button[type="submit"]').click();

      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator('a[href^="mailto:support@eulen.ai"]')).toBeVisible();
      expect(await wcagViolations(page)).toEqual([]);
      await page.getByRole("button", { name: plan }).click();
      await expect(page.getByRole("alert")).toBeVisible();
      await page.getByRole("button", { name: remove }).click();
      await expect(page.getByRole("alertdialog", { name: confirm })).toBeVisible();
      expect(await wcagViolations(page)).toEqual([]);
    });
  });
}
