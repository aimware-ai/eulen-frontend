/**
 * Stripe, stood in at eulen-backend's external boundary: the one test double of the plans and billing
 * tests (21-plans-usage-billing-architecture.md §16.3), as the scripted model provider is for the
 * conversation's (`../provider/server.mjs`). Everything else the tests reach is real.
 *
 * **The API** (`API_PORT`, the address eulen-backend is given as `STRIPE_API_BASE`) serves exactly the
 * calls `eulen/billing/stripe_gateway.py` makes through the `stripe` SDK, form-encoded as the SDK sends
 * them, answered in Stripe's shapes (`objects.mjs`, held to Stripe's OpenAPI description by
 * `check-shapes.mjs`):
 *
 * - `GET /v1/prices/:id` (`_terms`): the six plan prices and the extra credits' price.
 * - `POST /v1/checkout/sessions` (`checkout_session`, `setup_session`): `subscription`, `payment` and
 *   `setup` mode, each at its own address on the payment page below.
 * - `POST /v1/billing_portal/sessions` (`portal_session`), at its own address on the payment page.
 * - `POST /v1/customers`, `GET /v1/customers/:id`, `POST /v1/customers/:id` (`create_customer`,
 *   `default_payment_method`, `adopt_setup`).
 * - `GET /v1/setup_intents/:id` (`adopt_setup`), `GET /v1/payment_intents/:id` with
 *   `expand[]=latest_charge.balance_transaction` (`settled_charge`), `GET /v1/charges/:id`
 *   (`charge_amount_minor`).
 * - `POST /v1/subscriptions`, `GET /v1/subscriptions`, `POST /v1/subscriptions/:id`
 *   (`start_fallback_subscription`, `find_fallback_subscription`, `end_at_period_end`).
 *
 * Anything else is refused loudly: an unknown route or parameter answers as Stripe does (`400`/`404`
 * with its error envelope) and is logged, so a call the backend starts making shows as a failure to add
 * here, never as a guess. Requests need `Authorization: Bearer <STRIPE_SECRET_KEY>` and, when they name
 * one, the pinned `Stripe-Version`. **Idempotency** is Stripe's: a `POST` with a key Stripe has answered
 * replays that answer (`Idempotent-Replayed: true`), errors included; the same key with other
 * parameters is an `idempotency_error`; a key whose first request is still running is a `409`. Every key
 * is recorded for the tests.
 *
 * **The payment page** (`PAGE_PORT`, served to the browser at `PAGE_ORIGIN` through the stack's TLS edge,
 * because the app opens only `https:` payment addresses) has, for a checkout, "Pay" (or "Save card") and
 * "Back"; for the portal, "Return". "Pay" does what Stripe does when a student pays: it makes the
 * customer, card, subscription, invoice or payment, signs the events Stripe sends for them with the
 * stack's webhook secret and Stripe's scheme (`Stripe-Signature: t=…,v1=HMAC-SHA256(secret, "t.body")`),
 * posts them to `WEBHOOK_URL` in order (retrying a failed delivery as Stripe does, briefly), and sends the
 * browser to `success_url`. "Back" goes to `cancel_url`, and "Return" to the portal's `return_url`.
 *
 * **The tests' control** (`/_double/…` on the API port; never part of Stripe's API), per account (the
 * `eulen_user_id` the backend writes into every object's metadata):
 *
 * - `POST /_double/accounts/:user` `{ webhookDelayMs, deliver, firstPayment, portalChange }`: how this
 *   account's payments go. `webhookDelayMs` waits before the events are sent; `deliver: false` holds them
 *   until `POST /_double/deliver`; `firstPayment` is `paid` (default), `incomplete_then_active` (the
 *   subscription is created `incomplete`, then the bank's authentication completes and it becomes
 *   `active`), or `incomplete_then_expired` (it is created `incomplete`, the page says the bank did not
 *   confirm it, and the expiry is sent on demand); `portalChange` `{ price, delayMs }` is a plan change
 *   made on the portal, sent `delayMs` after the student returns from it.
 * - `POST /_double/deliver` `{ user }`: sends the events held for the account, now.
 * - `POST /_double/events` `{ user, type, status?, price?, delayMs? }`: sends one event about the account's
 *   latest subscription, as Stripe would on that change: `customer.subscription.updated` (a status or a
 *   price), `customer.subscription.deleted`, `invoice.payment_failed` (a renewal that failed).
 * - `POST /_double/sessions/:id/pay`: what "Pay" does, without a browser (a test's setup).
 * - `POST /_double/fail` `{ route, status }`: answers `route` (`"POST /v1/checkout/sessions"`) with
 *   Stripe's `api_error` at `status` until cleared with `status: null`. `POST /_double/prices`
 *   `{ mode }`: `sold`, `archived` (Stripe returns every price inactive) or `unreachable` (a 500).
 *   `POST /_double/reset` clears both.
 * - `GET /_double/state?user=…`: the account's sessions (mode, status, its idempotency key, whether the
 *   student went Back), subscriptions, customers, webhook deliveries and held events, and every
 *   idempotency key its requests carried with how often each was sent and replayed.
 *
 * Nothing persists. Usage: node server.mjs (`API_PORT`, `PAGE_PORT`, `PAGE_ORIGIN`, `STRIPE_SECRET_KEY`,
 * `STRIPE_WEBHOOK_SECRET`, `WEBHOOK_URL` from the environment).
 */
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import * as stripe from "./objects.mjs";

