/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import {
  type ApiRequest,
  newStudent,
  onPlan,
  providerScript,
  recordApi,
  type Session,
  storedThread,
  turnEnded,
} from "./backend";
import {
  apiCall,
  loseNextAnswer,
  lostAnswers,
  PAYMENT_PAGE,
  provisionInstitution,
  redeem,
  spendWindow,
  standIn,
  storedPlan,
  storedSeatFallback,
  storedUsage,
  subscribe,
  waitForPlan,
} from "./billing";

/**
 * Plans, usage and billing against a real eulen-backend (21-plans-usage-billing-architecture.md §16.3,
 * scenarios 1–13): the app's own pages, the backend's billing routes, webhook receiver and event worker,
 * and the operator surface, with Stripe stood in at the backend's boundary (`e2e/backend-stack/stripe`).
 * Each scenario checks what the page shows against what the backend stores, read through its API, and
 * what the stand-in was asked for.
 */

const script = await providerScript();

test.skip(
  script === null,
  "needs the scripted provider of e2e/backend-stack (a real provider's answers are not known in advance)",
);

// The payment page is a real `https:` host under the stack's local certificate authority (`stripe-edge`).
test.use({ ignoreHTTPSErrors: true });

test.beforeEach(async () => {
  await standIn.reset();
});

const WEB = "http://127.0.0.1:4180";
const lastWord = (script?.tokens.at(-1) ?? "").trim();
const PAYING = new RegExp(`^${PAYMENT_PAGE}/pay/cs_test_`);

/** Opens the app signed in as `session`, at `path`. */
async function openApp(page: Page, session: Session, path = "/"): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto(path);
}

const composer = (page: Page) => page.getByRole("textbox", { name: "Message" });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const planName = (page: Page) => page.locator(".eulen-plan-name");
const toast = (page: Page, title: string) => page.getByRole("dialog", { name: title });

async function send(page: Page, text: string): Promise<void> {
  await composer(page).fill(text);
  await composer(page).press("Enter");
}

/** The checkouts the page asked the backend for, with the key each carried. */
function checkouts(requests: ApiRequest[]): ApiRequest[] {
  return requests.filter(
    (request) => request.method === "POST" && request.path === "/v1/billing/checkout",
  );
}

/** The backend's refusal, as the page received it. */
async function refusalOf(response: { json(): Promise<unknown> }) {
  return z
    .object({ error: z.object({ code: z.string(), message: z.string() }) })
    .parse(await response.json()).error;
}

/** Chooses a plan on `/plans` and arrives on the stand-in's payment page. */
async function choose(page: Page, plan: string): Promise<void> {
  await page.getByRole("button", { name: `Choose ${plan}` }).click();
  await expect(page).toHaveURL(PAYING, { timeout: 20_000 });
}

