/**
 * The Stripe objects the stand-in (`server.mjs`) returns and sends, built as Stripe's API shapes them at
 * the version eulen-backend's SDK pins. Every builder fills each property Stripe's description requires,
 * with the value a test-mode account without the features in question has (`null` where Stripe sends
 * null), and nothing Stripe does not declare. `check-shapes.mjs` holds them to Stripe's published OpenAPI
 * description; `samples()` is what it checks.
 */
import { randomBytes } from "node:crypto";

/** The API version eulen-backend's `stripe` 17.1.0 sends (`stripe/_api_version.py`). */
export const API_VERSION = "2026-11-18.endive";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** A Stripe-shaped id: its prefix, then 24 random letters and digits. */
export function newId(prefix) {
  const bytes = randomBytes(24);
  let tail = "";
  for (const byte of bytes) tail += ALPHABET[byte % ALPHABET.length];
  return `${prefix}_${tail}`;
}

export const now = () => Math.floor(Date.now() / 1000);

const DAY = 24 * 60 * 60;

/** When a period that starts at `start` ends, a month or a year on, as a calendar does it. */
export function periodEnd(start, interval) {
  const date = new Date(start * 1000);
  if (interval === "year") date.setUTCFullYear(date.getUTCFullYear() + 1);
  else date.setUTCMonth(date.getUTCMonth() + 1);
  return Math.floor(date.getTime() / 1000);
}

/** Stripe's list envelope. */
export function list(data, url) {
  return { object: "list", data, has_more: false, url };
}

/**
 * A price: recurring (a plan, by `interval`) or one-time (extra credits). `active: false` is an archived
 * price, which Stripe still returns and will not sell.
 */
export function price({ id, product, unitAmount, interval, active = true, created }) {
  return {
    id,
    object: "price",
    active,
    billing_scheme: "per_unit",
    created,
    currency: "usd",
    custom_unit_amount: null,
    livemode: false,
    lookup_key: null,
    metadata: {},
    nickname: null,
    product,
    recurring:
      interval === null
        ? null
        : {
            interval,
            interval_count: 1,
            meter: null,
            trial_period_days: null,
            usage_type: "licensed",
          },
    tax_behavior: "unspecified",
    tiers_mode: null,
    transform_quantity: null,
    type: interval === null ? "one_time" : "recurring",
    unit_amount: unitAmount,
    unit_amount_decimal: String(unitAmount),
  };
}

/** The legacy plan object a subscription item still carries beside its price. */
function plan(fromPrice) {
  return {
    id: fromPrice.id,
    object: "plan",
    active: fromPrice.active,
    amount: fromPrice.unit_amount,
    amount_decimal: fromPrice.unit_amount_decimal,
    billing_scheme: "per_unit",
    created: fromPrice.created,
    currency: fromPrice.currency,
    interval: fromPrice.recurring.interval,
    interval_count: 1,
    livemode: false,
    metadata: {},
    meter: null,
    nickname: null,
    product: fromPrice.product,
    tiers_mode: null,
    transform_usage: null,
    trial_period_days: null,
    usage_type: "licensed",
  };
}

/** A Checkout session, as `checkout.sessions.create` returns it and its events carry it. */
export function checkoutSession({
  id,
  mode,
  url,
  successUrl,
  cancelUrl,
  clientReferenceId,
  customer: owner,
  customerEmail,
  metadata,
  amount,
  currency,
  created,
}) {
  return {
    id,
    object: "checkout.session",
    adaptive_pricing: mode === "setup" ? null : { enabled: false },
    after_expiration: null,
    allow_promotion_codes: null,
    allowed_payment_method_types: null,
    amount_subtotal: amount,
    amount_total: amount,
    automatic_tax: { enabled: false, liability: null, provider: null, status: null },
    billing_address_collection: null,
    cancel_url: cancelUrl,
    client_reference_id: clientReferenceId,
    client_secret: null,
    collected_information: null,
    consent: null,
    consent_collection: null,
    created,
    currency,
    currency_conversion: null,
    custom_fields: [],
    custom_text: {
      after_submit: null,
      shipping_address: null,
      submit: null,
      terms_of_service_acceptance: null,
    },
    customer: owner,
    customer_account: null,
    customer_creation: owner === null && mode === "payment" ? "if_required" : null,
    customer_details: null,
    customer_email: customerEmail,
    discounts: [],
    expires_at: created + DAY,
    integration_identifier: null,
    invoice: null,
    invoice_creation: null,
    livemode: false,
    locale: null,
    managed_payments: null,
    metadata,
    mode,
    origin_context: null,
    payment_intent: null,
    payment_link: null,
    payment_method_collection: mode === "subscription" ? "always" : null,
    payment_method_configuration_details: null,
    payment_method_options: null,
    payment_method_types: ["card"],
    payment_status: mode === "setup" ? "no_payment_required" : "unpaid",
    permissions: null,
    recovered_from: null,
    saved_payment_method_options: null,
    setup_intent: null,
    shipping_address_collection: null,
    shipping_cost: null,
    shipping_options: [],
    status: "open",
    submit_type: null,
    subscription: null,
    success_url: successUrl,
    total_details:
      mode === "setup" ? null : { amount_discount: 0, amount_shipping: 0, amount_tax: 0 },
    ui_mode: "hosted_page",
    url,
    wallet_options: null,
  };
}

