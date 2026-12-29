import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { guardFirefoxAriaReflection, wcagViolations } from "../axe";
import {
  type ApiAnswer,
  confirmedAccount,
  idleCapabilities,
  readyAccountButton,
  signIn,
  useApi,
  WEB,
} from "./stack";

/**
 * Plans, usage and billing (21-plans-usage-billing-architecture.md, 22-plans-brief.md), through the real
 * app and router: the comparison, leaving for a payment page and coming back, the confirmation, the
 * refusals, billing settings, and both languages. The payment pages are a stand-in at an `https:`
 * address that sends the browser back the way Stripe does; the API answers from `useApi`.
 */

// A real https host (the local TLS edge), so every engine resolves it; the route answers before it is reached.
const PAY = "https://localhost:8443/__pay";

/** The stand-in payment page: it sends the browser straight back to the app's return address. */
async function usePaymentPages(context: BrowserContext, visited: string[] = []) {
  await context.route(`${PAY}/**`, async (route) => {
    const url = new URL(route.request().url());
    visited.push(url.pathname);
    const outcome = url.searchParams.get("outcome") ?? "completed";
    const back = `${WEB}/billing/return?outcome=${outcome}`;
    await route.fulfill({
      status: 200,
      contentType: "text/html",
      body: `<!doctype html><title>Pay</title><script>location.replace(${JSON.stringify(back)})</script>`,
    });
  });
  return visited;
}

const PLUS_YEARLY_CARD = {
  tier: "plus",
  held_tier: "plus",
  status: "active",
  capabilities: idleCapabilities().tiers.plus,
  account: {
    interval: "year",
    current_period_end: "2027-03-05T12:00:00Z",
    ends_at_period_end: false,
    payer: "card",
    institution_name: null,
    has_billing_account: true,
  },
};

async function openPlanFromMenu(page: Page) {
  await (await readyAccountButton(page)).click();
  await page.getByRole("menuitem", { name: "Plan and usage" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plan and usage");
}

test("an Idle student compares the plans, pays for Plus yearly, and sees it confirmed", async ({
  page,
  context,
}) => {
  let paidAt: number | null = null;
  const answers: Record<string, ApiAnswer> = {
    // The plan changes a moment after paying, as a webhook processed by a worker makes it change.
    "GET /v1/capabilities": () => ({
      body:
        paidAt !== null && Date.now() - paidAt > 2500
          ? idleCapabilities(PLUS_YEARLY_CARD)
          : idleCapabilities(),
    }),
    "POST /v1/billing/checkout": { body: { checkout_url: `${PAY}/checkout?outcome=completed` } },
  };
  const api = await useApi(context, {}, answers);
  const visited = await usePaymentPages(context);
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame() && frame.url().startsWith(PAY)) paidAt = Date.now();
  });
  await signIn(page, await confirmedAccount());

  await openPlanFromMenu(page);
  await expect(page.getByText("You’re on Idle. You have one free answer.")).toBeVisible();
  await page.getByRole("link", { name: "See plans" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plans");

  // Yearly is the backend's default; Plus comes first and is the one primary action (P1).
  await expect(page.getByRole("radio", { name: "Yearly" })).toBeChecked();
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText([
    "Plus",
    "Pro",
    "Max",
  ]);
  const plus = page.getByRole("listitem").filter({ hasText: "Choose Plus" });
  await expect(plus.getByText("$89.00 a year")).toBeVisible();
  // Yearly, the backend's per-month figure; monthly, its per-day one (monthly_equivalent).
  await expect(plus.getByText("About $7.42 a month")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Choose Pro" })).toContainText(
    "4× Plus’s allowance",
  );
  await expect(page.getByRole("listitem").filter({ hasText: "Choose Pro" })).toContainText(
    "2 runs every 5 days",
  );

  // Monthly is in the address, and comes back after a reload.
  await page.getByRole("radio", { name: "Monthly" }).click();
  await expect(page).toHaveURL(/\/plans\?interval=month$/);
  await page.reload();
  await expect(plus.getByText("$9.00 a month")).toBeVisible();
  await expect(plus.getByText("About $0.30 a day")).toBeVisible();
  await page.getByRole("radio", { name: "Yearly" }).click();

  await page.getByRole("button", { name: "Choose Plus" }).click();
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 15_000 });
  expect(visited).toEqual(["/__pay/checkout"]);
  const checkout = api.requests.find((request) => request.path === "/v1/billing/checkout");
  expect(checkout?.body).toEqual({ tier: "plus", interval: "year" });
  expect(checkout?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);

  // Confirming, then confirmed once the backend reports the plan: announced once.
  await expect(page.getByText("Confirming your payment.", { exact: false })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "You’re on Plus now." })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator(".eulen-plan-name")).toHaveText("Plus");
  await expect(page.getByText("Billed yearly. Renews on March 5, 2027.")).toBeVisible();

  // The return replaced its own address: Back does not land on it again.
  await page.goBack();
  await expect(page).not.toHaveURL(/\/billing\/return/);
});