test("1. an Idle student's second message is refused; they pay for Plus yearly, are confirmed, and the words wait in the composer", async ({
  page,
}) => {
  const student = await newStudent();
  const requests = recordApi(page);
  await openApp(page, student);
  await send(page, `The free answer (${randomUUID()})`);
  await expect(page.getByText(lastWord, { exact: false })).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/);
  const thread = page.url();
  await turnEnded(student, thread.split("/").at(-1) ?? "");

  // The second message is Idle's limit: the composer says so, with "See plans".
  const words = `And another question (${randomUUID()})`;
  await send(page, words);
  await page.getByRole("button", { name: "See plans" }).click();
  await expect(heading(page)).toHaveText("Plans");
  await expect(page.getByRole("radio", { name: "Yearly" })).toBeChecked();
  await choose(page, "Plus");
  await page.getByRole("button", { name: "Pay" }).click();

  // Back on Plan and usage, confirmed within the fast phase, announced once.
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 20_000 });
  await expect(toast(page, "You’re on Plus now.")).toBeVisible({ timeout: 30_000 });
  await expect(planName(page)).toHaveText("Plus");
  await expect(page.getByText(/^Billed yearly\. Renews on /)).toBeVisible();

  // The backend stores Plus, yearly, paid by card; the stand-in made one session, under the key the
  // page sent, and every event it sent was accepted.
  const stored = await storedPlan(student);
  expect(stored).toMatchObject({ tier: "plus", status: "active", dormant: false });
  expect(stored.account).toMatchObject({
    interval: "year",
    payer: "card",
    has_billing_account: true,
  });
  const state = await standIn.state(student);
  const [checkout] = checkouts(requests);
  expect(checkouts(requests)).toHaveLength(1);
  expect(state.sessions).toEqual([
    expect.objectContaining({
      mode: "subscription",
      status: "complete",
      price: "price_e2e_plus_year",
      idempotencyKey: checkout?.headers["idempotency-key"],
    }),
  ]);
  expect(state.deliveries.map((delivery) => [delivery.type, delivery.status])).toEqual([
    ["checkout.session.completed", 200],
    ["customer.subscription.created", 200],
    ["invoice.paid", 200],
  ]);

  // The thread: the composer is open, with the refused words still in it, and they send.
  await page.goto(thread);
  await expect(composer(page)).toHaveValue(words);
  await expect(page.getByRole("button", { name: "See plans" })).toHaveCount(0);
  await composer(page).press("Enter");
  await expect(page.getByText(words)).toBeVisible();
  await expect
    .poll(async () => (await storedThread(student, thread.split("/").at(-1) ?? "")).messages, {
      timeout: 30_000,
    })
    .toEqual([
      expect.objectContaining({ role: "user" }),
      expect.objectContaining({ role: "assistant" }),
      expect.objectContaining({ role: "user", content: words }),
      expect.objectContaining({ role: "assistant" }),
    ]);
});

test("2. with Stripe's events 20 seconds late, the confirmation reaches “taking longer”, then confirms", async ({
  page,
}) => {
  test.setTimeout(120_000);
  // The page's clock: the patient phase starts a minute after the return (doc 21 §9.2), so the clock is
  // moved past it while the events are still on their way; they arrive 20 real seconds after paying.
  await page.clock.install();
  const student = await newStudent();
  await standIn.behave(student, { webhookDelayMs: 20_000 });
  await openApp(page, student, "/plans");
  await choose(page, "Plus");
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 20_000 });
  await expect(
    page.getByText("Confirming your payment. You can keep using Eulen meanwhile."),
  ).toBeVisible();

  await page.clock.fastForward("01:05");
  await expect(
    page.getByText(
      "Still confirming your payment. Your plan will update here as soon as it’s confirmed.",
    ),
  ).toBeVisible();
  expect((await storedPlan(student)).tier).toBe("idle");

  // The events arrive; the next patient read, 30 seconds of the page's time later, confirms.
  await waitForPlan(student, (plan) => plan.tier === "plus" && plan.status === "active");
  await expect(toast(page, "You’re on Plus now.")).toBeVisible({ timeout: 45_000 });
  await expect(planName(page)).toHaveText("Plus");
});

test("3. Stripe's events never sent: after ten minutes “not confirmed yet”, with the key as the reference; sent, then Check again confirms", async ({
  page,
}) => {
  await page.clock.install();
  const student = await newStudent();
  const requests = recordApi(page);
  await standIn.behave(student, { deliver: false });
  await openApp(page, student, "/plans");
  await choose(page, "Plus");
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 20_000 });
  await expect(page.getByText("Confirming your payment.", { exact: false })).toBeVisible();

  await page.clock.fastForward("10:30");
  await expect(
    page.getByText(
      "Your payment isn’t confirmed yet. If you were charged, your plan will update as soon as it is.",
    ),
  ).toBeVisible();
  const key = checkouts(requests)[0]?.headers["idempotency-key"] ?? "";
  expect(key).toMatch(/^[0-9a-f-]{36}$/);
  await expect(page.getByText(key)).toBeVisible();
  const state = await standIn.state(student);
  expect(state.sessions).toEqual([
    expect.objectContaining({ status: "complete", idempotencyKey: key }),
  ]);
  expect(state.held).toEqual([
    "checkout.session.completed",
    "customer.subscription.created",
    "invoice.paid",
  ]);
  expect((await storedPlan(student)).tier).toBe("idle");

  expect(await standIn.deliverHeld(student)).toHaveLength(3);
  await waitForPlan(student, (plan) => plan.tier === "plus" && plan.status === "active");
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(toast(page, "You’re on Plus now.")).toBeVisible();
  await expect(planName(page)).toHaveText("Plus");
});