const API_PORT = Number(process.env["API_PORT"] ?? "12111");
const PAGE_PORT = Number(process.env["PAGE_PORT"] ?? "12112");
const PAGE_ORIGIN = process.env["PAGE_ORIGIN"] ?? "https://localhost:12443";
const SECRET_KEY = process.env["STRIPE_SECRET_KEY"];
const WEBHOOK_SECRET = process.env["STRIPE_WEBHOOK_SECRET"];
const WEBHOOK_URL = process.env["WEBHOOK_URL"] ?? "http://backend-api:8000/webhooks/stripe";

for (const [name, value] of [
  ["STRIPE_SECRET_KEY", SECRET_KEY],
  ["STRIPE_WEBHOOK_SECRET", WEBHOOK_SECRET],
]) {
  if (value === undefined || value === "") {
    process.stderr.write(`${name} is required (e2e/backend-stack/up.mjs generates one).\n`);
    process.exit(1);
  }
}

function log(message, fields = {}) {
  process.stdout.write(`${JSON.stringify({ at: new Date().toISOString(), message, ...fields })}\n`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = (value) => structuredClone(value);

// ------------------------------------------------------------------------------------------- prices

/**
 * The prices eulen-backend is configured with (`../compose.yaml`), at the plan prices it is sized for
 * (eulen-backend `config/base.py` `plan_price_*_usd`), which it sells only while Stripe charges them; and
 * a pack of extra credits, a one-off $5.
 */
const CATALOGUE = [
  ["price_e2e_plus_month", "prod_E2ePlus", 900, "month"],
  ["price_e2e_plus_year", "prod_E2ePlus", 8900, "year"],
  ["price_e2e_pro_month", "prod_E2ePro", 1900, "month"],
  ["price_e2e_pro_year", "prod_E2ePro", 17900, "year"],
  ["price_e2e_max_month", "prod_E2eMax", 3900, "month"],
  ["price_e2e_max_year", "prod_E2eMax", 35900, "year"],
  ["price_e2e_overage", "prod_E2eCredits", 500, null],
];
const STARTED = stripe.now();
/** `sold`, `archived` or `unreachable` (`POST /_double/prices`). */
let priceMode = "sold";

function priceOf(id) {
  const entry = CATALOGUE.find(([priceId]) => priceId === id);
  if (entry === undefined) return null;
  const [, product, unitAmount, interval] = entry;
  return stripe.price({
    id,
    product,
    unitAmount,
    interval,
    active: priceMode !== "archived",
    created: STARTED,
  });
}

// -------------------------------------------------------------------------------------------- state

const customers = new Map();
/** Whose each customer is: from its metadata, or the account whose checkout made it. */
const customerUsers = new Map();
const paymentMethods = new Map();
const setupIntents = new Map();
const paymentIntents = new Map();
const charges = new Map();
const transactions = new Map();
const invoices = new Map();
/** Checkout sessions: `{ object, user, key, cancelled }`. */
const sessions = new Map();
const portals = new Map();
/** Subscriptions, as the inputs `stripe.subscription` builds them from, with their account. */
const subscriptions = new Map();
/** Idempotency keys: `{ key, method, path, params, status, body, running, requests, replays, user }`. */
const keys = new Map();
const behaviours = new Map();
const held = new Map();
const deliveries = [];
/** `"METHOD /path"` → status, for `POST /_double/fail`. */
const failures = new Map();

const DEFAULT_BEHAVIOUR = {
  webhookDelayMs: 0,
  deliver: true,
  firstPayment: "paid",
  portalChange: null,
};

function behaviourOf(user) {
  return { ...DEFAULT_BEHAVIOUR, ...behaviours.get(user) };
}

function userOf(metadata) {
  const user = metadata?.["eulen_user_id"];
  return typeof user === "string" ? user : null;
}

function subscriptionObject(record) {
  return stripe.subscription({
    ...record,
    fromPrice: priceOf(record.priceId),
  });
}

function customerObject(id) {
  return customers.get(id) ?? null;
}

// ------------------------------------------------------------------------------- the request's form

/** Decodes Stripe's form encoding (`a[b][0][c]=v`) into nested objects and arrays. */
function decodeForm(text) {
  const out = {};
  for (const [rawKey, value] of new URLSearchParams(text)) {
    const parts = rawKey.split(/\[|\]\[|\]/).filter((part, index) => index === 0 || part !== "");
    let node = out;
    parts.forEach((part, index) => {
      const last = index === parts.length - 1;
      const nextIsIndex = !last && /^\d+$/.test(parts[index + 1]);
      if (last) {
        node[part] = value;
        return;
      }
      node[part] ??= nextIsIndex ? [] : {};
      node = node[part];
    });
  }
  return out;
}

class StripeError extends Error {
  constructor(status, body) {
    super(body.error.message);
    this.status = status;
    this.body = body;
  }
}

const invalid = (message, param = null, code = null) =>
  new StripeError(400, stripe.error({ type: "invalid_request_error", message, param, code }));

const missing = (kind, id, param = "id") =>
  new StripeError(
    404,
    stripe.error({
      type: "invalid_request_error",
      message: `No such ${kind}: '${id}'`,
      param,
      code: "resource_missing",
    }),
  );

/** Refuses any parameter the gateway does not send, as Stripe refuses one it does not know. */
function only(params, allowed, required = []) {
  for (const name of Object.keys(params)) {
    if (!allowed.includes(name)) throw invalid(`Received unknown parameter: ${name}`, name);
  }
  for (const name of required) {
    if (params[name] === undefined) throw invalid(`Missing required param: ${name}.`, name);
  }
}

const bool = (value) => value === "true" || value === true;

// ------------------------------------------------------------------------------------- the API calls

function retrievePrice(id) {
  if (priceMode === "unreachable") {
    throw new StripeError(500, stripe.error({ type: "api_error", message: "An error occurred." }));
  }
  const found = priceOf(id);
  if (found === null) throw missing("price", id);
  return found;
}

function createCheckoutSession(params, key) {
  only(
    params,
    [
      "mode",
      "line_items",
      "success_url",
      "cancel_url",
      "client_reference_id",
      "metadata",
      "subscription_data",
      "customer",
      "customer_email",
      "currency",
      "setup_intent_data",
    ],
    ["mode", "success_url", "cancel_url"],
  );
  const { mode } = params;
  if (!["subscription", "payment", "setup"].includes(mode)) throw invalid("Invalid mode", "mode");
  if (params.customer !== undefined && !customers.has(params.customer)) {
    throw missing("customer", params.customer, "customer");
  }
  let amount = null;
  if (mode === "setup") {
    if (params.currency === undefined)
      throw invalid("Missing required param: currency.", "currency");
    if (params.customer === undefined)
      throw invalid("Missing required param: customer.", "customer");
  } else {
    const items = params.line_items;
    if (!Array.isArray(items) || items.length !== 1)
      throw invalid("Invalid line_items", "line_items");
    const [item] = items;
    const sold = priceOf(item.price);
    if (sold === null) throw missing("price", item.price, "line_items[0][price]");
    if (!sold.active) throw invalid("The price specified is inactive.", "line_items[0][price]");
    if ((mode === "subscription") !== (sold.type === "recurring")) {
      throw invalid(
        `You must provide ${mode === "subscription" ? "at least one recurring price" : "a one-time price"} in \`${mode}\` mode.`,
        "line_items[0][price]",
      );
    }
    amount = sold.unit_amount * Number(item.quantity ?? "1");
  }
  const id = stripe.newId("cs_test");
  const metadata = params.metadata ?? {};
  const object = stripe.checkoutSession({
    id,
    mode,
    url: `${PAGE_ORIGIN}/pay/${id}`,
    successUrl: params.success_url,
    cancelUrl: params.cancel_url,
    clientReferenceId: params.client_reference_id ?? null,
    customer: params.customer ?? null,
    customerEmail: params.customer_email ?? null,
    metadata,
    amount,
    currency: mode === "setup" ? params.currency : "usd",
    created: stripe.now(),
  });
  sessions.set(id, {
    object,
    params,
    user: userOf(metadata),
    key,
    cancelled: false,
  });
  log("checkout session", { id, mode, user: userOf(metadata), key });
  return object;
}

function createPortalSession(params) {
  only(params, ["customer", "return_url"], ["customer"]);
  if (!customers.has(params.customer)) throw missing("customer", params.customer, "customer");
  const id = stripe.newId("bps");
  const object = stripe.portalSession({
    id,
    customer: params.customer,
    returnUrl: params.return_url ?? null,
    url: `${PAGE_ORIGIN}/portal/${id}`,
    created: stripe.now(),
  });
  portals.set(id, { object, user: customerUsers.get(params.customer) ?? null });
  return object;
}

function createCustomer(params) {
  only(params, ["email", "metadata"]);
  const id = stripe.newId("cus");
  const object = stripe.customer({
    id,
    email: params.email ?? null,
    metadata: params.metadata ?? {},
    defaultPaymentMethod: null,
    created: stripe.now(),
  });
  customers.set(id, object);
  customerUsers.set(id, userOf(object.metadata));
  return object;
}

function updateCustomer(id, params) {
  only(params, ["invoice_settings"]);
  const found = customers.get(id);
  if (found === undefined) throw missing("customer", id);
  const method = params.invoice_settings?.default_payment_method;
  if (method !== undefined) {
    if (!paymentMethods.has(method)) {
      throw missing("PaymentMethod", method, "invoice_settings[default_payment_method]");
    }
    found.invoice_settings.default_payment_method = method;
  }
  return found;
}

function expanding(params) {
  only(params, ["expand"]);
  const expand = params.expand ?? [];
  return new Set(Array.isArray(expand) ? expand : [expand]);
}

function retrievePaymentIntent(id, params) {
  const expand = expanding(params);
  const intent = paymentIntents.get(id);
  if (intent === undefined) throw missing("payment_intent", id);
  const out = clone(intent);
  if (expand.has("latest_charge") || expand.has("latest_charge.balance_transaction")) {
    const found = clone(charges.get(out.latest_charge));
    if (expand.has("latest_charge.balance_transaction")) {
      found.balance_transaction = clone(transactions.get(found.balance_transaction));
    }
    out.latest_charge = found;
  }
  return out;
}

function retrieveCharge(id, params) {
  expanding(params);
  const found = charges.get(id);
  if (found === undefined) throw missing("charge", id);
  return found;
}

function retrieveSetupIntent(id, params) {
  expanding(params);
  const found = setupIntents.get(id);
  if (found === undefined) throw missing("setup_intent", id);
  return found;
}

/** §19.6's fallback: the seat's tier, monthly, charged now to the saved card, or refused. */
function createSubscription(params) {
  only(params, [
    "customer",
    "items",
    "default_payment_method",
    "off_session",
    "payment_behavior",
    "metadata",
  ]);
  const owner = customers.get(params.customer);
  if (owner === undefined) throw missing("customer", params.customer, "customer");
  const sold = priceOf(params.items?.[0]?.price);
  if (sold === null) throw invalid("Invalid items", "items");
  const method = params.default_payment_method ?? owner.invoice_settings.default_payment_method;
  if (method === null || !paymentMethods.has(method)) {
    throw new StripeError(
      402,
      stripe.error({
        type: "card_error",
        message: "This customer has no attached payment source or default payment method.",
        code: "resource_missing",
      }),
    );
  }
  const metadata = params.metadata ?? {};
  const user = userOf(metadata) ?? userOf(owner.metadata);
  const record = startSubscription({
    user,
    customer: owner.id,
    priceId: sold.id,
    metadata,
    status: "active",
    defaultPaymentMethod: method,
  });
  const paid = invoiceFor(record, "paid", "subscription_create");
  const created = subscriptionObject(record);
  dispatch(user, [
    { type: "customer.subscription.created", object: created },
    { type: "invoice.paid", object: paid },
  ]);
  return created;
}

function listSubscriptions(params) {
  only(params, ["customer", "status", "limit"]);
  const data = [...subscriptions.values()]
    .filter((record) => params.customer === undefined || record.customer === params.customer)
    .filter((record) => params.status === "all" || record.status !== "canceled")
    .slice(0, Number(params.limit ?? "10"))
    .map(subscriptionObject);
  return stripe.list(data, "/v1/subscriptions");
}

function updateSubscription(id, params) {
  only(params, ["cancel_at_period_end"]);
  const record = subscriptions.get(id);
  if (record === undefined) throw missing("subscription", id);
  if (record.status === "canceled") {
    throw invalid("A canceled subscription can only update its cancellation_details and metadata.");
  }
  const before = subscriptionObject(record);
  record.cancelAtPeriodEnd = bool(params.cancel_at_period_end);
  const after = subscriptionObject(record);
  dispatch(record.user, [
    {
      type: "customer.subscription.updated",
      object: after,
      previousAttributes: {
        cancel_at: before.cancel_at,
        cancel_at_period_end: before.cancel_at_period_end,
      },
    },
  ]);
  return after;
}

const ROUTES = [
  ["GET", /^\/v1\/prices\/([^/]+)$/, (params, [id]) => (only(params, []), retrievePrice(id))],
  ["POST", /^\/v1\/checkout\/sessions$/, (params, _, key) => createCheckoutSession(params, key)],
  ["POST", /^\/v1\/billing_portal\/sessions$/, (params) => createPortalSession(params)],
  ["POST", /^\/v1\/customers$/, (params) => createCustomer(params)],
  [
    "GET",
    /^\/v1\/customers\/([^/]+)$/,
    (params, [id]) => {
      expanding(params);
      const found = customers.get(id);
      if (found === undefined) throw missing("customer", id);
      return found;
    },
  ],
  ["POST", /^\/v1\/customers\/([^/]+)$/, (params, [id]) => updateCustomer(id, params)],
  ["GET", /^\/v1\/setup_intents\/([^/]+)$/, (params, [id]) => retrieveSetupIntent(id, params)],
  ["GET", /^\/v1\/payment_intents\/([^/]+)$/, (params, [id]) => retrievePaymentIntent(id, params)],
  ["GET", /^\/v1\/charges\/([^/]+)$/, (params, [id]) => retrieveCharge(id, params)],
  ["POST", /^\/v1\/subscriptions$/, (params) => createSubscription(params)],
  ["GET", /^\/v1\/subscriptions$/, (params) => listSubscriptions(params)],
  ["POST", /^\/v1\/subscriptions\/([^/]+)$/, (params, [id]) => updateSubscription(id, params)],
];

// -------------------------------------------------------------------------------- what paying makes

function startSubscription({ user, customer, priceId, metadata, status, defaultPaymentMethod }) {
  const at = stripe.now();
  const record = {
    id: stripe.newId("sub"),
    itemId: stripe.newId("si"),
    user,
    customer,
    priceId,
    status,
    metadata,
    start: at,
    periodStart: at,
    latestInvoice: null,
    defaultPaymentMethod,
    cancelAtPeriodEnd: false,
    canceledAt: null,
    endedAt: null,
    created: at,
  };
  subscriptions.set(record.id, record);
  return record;
}

/** A new invoice for the subscription's current period; `open` is a payment attempt that failed. */
function invoiceFor(record, status, reason) {
  const live = subscriptionObject(record);
  const item = live.items.data[0];
  const at = stripe.now();
  const id = stripe.newId("in");
  // A first invoice covers nothing yet (its period is its own moment); a renewal's covers the period
  // that just ended, and its line the one starting now.
  const renewal = reason === "subscription_cycle";
  const object = stripe.invoice({
    id,
    customer: record.customer,
    customerEmail: customerObject(record.customer)?.email ?? null,
    subscriptionId: record.id,
    subscriptionMetadata: record.metadata,
    fromPrice: priceOf(record.priceId),
    status,
    reason,
    periodStart: renewal ? item.current_period_start : at,
    periodEndAt: renewal ? item.current_period_end : at,
    linePeriodStart: renewal ? item.current_period_end : at,
    created: at,
  });
  invoices.set(id, object);
  record.latestInvoice = id;
  return object;
}

function newCard(owner) {
  const method = stripe.paymentMethod({
    id: stripe.newId("pm"),
    customer: owner,
    created: stripe.now(),
  });
  paymentMethods.set(method.id, method);
  return method.id;
}

/**
 * What paying on the page makes, and the events Stripe sends for it, by mode and by how the account's
 * first payment goes. Returns where the browser goes next: `success_url`, or null to stay on the page.
 */
function pay(sessionId) {
  const entry = sessions.get(sessionId);
  if (entry === undefined) throw missing("checkout.session", sessionId);
  const session = entry.object;
  if (session.status !== "open") return session.status === "complete" ? session.success_url : null;
  const { user } = entry;
  const behaviour = behaviourOf(user);

  if (session.mode === "setup") {
    const method = newCard(session.customer);
    const intent = stripe.setupIntent({
      id: stripe.newId("seti"),
      customer: session.customer,
      paymentMethod: method,
      metadata: entry.params.setup_intent_data?.metadata ?? {},
      created: stripe.now(),
    });
    setupIntents.set(intent.id, intent);
    Object.assign(session, { status: "complete", setup_intent: intent.id });
    dispatch(user, [{ type: "checkout.session.completed", object: session }]);
    return session.success_url;
  }

  if (session.mode === "payment") {
    const method = newCard(session.customer);
    const created = stripe.now();
    const intentId = stripe.newId("pi");
    const chargeId = stripe.newId("ch");
    const transaction = stripe.balanceTransaction({
      id: stripe.newId("txn"),
      amount: session.amount_total,
      source: chargeId,
      created,
    });
    transactions.set(transaction.id, transaction);
    charges.set(
      chargeId,
      stripe.charge({
        id: chargeId,
        amount: session.amount_total,
        customer: session.customer,
        paymentIntent: intentId,
        paymentMethod: method,
        balanceTransaction: transaction.id,
        created,
      }),
    );
    paymentIntents.set(
      intentId,
      stripe.paymentIntent({
        id: intentId,
        amount: session.amount_total,
        customer: session.customer,
        paymentMethod: method,
        latestCharge: chargeId,
        metadata: {},
        created,
      }),
    );
    Object.assign(session, {
      status: "complete",
      payment_status: "paid",
      payment_intent: intentId,
    });
    dispatch(user, [{ type: "checkout.session.completed", object: session }]);
    return session.success_url;
  }

  // A subscription: the customer (Stripe makes one when the session named none), the card, then the
  // subscription and its first invoice.
  let owner = session.customer;
  if (owner === null) {
    owner = createCustomer(
      session.customer_email === null ? {} : { email: session.customer_email },
    ).id;
  }
  customerUsers.set(owner, user);
  const method = newCard(owner);
  const metadata = entry.params.subscription_data?.metadata ?? {};
  const record = startSubscription({
    user,
    customer: owner,
    priceId: entry.params.line_items[0].price,
    metadata,
    status: behaviour.firstPayment === "paid" ? "active" : "incomplete",
    defaultPaymentMethod: method,
  });
  Object.assign(session, { customer: owner, subscription: record.id });

  if (behaviour.firstPayment === "paid") {
    const paid = invoiceFor(record, "paid", "subscription_create");
    Object.assign(session, { status: "complete", payment_status: "paid", invoice: paid.id });
    dispatch(user, [
      { type: "checkout.session.completed", object: session },
      { type: "customer.subscription.created", object: subscriptionObject(record) },
      { type: "invoice.paid", object: paid },
    ]);
    return session.success_url;
  }

  // The first payment is not complete: the bank asks the student to authenticate it.
  const open = invoiceFor(record, "open", "subscription_create");
  send(user, [{ type: "customer.subscription.created", object: subscriptionObject(record) }]);
  if (behaviour.firstPayment === "incomplete_then_expired") {
    // The authentication never completes; the session stays open, and the student can only go Back.
    return null;
  }
  // The student authenticates: the invoice is paid, the subscription becomes active, the session
  // completes, and the browser goes back to Eulen.
  const before = subscriptionObject(record);
  record.status = "active";
  Object.assign(invoices.get(open.id), {
    status: "paid",
    amount_paid: open.amount_due,
    amount_remaining: 0,
    auto_advance: false,
    next_payment_attempt: null,
  });
  invoices.get(open.id).status_transitions.paid_at = stripe.now();
  Object.assign(session, { status: "complete", payment_status: "paid", invoice: open.id });
  dispatch(user, [
    { type: "invoice.paid", object: invoices.get(open.id) },
    {
      type: "customer.subscription.updated",
      object: subscriptionObject(record),
      previousAttributes: { status: before.status },
    },
    { type: "checkout.session.completed", object: session },
  ]);
  return session.success_url;
}

/** The account's most recent subscription. */
function latestSubscription(user) {
  const owned = [...subscriptions.values()].filter((record) => record.user === user);
  return owned.at(-1) ?? null;
}

/** One change Stripe would announce about the account's latest subscription (`POST /_double/events`). */
function change(user, { type, status, price: priceId }) {
  const record = latestSubscription(user);
  if (record === null) throw new Error(`No subscription for account ${user}.`);
  const before = subscriptionObject(record);
  switch (type) {
    case "customer.subscription.updated": {
      const previous = {};
      if (status !== undefined) {
        previous.status = record.status;
        record.status = status;
      }
      if (priceId !== undefined) {
        if (priceOf(priceId) === null) throw new Error(`No price ${priceId}.`);
        previous.items = before.items;
        record.priceId = priceId;
      }
      return [{ type, object: subscriptionObject(record), previousAttributes: previous }];
    }
    case "customer.subscription.deleted": {
      const at = stripe.now();
      Object.assign(record, { status: "canceled", canceledAt: at, endedAt: at });
      return [{ type, object: subscriptionObject(record) }];
    }
    case "invoice.payment_failed": {
      // A renewal whose card was declined: the invoice stays open, and the subscription goes past due
      // while Stripe retries it.
      const failed = invoiceFor(record, "open", "subscription_cycle");
      record.status = "past_due";
      return [
        { type, object: failed },
        {
          type: "customer.subscription.updated",
          object: subscriptionObject(record),
          previousAttributes: { status: before.status, latest_invoice: before.latest_invoice },
        },
      ];
    }
    default:
      throw new Error(`The stand-in does not send ${type} on demand.`);
  }
}

// ----------------------------------------------------------------------------------------- webhooks

/** Stripe's signature scheme: `t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.payload">`. */
function sign(payload) {
  const timestamp = stripe.now();
  const signature = createHmac("sha256", WEBHOOK_SECRET)
    .update(`${timestamp}.${payload}`, "utf8")
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

async function post(user, item) {
  // A snapshot as of now: Stripe's event carries the object as it was when the event happened, and
  // it is signed when it is delivered.
  const body = stripe.event({
    type: item.type,
    object: item.object,
    previousAttributes: item.previousAttributes,
    created: item.created,
  });
  const payload = JSON.stringify(body);
  const delivery = { at: null, user, id: body.id, type: item.type, status: null, attempts: 0 };
  deliveries.push(delivery);
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    delivery.attempts = attempt;
    delivery.at = new Date().toISOString();
    try {
      const response = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Stripe-Signature": sign(payload),
          "User-Agent": "Stripe/1.0 (+https://stripe.com/docs/webhooks)",
        },
        body: payload,
      });
      delivery.status = response.status;
      if (response.ok) break;
    } catch (failure) {
      delivery.status = `failed: ${String(failure)}`;
    }
    await sleep(1000 * attempt);
  }
  log("webhook", { type: item.type, user, status: delivery.status, attempts: delivery.attempts });
}