/** A billing-portal session. */
export function portalSession({ id, customer: owner, returnUrl, url, created }) {
  return {
    id,
    object: "billing_portal.session",
    configuration: "bpc_e2e_default",
    created,
    customer: owner,
    customer_account: null,
    flow: null,
    livemode: false,
    locale: null,
    on_behalf_of: null,
    return_url: returnUrl,
    url,
  };
}

/** A customer; `defaultPaymentMethod` is what invoices are paid with. */
export function customer({ id, email, metadata, defaultPaymentMethod, created }) {
  return {
    id,
    object: "customer",
    address: null,
    balance: 0,
    created,
    currency: null,
    default_source: null,
    delinquent: false,
    description: null,
    discount: null,
    email,
    invoice_prefix: id.slice(4, 12).toUpperCase(),
    invoice_settings: {
      custom_fields: null,
      default_payment_method: defaultPaymentMethod,
      footer: null,
      rendering_options: null,
    },
    livemode: false,
    metadata,
    name: null,
    next_invoice_sequence: 1,
    phone: null,
    preferred_locales: [],
    shipping: null,
    tax_exempt: "none",
    test_clock: null,
  };
}

const BILLING_DETAILS = {
  address: {
    city: null,
    country: null,
    line1: null,
    line2: null,
    postal_code: null,
    state: null,
  },
  email: null,
  name: null,
  phone: null,
  tax_id: null,
};

/** A saved test card (Visa ending 4242). */
export function paymentMethod({ id, customer: owner, created }) {
  return {
    id,
    object: "payment_method",
    allow_redisplay: "unspecified",
    billing_details: BILLING_DETAILS,
    card: {
      brand: "visa",
      checks: { address_line1_check: null, address_postal_code_check: null, cvc_check: "pass" },
      country: "US",
      display_brand: "visa",
      exp_month: 12,
      exp_year: 2034,
      fingerprint: "e2eFingerprint42",
      funding: "credit",
      generated_from: null,
      last4: "4242",
      networks: { available: ["visa"], preferred: null },
      regulated_status: "unregulated",
      three_d_secure_usage: { supported: true },
      wallet: null,
    },
    created,
    customer: owner,
    customer_account: null,
    livemode: false,
    metadata: {},
    type: "card",
  };
}

/** A completed setup: the card saved for off-session use. */
export function setupIntent({ id, customer: owner, paymentMethod: method, metadata, created }) {
  return {
    id,
    object: "setup_intent",
    allowed_payment_method_types: null,
    application: null,
    automatic_payment_methods: null,
    cancellation_reason: null,
    client_secret: `${id}_secret_e2e`,
    created,
    customer: owner,
    customer_account: null,
    description: null,
    excluded_payment_method_types: null,
    flow_directions: null,
    last_setup_error: null,
    latest_attempt: null,
    livemode: false,
    mandate: null,
    metadata,
    next_action: null,
    on_behalf_of: null,
    payment_method: method,
    payment_method_configuration_details: null,
    payment_method_options: {
      card: { mandate_options: null, network: null, request_three_d_secure: "automatic" },
    },
    payment_method_types: ["card"],
    single_use_mandate: null,
    status: "succeeded",
    usage: "off_session",
  };
}