test("4. going Back from the payment page says nothing was charged, and nothing was", async ({
  page,
}) => {
  const student = await newStudent();
  const before = await storedPlan(student);
  await openApp(page, student, "/plans");
  await choose(page, "Pro");
  await page.getByRole("button", { name: "Back" }).click();

  await expect(page).toHaveURL(`${WEB}/plans`, { timeout: 20_000 });
  await expect(page.getByText("Payment cancelled. Nothing was charged.")).toBeVisible();
  await expect(page.getByText("Confirming your payment.", { exact: false })).toHaveCount(0);

  const state = await standIn.state(student);
  expect(state.sessions).toEqual([
    expect.objectContaining({ status: "open", cancelled: true, price: "price_e2e_pro_year" }),
  ]);
  expect(state.subscriptions).toEqual([]);
  expect(state.deliveries).toEqual([]);
  const after = await storedPlan(student);
  expect(after.tier).toBe(before.tier);
  expect(after.status).toBe(before.status);
});

test("5. a double press opens one checkout, and a retry after a lost answer reaches the same one", async ({
  page,
}) => {
  const student = await newStudent();
  const requests = recordApi(page);
  await openApp(page, student, "/plans");

  // Pressed twice: the button is busy from the first press, so one request and one session.
  await page.getByRole("button", { name: "Choose Plus" }).dblclick();
  await expect(page).toHaveURL(PAYING, { timeout: 20_000 });
  expect(checkouts(requests)).toHaveLength(1);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(`${WEB}/plans`, { timeout: 20_000 });

  // The answer to the next checkout is lost after the backend made it: the client sends it again with
  // the same key, and the backend's second call to Stripe is answered with the first session.
  await loseNextAnswer("POST", "/v1/billing/checkout");
  await choose(page, "Pro");
  const [first, second, third] = checkouts(requests);
  expect(third).toBeDefined();
  expect(second?.headers["idempotency-key"]).not.toBe(first?.headers["idempotency-key"]);
  expect(third?.headers["idempotency-key"]).toBe(second?.headers["idempotency-key"]);
  expect(await lostAnswers()).toContainEqual({
    method: "POST",
    path: "/v1/billing/checkout",
    status: 200,
  });

  const state = await standIn.state(student);
  expect(state.sessions).toHaveLength(2);
  const retried = state.keys.find((entry) => entry.key === second?.headers["idempotency-key"]);
  expect(retried).toMatchObject({ requests: 2, replays: 1, status: 200 });
  expect(page.url()).toBe(`${PAYMENT_PAGE}/pay/${retried?.objectId}`);
});

test("6. a paying student out of messages adds credits from the thread, and the block lifts when they arrive", async ({
  page,
}) => {
  const student = await newStudent();
  onPlan(student, "plus");
  // With auto-resume on (the backend's default) a message past the window waits for it; off, it is
  // refused, which is what offers extra credits.
  const resumeOff = await apiCall(student, "PATCH", "/v1/me/preferences", {
    body: { auto_resume: false },
  });
  expect(resumeOff.status, await resumeOff.clone().text()).toBe(200);
  await openApp(page, student);
  await send(page, `A question within the window (${randomUUID()})`);
  const answers = page.getByText(lastWord, { exact: false });
  await expect(answers).toHaveCount(1, { timeout: 30_000 });
  spendWindow(student);
  const words = `A question past the window (${randomUUID()})`;
  await send(page, words);
  const addCredits = page.getByRole("button", { name: "Add credits" });
  await expect(addCredits).toBeVisible();
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/);
  const thread = page.url();
  const before = await storedUsage(student);

  await addCredits.click();
  await expect(page).toHaveURL(PAYING, { timeout: 20_000 });
  await page.getByRole("button", { name: "Pay" }).click();

  // Back in the thread after a full page load: the block is restored, says credits are on their way,
  // and lifts when the backend reports more extra credits than before.
  await expect(page).toHaveURL(thread, { timeout: 20_000 });
  await expect(toast(page, "Your extra credits are added.")).toBeVisible({ timeout: 30_000 });
  await expect(addCredits).toHaveCount(0);
  await expect(composer(page)).toHaveValue(words);
  const after = await storedUsage(student);
  expect(Number(after.overage_credits)).toBeGreaterThan(Number(before.overage_credits));

  const state = await standIn.state(student);
  expect(state.sessions).toEqual([
    expect.objectContaining({ mode: "payment", status: "complete", price: "price_e2e_overage" }),
  ]);
  expect(state.deliveries).toEqual([
    expect.objectContaining({ type: "checkout.session.completed", status: 200 }),
  ]);

  // The words send, paid from the extra credits.
  await composer(page).press("Enter");
  await expect(answers).toHaveCount(2, { timeout: 30_000 });
});