/** Sends `items` in order, now. */
function send(user, items, delayMs = 0) {
  const snapshots = items.map((item) => ({
    ...item,
    object: clone(item.object),
    created: stripe.now(),
  }));
  void (async () => {
    if (delayMs > 0) await sleep(delayMs);
    for (const item of snapshots) await post(user, item);
  })();
}

/** Sends `items` as the account's behaviour says: after its delay, or held until asked. */
function dispatch(user, items) {
  const behaviour = behaviourOf(user);
  if (!behaviour.deliver) {
    const queue = held.get(user) ?? [];
    queue.push(
      ...items.map((item) => ({ ...item, object: clone(item.object), created: stripe.now() })),
    );
    held.set(user, queue);
    return;
  }
  send(user, items, behaviour.webhookDelayMs);
}

// ------------------------------------------------------------------------------------------- the API

async function readBody(request) {
  const parts = [];
  for await (const part of request) parts.push(part);
  return Buffer.concat(parts).toString("utf8");
}

function json(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Request-Id": `req_${stripe.newId("e2e").slice(4)}`,
    "Stripe-Version": stripe.API_VERSION,
    ...headers,
  });
  response.end(JSON.stringify(body));
}

async function api(request, response, url) {
  const method = request.method ?? "GET";
  const path = url.pathname;
  const route = `${method} ${path}`;
  if (request.headers.authorization !== `Bearer ${SECRET_KEY}`) {
    return json(
      response,
      401,
      stripe.error({
        type: "invalid_request_error",
        message: "Invalid API Key provided.",
      }),
    );
  }
  const version = request.headers["stripe-version"];
  if (version !== undefined && version !== stripe.API_VERSION) {
    log("refused another API version", { route, version });
    return json(
      response,
      400,
      stripe.error({
        type: "invalid_request_error",
        message: `The stand-in speaks ${stripe.API_VERSION}, not ${version}.`,
      }),
    );
  }
  const raw = method === "GET" ? url.search.slice(1) : await readBody(request);
  const params = decodeForm(raw);
  const key = method === "POST" ? (request.headers["idempotency-key"] ?? null) : null;
  const matched = ROUTES.find(([verb, pattern]) => verb === method && pattern.test(path));
  if (matched === undefined) {
    log("refused a call the stand-in does not serve", { route });
    return json(
      response,
      404,
      stripe.error({
        type: "invalid_request_error",
        message: `Unrecognized request URL (${method}: ${path}).`,
      }),
    );
  }

  let record = null;
  if (key !== null) {
    record = keys.get(key) ?? null;
    if (record !== null) {
      record.requests += 1;
      if (record.method !== method || record.path !== path || record.params !== raw) {
        return json(
          response,
          400,
          stripe.error({
            type: "idempotency_error",
            message: `Keys for idempotent requests can only be used with the same parameters they were first used with. Try using a key other than '${key}' if you meant to execute a different request.`,
          }),
        );
      }
      if (record.running) {
        return json(
          response,
          409,
          stripe.error({
            type: "invalid_request_error",
            code: "idempotency_key_in_use",
            message:
              "There is currently another in-progress request using this Stripe-Idempotency-Key. Please try again later.",
          }),
          { "Stripe-Should-Retry": "true" },
        );
      }
      record.replays += 1;
      log("replayed", { route, key });
      return json(response, record.status, record.body, { "Idempotent-Replayed": "true" });
    }
    record = {
      key,
      method,
      path,
      params: raw,
      status: null,
      body: null,
      running: true,
      requests: 1,
      replays: 0,
      user: userOf(params.metadata),
    };
    keys.set(key, record);
  }

  let status = 200;
  let body;
  // `POST /_double/fail` names a route with any object id in its path as `:id`.
  const failing = failures.get(
    `${method} ${path.replace(/\/(cs_test|cus|sub|pi|ch|seti|price)_[A-Za-z0-9_]+/g, "/:id")}`,
  );
  try {
    if (failing !== undefined) {
      throw new StripeError(
        failing,
        stripe.error({ type: "api_error", message: "An error occurred." }),
      );
    }
    const [, pattern, handle] = matched;
    const object = handle(params, (pattern.exec(path) ?? []).slice(1), key);
    body = object;
    if (record !== null && record.user === null) record.user = userOf(object?.metadata);
    if (record !== null) record.objectId = object?.id ?? null;
  } catch (failure) {
    if (!(failure instanceof StripeError)) throw failure;
    status = failure.status;
    body = failure.body;
    log("answered an error", { route, status, error: failure.message });
  }
  if (record !== null) {
    // Stripe saves an answer against its key once the request ran, its own errors included.
    Object.assign(record, { status, body, running: false });
  }
  return json(response, status, body);
}