/**
 * Stripe's standard US card pricing, 2.9% + 30¢, rounded as Stripe does: what Eulen keeps of a charge is
 * what an overage grant is computed from (eulen-backend `StripeGateway.settled_charge`).
 */
export function cardFee(amount) {
  return Math.round(amount * 0.029) + 30;
}

/** A charge's settlement: what was paid, Stripe's fee, and what reached the account. */
export function balanceTransaction({ id, amount, source, created }) {
  const fee = cardFee(amount);
  return {
    id,
    object: "balance_transaction",
    amount,
    available_on: created + 2 * DAY,
    balance_type: "payments",
    created,
    currency: "usd",
    description: null,
    exchange_rate: null,
    fee,
    fee_details: [
      {
        amount: fee,
        application: null,
        currency: "usd",
        description: "Stripe processing fees",
        type: "stripe_fee",
      },
    ],
    net: amount - fee,
    reporting_category: "charge",
    source,
    status: "pending",
    type: "charge",
  };
}

/** A succeeded card charge; `balanceTransaction` is its id or, expanded, the object. */
export function charge({
  id,
  amount,
  customer: owner,
  paymentIntent: intentId,
  paymentMethod: method,
  balanceTransaction: transaction,
  created,
}) {
  return {
    id,
    object: "charge",
    amount,
    amount_captured: amount,
    amount_refunded: 0,
    application: null,
    application_fee: null,
    application_fee_amount: null,
    balance_transaction: transaction,
    billing_details: BILLING_DETAILS,
    calculated_statement_descriptor: "EULEN",
    captured: true,
    created,
    currency: "usd",
    customer: owner,
    description: null,
    disputed: false,
    failure_balance_transaction: null,
    failure_code: null,
    failure_message: null,
    fraud_details: {},
    livemode: false,
    metadata: {},
    on_behalf_of: null,
    outcome: {
      advice_code: null,
      network_advice_code: null,
      network_decline_code: null,
      network_status: "approved_by_network",
      reason: null,
      risk_level: "normal",
      risk_score: 32,
      seller_message: "Payment complete.",
      type: "authorized",
    },
    paid: true,
    payment_intent: intentId,
    payment_method: method,
    payment_method_details: null,
    receipt_email: null,
    receipt_number: null,
    receipt_url: null,
    refunded: false,
    review: null,
    shipping: null,
    source: null,
    source_transfer: null,
    statement_descriptor: null,
    statement_descriptor_suffix: null,
    status: "succeeded",
    transfer_data: null,
    transfer_group: null,
  };
}

/** A succeeded payment; `latestCharge` is the charge's id or, expanded, the charge. */
export function paymentIntent({
  id,
  amount,
  customer: owner,
  paymentMethod: method,
  latestCharge,
  metadata,
  created,
}) {
  return {
    id,
    object: "payment_intent",
    allowed_payment_method_types: null,
    amount,
    amount_capturable: 0,
    amount_received: amount,
    application: null,
    application_fee_amount: null,
    automatic_payment_methods: null,
    canceled_at: null,
    cancellation_reason: null,
    capture_method: "automatic_async",
    client_secret: `${id}_secret_e2e`,
    confirmation_method: "automatic",
    created,
    currency: "usd",
    customer: owner,
    customer_account: null,
    description: null,
    excluded_payment_method_types: null,
    last_payment_error: null,
    latest_charge: latestCharge,
    livemode: false,
    managed_payments: null,
    metadata,
    next_action: null,
    on_behalf_of: null,
    payment_method: method,
    payment_method_configuration_details: null,
    payment_method_options: null,
    payment_method_types: ["card"],
    payment_record: null,
    processing: null,
    receipt_email: null,
    review: null,
    setup_future_usage: null,
    shipping: null,
    source: null,
    statement_descriptor: null,
    statement_descriptor_suffix: null,
    status: "succeeded",
    transfer_group: null,
  };
}

/**
 * A subscription with one item at `fromPrice`. The period lives on the item, where the pinned version
 * reports it.
 */