test("6a. a student out of messages is told before writing, and keeps the words that can't be sent", async ({
  page,
}) => {
  const student = await newStudent();
  onPlan(student, "plus");
  const resumeOff = await apiCall(student, "PATCH", "/v1/me/preferences", {
    body: { auto_resume: false },
  });
  expect(resumeOff.status, await resumeOff.clone().text()).toBe(200);
  spendWindow(student);
  await openApp(page, student);
  await expect(page.locator(".eulen-composer-reason-text")).toHaveText(
    /^You’re out of messages for now\. You can go on at .+/,
  );
  await expect(page.getByRole("button", { name: "Add credits" })).toBeVisible();

  const words = `A question past the window (${randomUUID()})`;
  await send(page, words);
  await expect(composer(page)).toHaveValue(words);
  await expect(page).toHaveURL(`${WEB}/`);
});

test("6b. with auto-resume on, the backend's default, a message past the window waits and says when it sends", async ({
  page,
}) => {
  const student = await newStudent();
  onPlan(student, "plus");
  spendWindow(student);
  await openApp(page, student);
  const words = `A question that waits for the window (${randomUUID()})`;
  await send(page, words);

  const waiting = page.getByRole("article", { name: "Your message" }).filter({ hasText: words });
  await expect(waiting.getByText(/^Waiting for your allowance · Sends after .+/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Add credits" })).toHaveCount(0);
  // It can still be taken back while it waits.
  await expect(waiting.getByRole("button", { name: "Withdraw" })).toBeVisible();
});

test("7. a change made in billing settings is found after the return, announced, and reaches another tab", async ({
  page,
  context,
}) => {
  const student = await newStudent();
  await subscribe(student, "pro", "month");
  await standIn.behave(student, {
    portalChange: { price: "price_e2e_plus_month", delayMs: 5_000 },
  });
  const other = await context.newPage();
  await openApp(other, student, "/plan");
  await expect(planName(other)).toHaveText("Pro");
  await openApp(page, student, "/plan");
  await expect(planName(page)).toHaveText("Pro");

  await page.getByRole("button", { name: "Open billing settings" }).click();
  await expect(page).toHaveURL(new RegExp(`^${PAYMENT_PAGE}/portal/bps_`), { timeout: 20_000 });
  await page.getByRole("button", { name: "Return" }).click();
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 20_000 });
  // Followed silently: nothing is said until the plan changes.
  await expect(page.getByText("Confirming your payment.", { exact: false })).toHaveCount(0);

  await expect(toast(page, "Your plan is now Plus.")).toBeVisible({ timeout: 30_000 });
  await expect(planName(page)).toHaveText("Plus");
  await expect(planName(other)).toHaveText("Plus");
  expect(await storedPlan(student)).toMatchObject({ tier: "plus", status: "active" });
  expect((await standIn.state(student)).deliveries.at(-1)).toMatchObject({
    type: "customer.subscription.updated",
    status: 200,
  });
});