// ---------------------------------------------------------------------------------- the tests' control

function stateOf(user) {
  const forUser = (entry) => user === null || entry.user === user;
  return {
    behaviour: user === null ? null : behaviourOf(user),
    sessions: [...sessions.values()].filter(forUser).map((entry) => ({
      id: entry.object.id,
      mode: entry.object.mode,
      status: entry.object.status,
      paymentStatus: entry.object.payment_status,
      idempotencyKey: entry.key,
      cancelled: entry.cancelled,
      url: entry.object.url,
      price: entry.params.line_items?.[0]?.price ?? null,
      customer: entry.object.customer,
      subscription: entry.object.subscription,
    })),
    subscriptions: [...subscriptions.values()].filter(forUser).map((record) => ({
      id: record.id,
      status: record.status,
      price: record.priceId,
      customer: record.customer,
      cancelAtPeriodEnd: record.cancelAtPeriodEnd,
      metadata: record.metadata,
    })),
    customers: [...customers.values()]
      .filter((found) => user === null || customerUsers.get(found.id) === user)
      .map((found) => ({
        id: found.id,
        email: found.email,
        defaultPaymentMethod: found.invoice_settings.default_payment_method,
      })),
    deliveries: deliveries.filter(forUser),
    held: (user === null ? [] : (held.get(user) ?? [])).map((item) => item.type),
    keys: [...keys.values()].filter(forUser).map((record) => ({
      key: record.key,
      route: `${record.method} ${record.path}`,
      status: record.status,
      requests: record.requests,
      replays: record.replays,
      objectId: record.objectId ?? null,
    })),
  };
}