export function subscription({
  id,
  itemId,
  customer: owner,
  fromPrice,
  status,
  metadata,
  start,
  periodStart,
  latestInvoice,
  defaultPaymentMethod,
  cancelAtPeriodEnd = false,
  canceledAt = null,
  endedAt = null,
  created,
}) {
  const end = periodEnd(periodStart, fromPrice.recurring.interval);
  return {
    id,
    object: "subscription",
    application: null,
    application_fee_percent: null,
    automatic_tax: { disabled_reason: null, enabled: false, liability: null },
    billing_cycle_anchor: periodStart,
    billing_cycle_anchor_config: null,
    billing_mode: { flexible: null, type: "flexible", updated_at: created },
    billing_schedules: [],
    billing_thresholds: null,
    cancel_at: cancelAtPeriodEnd ? end : null,
    cancel_at_period_end: cancelAtPeriodEnd,
    canceled_at: canceledAt,
    cancellation_details: { comment: null, feedback: null, feedback_option: null, reason: null },
    collection_method: "charge_automatically",
    created,
    currency: "usd",
    customer: owner,
    customer_account: null,
    days_until_due: null,
    default_payment_method: defaultPaymentMethod,
    default_source: null,
    default_tax_rates: [],
    description: null,
    discounts: [],
    ended_at: endedAt,
    invoice_settings: {
      account_tax_ids: null,
      custom_fields: null,
      description: null,
      footer: null,
      issuer: { type: "self" },
    },
    items: list(
      [
        {
          id: itemId,
          object: "subscription_item",
          billing_thresholds: null,
          created,
          current_period_end: end,
          current_period_start: periodStart,
          current_trial: null,
          discounts: [],
          metadata: {},
          plan: plan(fromPrice),
          price: fromPrice,
          quantity: 1,
          subscription: id,
          tax_rates: [],
        },
      ],
      `/v1/subscription_items?subscription=${id}`,
    ),
    latest_invoice: latestInvoice,
    livemode: false,
    managed_payments: null,
    metadata,
    next_pending_invoice_item_invoice: null,
    on_behalf_of: null,
    pause_collection: null,
    payment_settings: {
      payment_method_options: null,
      payment_method_types: null,
      save_default_payment_method: "off",
    },
    pending_invoice_item_interval: null,
    pending_setup_intent: null,
    pending_update: null,
    schedule: null,
    start_date: start,
    status,
    test_clock: null,
    transfer_data: null,
    trial_end: null,
    trial_settings: {
      end_behavior: { billing_cycle_anchor: null, missing_payment_method: "create_invoice" },
    },
    trial_start: null,
  };
}

/**
 * A subscription's invoice. `status` is `paid` or `open` (a failed attempt); `reason` is
 * `subscription_create` for the first and `subscription_cycle` for a renewal. Stripe names the
 * subscription, and a snapshot of its metadata, under `parent.subscription_details`.
 */