/** Plans, open for an Idle student who then buys Plus elsewhere; Choose Max is refused. */
async function chooseAfterBuyingElsewhere(page: Page) {
  const student = await newStudent();
  await openApp(page, student, "/plans");
  await expect(page.getByRole("button", { name: "Choose Max" })).toBeVisible();
  await subscribe(student, "plus", "year");
  const refused = page.waitForResponse(
    (response) => response.url().endsWith("/v1/billing/checkout") && response.status() === 409,
  );
  await page.getByRole("button", { name: "Choose Max" }).click();
  return { student, refusal: await refusalOf(await refused) };
}

test("8a. a plan bought elsewhere meanwhile: choosing another is refused, nothing is opened, and the page reads the plan again", async ({
  page,
}) => {
  const { student, refusal } = await chooseAfterBuyingElsewhere(page);
  expect(refusal.code).toBe("already_subscribed");
  // The student is paying now, and is sent to billing settings.
  await expect(
    page.getByText("You’re on Plus. To change your plan, open billing settings."),
  ).toBeVisible();
  await expect(page).toHaveURL(`${WEB}/plans`);
  expect((await standIn.state(student)).sessions).toHaveLength(1);
  expect(await storedPlan(student)).toMatchObject({ tier: "plus", status: "active" });
});

test("8e. that refusal's words stay on the page once it has read the plan again", async ({
  page,
}) => {
  const { refusal } = await chooseAfterBuyingElsewhere(page);
  await expect(
    page.getByText("You’re on Plus. To change your plan, open billing settings."),
  ).toBeVisible();
  await expect(page.getByText(refusal.message)).toBeVisible({ timeout: 3_000 });
});

test("8b. billing settings are not offered without a billing account, which the backend refuses", async ({
  page,
}) => {
  const student = await newStudent();
  await openApp(page, student, "/plan");
  await expect(page.getByText("You’re on Idle. You have one free answer.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open billing settings" })).toHaveCount(0);
  const response = await apiCall(student, "POST", "/v1/billing/portal");
  expect(response.status).toBe(409);
  expect((await refusalOf(response)).code).toBe("no_billing_account");
});

test("8c. Stripe failing: the checkout is refused as unavailable, in the backend's words, and nothing is opened", async ({
  page,
}) => {
  const student = await newStudent();
  await standIn.fail("POST /v1/checkout/sessions", 500);
  await openApp(page, student, "/plans");
  const refused = page.waitForResponse(
    (response) => response.url().endsWith("/v1/billing/checkout") && response.status() === 503,
  );
  await page.getByRole("button", { name: "Choose Plus" }).click();
  const refusal = await refusalOf(await refused);
  expect(refusal.code).toBe("billing_unavailable");
  await expect(page.getByRole("alert")).toHaveText(refusal.message);
  await expect(page).toHaveURL(`${WEB}/plans`);
  const state = await standIn.state(student);
  expect(state.sessions).toEqual([]);
  expect(state.keys.length).toBeGreaterThan(0);
  expect(state.keys.every((entry) => entry.status === 500)).toBe(true);
});

test("8d. no plans for sale: Stripe's prices archived, the plans say they can't be bought", async ({
  page,
}) => {
  // Each API process asks Stripe for its plans at most once a minute (eulen-backend
  // `subscriptions.PLANS_REUSE`), so each change takes up to that long to show, twice.
  test.setTimeout(240_000);
  const reused = { timeout: 90_000 };
  const student = await newStudent();
  await standIn.prices("archived");
  try {
    await expect.poll(async () => (await storedPlan(student)).plans, reused).toEqual([]);
    await openApp(page, student, "/plans");
    await expect(page.getByText("Plans can’t be bought right now. Try again later.")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Choose / })).toHaveCount(0);
  } finally {
    // Every price on sale again before the next test, past the backend's price cache and its minute of reuse.
    await standIn.prices("sold");
    await expect.poll(async () => (await storedPlan(student)).plans.length, reused).toBe(6);
  }
});