async function control(request, response, url) {
  const path = url.pathname;
  const method = request.method;
  const body = method === "POST" ? JSON.parse((await readBody(request)) || "{}") : {};
  const accountMatch = /^\/_double\/accounts\/([^/]+)$/.exec(path);
  if (accountMatch !== null && method === "POST") {
    const user = decodeURIComponent(accountMatch[1]);
    behaviours.set(user, { ...behaviours.get(user), ...body });
    return json(response, 200, behaviourOf(user));
  }
  if (path === "/_double/deliver" && method === "POST") {
    const items = held.get(body.user) ?? [];
    held.delete(body.user);
    send(body.user, items);
    return json(response, 200, { sent: items.map((item) => item.type) });
  }
  if (path === "/_double/events" && method === "POST") {
    try {
      const items = change(body.user, body);
      send(body.user, items, Number(body.delayMs ?? 0));
      return json(response, 200, { sent: items.map((item) => item.type) });
    } catch (failure) {
      return json(response, 400, { error: String(failure) });
    }
  }
  const payMatch = /^\/_double\/sessions\/([^/]+)\/pay$/.exec(path);
  if (payMatch !== null && method === "POST") {
    try {
      return json(response, 200, { next: pay(payMatch[1]) });
    } catch (failure) {
      return json(response, 400, { error: String(failure.message ?? failure) });
    }
  }
  if (path === "/_double/fail" && method === "POST") {
    if (body.status === null) failures.delete(body.route);
    else failures.set(body.route, Number(body.status));
    return json(response, 200, Object.fromEntries(failures));
  }
  if (path === "/_double/prices" && method === "POST") {
    if (!["sold", "archived", "unreachable"].includes(body.mode)) {
      return json(response, 400, { error: "mode is sold, archived or unreachable" });
    }
    priceMode = body.mode;
    return json(response, 200, { mode: priceMode });
  }
  if (path === "/_double/reset" && method === "POST") {
    failures.clear();
    priceMode = "sold";
    return json(response, 200, {});
  }
  if (path === "/_double/state" && method === "GET") {
    return json(response, 200, stateOf(url.searchParams.get("user")));
  }
  return json(response, 404, { error: `No control route ${method} ${path}.` });
}

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://stripe");
  try {
    if (url.pathname === "/health") return json(response, 200, {});
    if (url.pathname.startsWith("/_double/")) return await control(request, response, url);
    return await api(request, response, url);
  } catch (failure) {
    log("failed", { error: String(failure), stack: failure?.stack });
    if (!response.headersSent) {
      json(response, 500, stripe.error({ type: "api_error", message: "The stand-in failed." }));
    } else response.end();
  }
}).listen(API_PORT, "0.0.0.0", () => log("Stripe stand-in API listening", { port: API_PORT }));