test("leaving the payment page without paying says nothing was charged", async ({
  page,
  context,
}) => {
  await useApi(
    context,
    {},
    {
      "POST /v1/billing/checkout": { body: { checkout_url: `${PAY}/checkout?outcome=cancelled` } },
    },
  );
  await usePaymentPages(context);
  await signIn(page, await confirmedAccount());
  await page.goto("/plans");
  await page.getByRole("button", { name: "Choose Pro" }).click();
  await expect(page).toHaveURL(`${WEB}/plans`, { timeout: 15_000 });
  await expect(page.getByText("Payment cancelled. Nothing was charged.")).toBeVisible();
  await expect(page.getByText("Confirming your payment.", { exact: false })).toHaveCount(0);
});

test("a refusal is said under the plan's button, in the backend's words, and nothing is opened", async ({
  page,
  context,
}) => {
  const visited = await usePaymentPages(context);
  await useApi(
    context,
    {},
    {
      "POST /v1/billing/checkout": {
        status: 409,
        body: {
          error: {
            code: "already_subscribed",
            message:
              "You're already subscribed. Change your plan from billing settings — nothing was charged.",
            details: null,
          },
        },
      },
    },
  );
  await signIn(page, await confirmedAccount());
  await page.goto("/plans");
  await page.getByRole("button", { name: "Choose Max" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Choose Max" }).getByRole("alert"),
  ).toHaveText(
    "You're already subscribed. Change your plan from billing settings — nothing was charged.",
  );
  await expect(page).toHaveURL(`${WEB}/plans`);
  expect(visited).toEqual([]);
});

test("a plan whose payment failed can be paid for or cancelled", async ({ page, context }) => {
  await useApi(
    context,
    {},
    {
      "GET /v1/capabilities": {
        body: { ...idleCapabilities(PLUS_YEARLY_CARD), status: "past_due" },
      },
      "POST /v1/billing/portal": { body: { portal_url: `${PAY}/portal?outcome=portal` } },
    },
  );
  await usePaymentPages(context);
  await signIn(page, await confirmedAccount());
  await page.goto("/plan");
  await expect(page.getByRole("button", { name: "Open billing settings" })).toBeVisible();
  const asked = page.waitForRequest((request) => request.url().includes("/v1/billing/portal"));
  await page.getByRole("button", { name: "Cancel plan" }).click();
  expect(new URL((await asked).url()).search).toBe("?action=cancel");
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 15_000 });
});