test("9a. a paused plan is resumed: paid again at its own interval, and confirmed", async ({
  page,
}) => {
  const student = await newStudent();
  await subscribe(student, "plus", "month");
  // Stripe ended the subscription (a payment that finally failed, or a cancellation that took effect).
  await standIn.announce(student, { type: "customer.subscription.deleted" });
  await waitForPlan(student, (plan) => plan.dormant && plan.held_tier === "plus");

  await openApp(page, student, "/plan");
  await expect(
    page.getByText(
      "Your Plus plan is paused. Everything you made is kept, and picks up where it left off when you resume.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume Plus" }).click();
  await expect(page).toHaveURL(PAYING, { timeout: 20_000 });
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 20_000 });
  await expect(toast(page, "You’re on Plus now.")).toBeVisible({ timeout: 30_000 });

  expect(await storedPlan(student)).toMatchObject({
    tier: "plus",
    status: "active",
    dormant: false,
  });
  expect((await standIn.state(student)).sessions.at(-1)).toMatchObject({
    price: "price_e2e_plus_month",
    status: "complete",
  });
});

test("9b. a renewal that failed leaves the plan in force, past due, with billing settings to fix the card", async ({
  page,
}) => {
  const student = await newStudent();
  await subscribe(student, "plus", "month");
  await standIn.announce(student, { type: "invoice.payment_failed" });
  await waitForPlan(student, (plan) => plan.status === "past_due");
  expect(await storedPlan(student)).toMatchObject({ tier: "plus", dormant: false });

  await openApp(page, student, "/plan");
  await expect(planName(page)).toHaveText("Plus");
  await expect(
    page.getByText(
      "Your last payment didn’t go through. You keep Plus while it’s tried again. Update your card in billing settings.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Open billing settings" })).toHaveCount(1);
});

/**
 * Opens the activation key's field on Plan and usage, and waits for its panel to finish opening. The
 * panel grows to its height with its overflow hidden (`disclosure.css`), so until then Activate is
 * clipped while its own box is already still: Playwright finds it visible and stable, and a click that
 * lands before the panel reaches it presses nothing (seen on WebKit, 2026-12-08).
 */
async function keyField(page: Page) {
  await page.getByRole("button", { name: "Have an activation key?" }).click();
  const field = page.getByRole("textbox", { name: "Activation key" });
  await expect
    .poll(() =>
      field.evaluate((element) => {
        const panel = element.closest(".eulen-disclosure-panel");
        return (
          panel !== null &&
          !panel.hasAttribute("data-starting-style") &&
          panel.getAnimations().length === 0 &&
          panel.clientHeight >= panel.scrollHeight
        );
      }),
    )
    .toBe(true);
  return field;
}

test("10a. an activation key puts the student on their institution's plan", async ({ page }) => {
  const institution = await provisionInstitution("plus", 2);
  const student = await newStudent();
  await openApp(page, student, "/plan");
  await (await keyField(page)).fill(` ${institution.keys[0] ?? ""} `);
  await page.getByRole("button", { name: "Activate" }).click();
  await expect(
    page.getByRole("dialog", {
      name: new RegExp(`^You’re on Plus through .${institution.name}., paid through `),
    }),
  ).toBeVisible();
  expect(await storedPlan(student)).toMatchObject({
    tier: "plus",
    status: "institutional",
    account: expect.objectContaining({ payer: "institution", institution_name: institution.name }),
  });
});

test("10b. an activation key refused: not a key, and a seat already held, each in the backend's words", async ({
  page,
}) => {
  const institution = await provisionInstitution("plus", 2);
  const student = await newStudent();
  await openApp(page, student, "/plan");
  const field = await keyField(page);

  let refused = page.waitForResponse((response) =>
    response.url().endsWith("/v1/billing/redeem-key"),
  );
  await field.fill("NOT-A-REAL-KEY-0000");
  await page.getByRole("button", { name: "Activate" }).click();
  let refusal = await refusalOf(await refused);
  expect(refusal.code).toBe("activation_key_invalid");
  await expect(page.getByText(refusal.message)).toBeVisible();
  await expect(field).toHaveValue("NOT-A-REAL-KEY-0000");

  // On a seat already (redeemed elsewhere; the page is loaded again and knows it), a second key is
  // refused, and is not spent.
  await redeem(student, institution.keys[0] ?? "");
  await page.reload();
  await expect(planName(page)).toHaveText("Plus");
  const again = await keyField(page);
  refused = page.waitForResponse((response) => response.url().endsWith("/v1/billing/redeem-key"));
  await again.fill(institution.keys[1] ?? "");
  await page.getByRole("button", { name: "Activate" }).click();
  refusal = await refusalOf(await refused);
  expect(refusal.code).toBe("seat_already_held");
  await expect(page.getByText(refusal.message)).toBeVisible();
  await expect(again).toHaveValue(institution.keys[1] ?? "");
  await redeem(await newStudent(), institution.keys[1] ?? "");
});