// --------------------------------------------------------------------------------- the payment page

const escape = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
  );

function page(response, status, title, body) {
  response.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · Stripe stand-in</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem}
form{display:inline}button{font:inherit;min-width:44px;min-height:44px;margin-inline-end:.5rem}</style>
</head>
<body>
<main>
<h1>${escape(title)}</h1>
${body}
</main>
</body>
</html>
`);
}

function redirect(response, location) {
  response.writeHead(303, { Location: location, "Cache-Control": "no-store" });
  response.end();
}

function dollars(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function checkoutPage(response, entry) {
  const session = entry.object;
  const sold = entry.params.line_items?.[0]?.price;
  const what =
    session.mode === "setup"
      ? "Save a card for later payments."
      : `${escape(sold)}: ${dollars(session.amount_total)}${session.mode === "subscription" ? `, every ${escape(priceOf(sold).recurring.interval)}` : ""}.`;
  if (session.status === "complete") {
    return page(response, 200, "Already paid", `<p>This payment is complete.</p>`);
  }
  return page(
    response,
    200,
    session.mode === "setup" ? "Save a card" : "Pay",
    `<p>${what}</p>
<form method="post" action="/pay/${escape(session.id)}/complete"><button type="submit">${session.mode === "setup" ? "Save card" : "Pay"}</button></form>
<form method="post" action="/pay/${escape(session.id)}/cancel"><button type="submit">Back</button></form>`,
  );
}

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", PAGE_ORIGIN);
  const method = request.method;
  try {
    if (url.pathname === "/health") return page(response, 200, "Ready", "");
    let match = /^\/pay\/([^/]+)(?:\/(complete|cancel))?$/.exec(url.pathname);
    if (match !== null) {
      const entry = sessions.get(match[1]);
      if (entry === undefined) return page(response, 404, "Not found", "<p>No such payment.</p>");
      if (method === "GET" && match[2] === undefined) return checkoutPage(response, entry);
      if (method === "POST" && match[2] === "cancel") {
        entry.cancelled = true;
        log("back to Eulen without paying", { session: entry.object.id });
        return redirect(response, entry.object.cancel_url);
      }
      if (method === "POST" && match[2] === "complete") {
        const next = pay(entry.object.id);
        if (next !== null) return redirect(response, next);
        return page(
          response,
          200,
          "Payment not confirmed",
          `<p>Your bank didn’t confirm this payment.</p>