export function invoice({
  id,
  customer: owner,
  customerEmail,
  subscriptionId,
  subscriptionMetadata,
  fromPrice,
  status,
  reason,
  periodStart,
  periodEndAt,
  linePeriodStart,
  created,
}) {
  const amount = fromPrice.unit_amount;
  const paid = status === "paid";
  const lineEnd = periodEnd(linePeriodStart, fromPrice.recurring.interval);
  return {
    id,
    object: "invoice",
    account_country: "US",
    account_name: "Eulen (e2e)",
    account_tax_ids: null,
    amount_due: amount,
    amount_overpaid: 0,
    amount_paid: paid ? amount : 0,
    amount_remaining: paid ? 0 : amount,
    amount_shipping: 0,
    application: null,
    attempt_count: 1,
    attempted: true,
    auto_advance: !paid,
    automatic_tax: {
      disabled_reason: null,
      enabled: false,
      liability: null,
      provider: null,
      status: null,
    },
    automatically_finalizes_at: null,
    billing_reason: reason,
    collection_method: "charge_automatically",
    created,
    currency: "usd",
    custom_fields: null,
    customer: owner,
    customer_account: null,
    customer_address: null,
    customer_email: customerEmail,
    customer_name: null,
    customer_phone: null,
    customer_shipping: null,
    customer_tax_exempt: "none",
    default_payment_method: null,
    default_source: null,
    default_tax_rates: [],
    description: null,
    discounts: [],
    due_date: null,
    effective_at: created,
    ending_balance: 0,
    footer: null,
    from_invoice: null,
    hosted_invoice_url: null,
    invoice_pdf: null,
    issuer: { type: "self" },
    last_finalization_error: null,
    latest_revision: null,
    lines: list(
      [
        {
          id: newId("il"),
          object: "line_item",
          amount,
          currency: "usd",
          description: `1 × ${fromPrice.id}`,
          discount_amounts: [],
          discountable: true,
          discounts: [],
          invoice: id,
          livemode: false,
          metadata: subscriptionMetadata,
          parent: null,
          period: { end: lineEnd, start: linePeriodStart },
          pretax_credit_amounts: [],
          pricing: {
            price_details: { price: fromPrice.id, product: fromPrice.product },
            type: "price_details",
            unit_amount_decimal: fromPrice.unit_amount_decimal,
          },
          quantity: 1,
          quantity_decimal: "1",
          subscription: subscriptionId,
          subtotal: amount,
          taxes: [],
        },
      ],
      `/v1/invoices/${id}/lines`,
    ),
    livemode: false,
    metadata: {},
    next_payment_attempt: paid ? null : created + 3 * DAY,
    number: `${id.slice(3, 11).toUpperCase()}-0001`,
    on_behalf_of: null,
    parent: {
      quote_details: null,
      subscription_details: { metadata: subscriptionMetadata, subscription: subscriptionId },
      type: "subscription_details",
    },
    payment_settings: {
      default_mandate: null,
      payment_method_options: null,
      payment_method_types: null,
    },
    period_end: periodEndAt,
    period_start: periodStart,
    post_payment_credit_notes_amount: 0,
    pre_payment_credit_notes_amount: 0,
    receipt_number: null,
    rendering: null,
    shipping_cost: null,
    shipping_details: null,
    starting_balance: 0,
    statement_descriptor: null,
    status: paid ? "paid" : "open",
    status_transitions: {
      finalized_at: created,
      marked_uncollectible_at: null,
      paid_at: paid ? created : null,
      voided_at: null,
    },
    subtotal: amount,
    subtotal_excluding_tax: amount,
    test_clock: null,
    total: amount,
    total_discount_amounts: [],
    total_excluding_tax: amount,
    total_pretax_credit_amounts: [],
    total_taxes: [],
    webhooks_delivered_at: created,
  };
}

/** A webhook event carrying `object` (a snapshot of it at the time of the event). */
export function event({ type, object, previousAttributes, created }) {
  return {
    id: newId("evt"),
    object: "event",
    api_version: API_VERSION,
    created,
    data:
      previousAttributes === undefined
        ? { object }
        : { object, previous_attributes: previousAttributes },
    livemode: false,
    pending_webhooks: 1,
    request: { id: null, idempotency_key: null },
    type,
  };
}

/** Stripe's error envelope. */
export function error({ type, message, code = null, param = null }) {
  return {
    error: {
      type,
      message,
      ...(code === null ? {} : { code }),
      ...(param === null ? {} : { param }),
    },
  };
}