test("10e. a key refused because a seat was taken in another tab is said as refused, not as this key working", async ({
  page,
}) => {
  const institution = await provisionInstitution("plus", 2);
  const student = await newStudent();
  await openApp(page, student, "/plan");
  const field = await keyField(page);
  // Redeemed in another tab, after this page read the plan.
  await redeem(student, institution.keys[0] ?? "");
  const refused = page.waitForResponse((response) =>
    response.url().endsWith("/v1/billing/redeem-key"),
  );
  await field.fill(institution.keys[1] ?? "");
  await page.getByRole("button", { name: "Activate" }).click();
  const refusal = await refusalOf(await refused);
  expect(refusal.code).toBe("seat_already_held");
  await expect(page.getByText(refusal.message)).toBeVisible({ timeout: 5_000 });
  await expect(field).toHaveValue(institution.keys[1] ?? "", { timeout: 1_000 });
});

test("10c. too many tries: the page says when to try again, from the backend's Retry-After", async ({
  page,
}) => {
  const student = await newStudent();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await apiCall(student, "POST", "/v1/billing/redeem-key", {
      body: { key: `NOT-A-KEY-${attempt}` },
    });
    expect(response.status).toBe(400);
  }
  await openApp(page, student, "/plan");
  const limited = page.waitForResponse((response) =>
    response.url().endsWith("/v1/billing/redeem-key"),
  );
  await (await keyField(page)).fill("NOT-A-KEY-11");
  await page.getByRole("button", { name: "Activate" }).click();
  const response = await limited;
  expect(response.status()).toBe(429);
  const minutes = Math.ceil(Number(response.headers()["retry-after"]) / 60);
  expect(minutes).toBeGreaterThan(0);
  await expect(
    page.getByText(
      `Too many tries. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
    ),
  ).toBeVisible();
});

test("10d. the answer to a redemption lost on the way back: the page reads the plan and says it worked", async ({
  page,
}) => {
  const institution = await provisionInstitution("pro", 1);
  const student = await newStudent();
  await openApp(page, student, "/plan");
  await loseNextAnswer("POST", "/v1/billing/redeem-key");
  await (await keyField(page)).fill(institution.keys[0] ?? "");
  await page.getByRole("button", { name: "Activate" }).click();
  await expect(
    page.getByRole("dialog", {
      name: new RegExp(`^You’re on Pro through .${institution.name}., paid through `),
    }),
  ).toBeVisible();
  expect(await lostAnswers()).toContainEqual({
    method: "POST",
    path: "/v1/billing/redeem-key",
    status: 200,
  });
  expect(await storedPlan(student)).toMatchObject({ tier: "pro", status: "institutional" });
});

test("11. the fallback card: agreed to, a card saved at the setup page and confirmed, then turned off", async ({
  page,
}) => {
  const institution = await provisionInstitution("plus", 1);
  const student = await newStudent();
  await redeem(student, institution.keys[0] ?? "");
  const offer = z
    .object({ wording: z.string() })
    .parse(await (await apiCall(student, "GET", "/v1/billing/seat-fallback")).json());

  await openApp(page, student, "/plan");
  await expect(
    page.getByRole("heading", { name: "Keep your plan with your own card" }),
  ).toBeVisible();
  // The server's words, whole.
  await expect(page.getByText(offer.wording, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Agree and save a card" }).click();
  await expect(page).toHaveURL(PAYING, { timeout: 20_000 });
  await page.getByRole("button", { name: "Save card" }).click();

  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 20_000 });
  await expect(toast(page, "Your card is saved.")).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByText("Your card will keep Plus if your institution’s plan isn’t renewed."),
  ).toBeVisible();
  expect(await storedSeatFallback(student)).toMatchObject({
    available: true,
    consented: true,
    card_on_file: true,
  });
  const state = await standIn.state(student);
  expect(state.sessions).toEqual([expect.objectContaining({ mode: "setup", status: "complete" })]);
  expect(state.customers).toEqual([
    expect.objectContaining({ defaultPaymentMethod: expect.stringMatching(/^pm_/) }),
  ]);

  await page.getByRole("button", { name: "Turn off" }).click();
  await expect(
    toast(page, "Turned off. Nothing more is charged after any month already paid."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Agree and save a card" })).toBeVisible();
  expect(await storedSeatFallback(student)).toMatchObject({ consented: false });
});

test("12. a first payment that never completes leaves the plan as it was, and nothing says paused", async ({
  page,
}) => {
  const student = await newStudent();
  await standIn.behave(student, { firstPayment: "incomplete_then_expired" });
  const before = await storedPlan(student);
  await openApp(page, student, "/plans");
  await choose(page, "Plus");
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page.getByText("Your bank didn’t confirm this payment.")).toBeVisible();
  await expect
    .poll(async () => (await standIn.state(student)).deliveries)
    .toEqual([expect.objectContaining({ type: "customer.subscription.created", status: 200 })]);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(`${WEB}/plans`, { timeout: 20_000 });
  await expect(page.getByText("Payment cancelled. Nothing was charged.")).toBeVisible();

  // Stripe gives up on the payment: the subscription expires, about 23 hours later at Stripe. Two
  // seconds stand for those hours: the creation is processed by then (milliseconds after it was
  // stored). Sent sooner, both events of an account that has never had a plan row are processed at
  // once, and the expiry is recorded as a paused plan: a backend race, reported to the lead (the
  // event worker's `resolve(for_update=True)` locks no row for such an account).
  await page.waitForTimeout(2_000);
  await standIn.announce(student, {
    type: "customer.subscription.updated",
    status: "incomplete_expired",
  });
  await expect
    .poll(async () => (await standIn.state(student)).deliveries.at(-1))
    .toMatchObject({ type: "customer.subscription.updated", status: 200 });
  // Processed by the worker within moments; the plan is the one the student had, for good.
  for (let read = 0; read < 5; read += 1) {
    const now = await storedPlan(student);
    expect(now).toMatchObject({ tier: before.tier, status: before.status, dormant: false });
    await page.waitForTimeout(1_000);
  }
  await page.goto("/plan");
  await expect(page.getByText("You’re on Idle. You have one free answer.")).toBeVisible();
  await expect(page.getByText(/paused/i)).toHaveCount(0);
  await page.goto("/plans");
  await expect(page.getByRole("button", { name: /^Resume / })).toHaveCount(0);
});

test("13. a student on a seat buys a plan of their own whose first payment needs authenticating: it applies and confirms", async ({
  page,
}) => {
  const institution = await provisionInstitution("plus", 1);
  const student = await newStudent();
  await redeem(student, institution.keys[0] ?? "");
  await standIn.behave(student, { firstPayment: "incomplete_then_active", webhookDelayMs: 3_000 });

  await openApp(page, student, "/plans");
  await choose(page, "Pro");
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page).toHaveURL(`${WEB}/plan`, { timeout: 20_000 });
  await expect(toast(page, "You’re on Pro now.")).toBeVisible({ timeout: 30_000 });
  await expect(planName(page)).toHaveText("Pro");

  expect(await storedPlan(student)).toMatchObject({
    tier: "pro",
    status: "active",
    account: expect.objectContaining({ payer: "card" }),
  });
  expect(
    (await standIn.state(student)).deliveries.map((delivery) => [delivery.type, delivery.status]),
  ).toEqual([
    ["customer.subscription.created", 200],
    ["invoice.paid", 200],
    ["customer.subscription.updated", 200],
    ["checkout.session.completed", 200],
  ]);
});