<form method="post" action="/pay/${escape(entry.object.id)}/cancel"><button type="submit">Back</button></form>`,
        );
      }
    }
    match = /^\/portal\/([^/]+)(?:\/(return))?$/.exec(url.pathname);
    if (match !== null) {
      const entry = portals.get(match[1]);
      if (entry === undefined) return page(response, 404, "Not found", "<p>No such session.</p>");
      if (method === "GET" && match[2] === undefined) {
        return page(
          response,
          200,
          "Billing settings",
          `<p>Change your plan, update your card, or cancel.</p>
<form method="post" action="/portal/${escape(entry.object.id)}/return"><button type="submit">Return</button></form>`,
        );
      }
      if (method === "POST" && match[2] === "return") {
        const planned = entry.user === null ? null : behaviourOf(entry.user).portalChange;
        if (planned !== null) {
          // The change the student made on the portal, announced as Stripe announces it.
          const items = change(entry.user, {
            type: "customer.subscription.updated",
            price: planned.price,
          });
          send(entry.user, items, Number(planned.delayMs ?? 0));
          behaviours.set(entry.user, { ...behaviours.get(entry.user), portalChange: null });
        }
        return redirect(response, entry.object.return_url);
      }
    }
    return page(response, 404, "Not found", "<p>No such page.</p>");
  } catch (failure) {
    log("page failed", { error: String(failure), stack: failure?.stack });
    if (!response.headersSent) page(response, 500, "Error", "<p>The stand-in failed.</p>");
  }
}).listen(PAGE_PORT, "0.0.0.0", () =>
  log("Stripe stand-in payment page listening", { port: PAGE_PORT, origin: PAGE_ORIGIN }),
);