/** One of every shape the stand-in returns or sends, built as the stand-in builds them. */
export function samples() {
  const created = now();
  const product = "prod_E2ePlus";
  const plusYear = price({
    id: "price_e2e_plus_year",
    product,
    unitAmount: 8900,
    interval: "year",
    created,
  });
  const overage = price({
    id: "price_e2e_overage",
    product: "prod_E2eCredits",
    unitAmount: 500,
    interval: null,
    created,
  });
  const customerId = newId("cus");
  const paymentMethodId = newId("pm");
  const subscriptionId = newId("sub");
  const invoiceId = newId("in");
  const metadata = { eulen_user_id: "00000000-0000-4000-8000-000000000000" };
  const session = checkoutSession({
    id: newId("cs_test"),
    mode: "subscription",
    url: "https://localhost:12443/pay/cs_test_x",
    successUrl: "http://127.0.0.1:4180/billing/return?outcome=completed",
    cancelUrl: "http://127.0.0.1:4180/billing/return?outcome=cancelled",
    clientReferenceId: metadata.eulen_user_id,
    customer: null,
    customerEmail: "student@eulen.test",
    metadata,
    amount: 8900,
    currency: "usd",
    created,
  });
  const setup = checkoutSession({
    id: newId("cs_test"),
    mode: "setup",
    url: "https://localhost:12443/pay/cs_test_y",
    successUrl: session.success_url,
    cancelUrl: session.cancel_url,
    clientReferenceId: null,
    customer: customerId,
    customerEmail: null,
    metadata,
    amount: null,
    currency: "usd",
    created,
  });
  const paymentSession = checkoutSession({
    id: newId("cs_test"),
    mode: "payment",
    url: "https://localhost:12443/pay/cs_test_z",
    successUrl: session.success_url,
    cancelUrl: session.cancel_url,
    clientReferenceId: metadata.eulen_user_id,
    customer: null,
    customerEmail: "student@eulen.test",
    metadata,
    amount: 500,
    currency: "usd",
    created,
  });
  const live = subscription({
    id: subscriptionId,
    itemId: newId("si"),
    customer: customerId,
    fromPrice: plusYear,
    status: "active",
    metadata,
    start: created,
    periodStart: created,
    latestInvoice: invoiceId,
    defaultPaymentMethod: null,
    created,
  });
  const paid = invoice({
    id: invoiceId,
    customer: customerId,
    customerEmail: "student@eulen.test",
    subscriptionId,
    subscriptionMetadata: metadata,
    fromPrice: plusYear,
    status: "paid",
    reason: "subscription_create",
    periodStart: created,
    periodEndAt: created,
    linePeriodStart: created,
    created,
  });
  const transaction = balanceTransaction({
    id: newId("txn"),
    amount: 500,
    source: "ch_x",
    created,
  });
  const settled = charge({
    id: newId("ch"),
    amount: 500,
    customer: null,
    paymentIntent: "pi_x",
    paymentMethod: paymentMethodId,
    balanceTransaction: transaction,
    created,
  });
  const intent = paymentIntent({
    id: newId("pi"),
    amount: 500,
    customer: null,
    paymentMethod: paymentMethodId,
    latestCharge: settled,
    metadata: {},
    created,
  });
  const completed = {
    ...paymentSession,
    status: "complete",
    payment_status: "paid",
    payment_intent: intent.id,
  };
  return [
    { name: "price (plan)", object: plusYear },
    { name: "price (credits)", object: overage },
    { name: "checkout session (subscription)", object: session },
    { name: "checkout session (setup)", object: setup },
    { name: "checkout session (payment)", object: paymentSession },
    {
      name: "billing portal session",
      object: portalSession({
        id: newId("bps"),
        customer: customerId,
        returnUrl: "http://127.0.0.1:4180/billing/return?outcome=portal",
        url: "https://localhost:12443/portal/bps_x",
        created,
      }),
    },
    {
      name: "customer",
      object: customer({
        id: customerId,
        email: "student@eulen.test",
        metadata,
        defaultPaymentMethod: paymentMethodId,
        created,
      }),
    },
    {
      name: "payment method",
      object: paymentMethod({ id: paymentMethodId, customer: customerId, created }),
    },
    {
      name: "setup intent",
      object: setupIntent({
        id: newId("seti"),
        customer: customerId,
        paymentMethod: paymentMethodId,
        metadata,
        created,
      }),
    },
    { name: "payment intent (expanded charge)", object: intent },
    { name: "charge (expanded balance transaction)", object: settled },
    { name: "balance transaction", object: transaction },
    { name: "subscription", object: live },
    { name: "invoice", object: paid },
    {
      name: "subscriptions list",
      object: list([live], "/v1/subscriptions"),
    },
    {
      name: "event checkout.session.completed",
      object: event({ type: "checkout.session.completed", object: completed, created }),
    },
    {
      name: "event customer.subscription.updated",
      object: event({
        type: "customer.subscription.updated",
        object: live,
        previousAttributes: { status: "incomplete" },
        created,
      }),
    },
    {
      name: "event invoice.paid",
      object: event({ type: "invoice.paid", object: paid, created }),
    },
    {
      name: "event customer.subscription.created",
      object: event({ type: "customer.subscription.created", object: live, created }),
    },
    {
      name: "event customer.subscription.deleted",
      object: event({
        type: "customer.subscription.deleted",
        object: { ...live, status: "canceled", canceled_at: created, ended_at: created },
        created,
      }),
    },
    {
      name: "event invoice.payment_failed",
      object: event({
        type: "invoice.payment_failed",
        object: {
          ...paid,
          status: "open",
          amount_paid: 0,
          amount_remaining: paid.amount_due,
          billing_reason: "subscription_cycle",
        },
        created,
      }),
    },
  ];
}