test("a paying student changes their plan in billing settings, not by buying again", async ({
  page,
  context,
}) => {
  const api = await useApi(
    context,
    {},
    {
      "GET /v1/capabilities": { body: idleCapabilities(PLUS_YEARLY_CARD) },
      "POST /v1/billing/portal": { body: { portal_url: `${PAY}/portal?outcome=portal` } },
    },
  );
  await usePaymentPages(context);
  await signIn(page, await confirmedAccount());

  await page.goto("/plans");
  await expect(
    page.getByText("You’re on Plus. To change your plan, open billing settings."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Choose / })).toHaveCount(0);
  await expect(page.getByRole("listitem").filter({ hasText: "Your plan" })).toContainText("Plus");

  await page.goto("/plan");
  await page.getByRole("button", { name: "Open billing settings" }).click();
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 15_000 });
  expect(api.requests.filter((request) => request.path === "/v1/billing/portal")).toHaveLength(1);
  await expect(page.getByText("Billed yearly. Renews on March 5, 2027.")).toBeVisible();
});

test("a plan given free is shown as held, with its last day, and only a higher one is sold", async ({
  page,
  context,
}) => {
  await useApi(
    context,
    {},
    {
      "GET /v1/capabilities": {
        body: idleCapabilities({
          tier: "pro",
          held_tier: "pro",
          status: "granted",
          capabilities: idleCapabilities().tiers.pro,
          account: {
            interval: null,
            current_period_end: "2027-01-29T12:00:00Z",
            ends_at_period_end: false,
            payer: "grant",
            institution_name: null,
            has_billing_account: false,
          },
        }),
      },
    },
  );
  await signIn(page, await confirmedAccount());

  await page.goto("/plan");
  await expect(
    page.getByText(
      "You have Pro free of charge until January 29, 2027. Everything you made is kept after that.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Allowance", exact: true })).toBeVisible();
  await expect(page.getByText(/You’re on Idle/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open billing settings" })).toHaveCount(0);

  await page.goto("/plans");
  await expect(
    page.getByText(
      "You’re on Pro, free of charge until January 29, 2027. A plan you buy replaces it right away.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Your plan" })).toContainText("Pro");
  await expect(page.getByRole("button", { name: /^Choose / })).toHaveText(["Choose Max"]);
  await expect(page.getByText(/Idle includes one free answer/)).toHaveCount(0);
});

test("a locked control leads to the plans", async ({ page, context }) => {
  await useApi(context);
  await signIn(page, await confirmedAccount());
  await page.getByRole("button", { name: "Deep research" }).click();
  await page.getByRole("button", { name: "See plans" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plans");
});

for (const locale of ["en", "ar"] as const) {
  for (const appearance of ["light", "dark"] as const) {
    test(`the plans pages pass axe in ${locale}, ${appearance}`, async ({
      page,
      context,
      browserName,
    }) => {
      await guardFirefoxAriaReflection(page, browserName);
      await useApi(context, { preferred_language: locale });
      await page.addInitScript(
        ([language, look]) => {
          window.localStorage.setItem("eulen.locale", language);
          window.localStorage.setItem("eulen.appearance", look);
        },
        [locale, appearance] as const,
      );
      const account = await confirmedAccount();
      await page.goto("/sign-in");
      await page.locator('input[name="email"]').fill(account.email);
      await page.locator('input[type="password"]').fill(account.password);
      await page.locator('button[type="submit"]').click();
      await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });

      for (const path of ["/plans", "/plan"]) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          path === "/plans"
            ? locale === "ar"
              ? "الخطط"
              : "Plans"
            : locale === "ar"
              ? "الخطة والاستخدام"
              : "Plan and usage",
        );
        if (path === "/plans") {
          await expect(
            page.getByRole("main").getByRole("heading", { level: 2 }).first(),
          ).toHaveText("Plus");
          // Prices in the interface's digits: Arabic-Indic in Arabic.
          await expect(page.locator(".eulen-plan-amount").first()).toContainText(
            locale === "ar" ? "٨٩" : "89",
          );
        }
        expect(await wcagViolations(page), `${path} ${locale} ${appearance}`).toEqual([]);
      }
    });
  }
}
