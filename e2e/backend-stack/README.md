# The real-backend stack

A real `eulen-backend` for the end-to-end tests of the conversation engine, the Chat screen, and plans, usage and billing (`CLAUDE.md` §9, "Real backend"; `FRONTEND_TECH_STACK.md` §3.13). How to run it is in the repository's `README.md` ("Testing against a real backend").

**What runs** (`compose.yaml`, Compose project `eulen-backend-e2e`):

| Service | What it is | Pinned |
|---|---|---|
| `backend-migrate` | `alembic upgrade head`, once, before anything starts (`railway.json` `preDeployCommand`) | the backend image below |
| `backend-api` | the API, `uvicorn eulen.main:create_app --factory` (`Procfile` `api`), on <http://localhost:8000> | the backend image below |
| `backend-worker` | `python -m eulen.worker interactive` (`Procfile` `worker-interactive`): every chat turn runs here | the backend image below |
| `backend-worker-post-turn` | `python -m eulen.worker post_turn` (`Procfile` `worker-post-turn`): processes every Stripe event the webhook stored (`process_stripe_event`), and a turn's post-turn work | the backend image below |
| `backend-worker-ingest` | `python -m eulen.worker long_running` (`Procfile` `worker-long-running`): reads every attachment (`ingest_attachment`) | the backend image below |
| `storage` | VersityGW, an S3-compatible gateway that enforces a bucket's CORS rule as S3 and R2 do, on <http://127.0.0.1:7070>, in the API's network namespace, so the browser and the containers reach the same signed host | `versity/versitygw:v1.11.0` by digest |
| `storage-init` | makes the bucket and puts the attachment bucket's local CORS rule on it (eulen-backend `tools/bucket_cors.py`, PR #155: `PUT` and `GET`, `content-type`, five minutes, from `http://localhost:5173`, `http://localhost:8080` and `http://127.0.0.1:4180`), through the backend's own storage client | the backend image below |
| `backend-db` | Postgres 18 with pgvector | `pgvector/pgvector:pg18` by digest, the image `eulen-backend`'s CI runs |
| `redis` | Redis 8 | `redis:8-alpine` by digest, the image `eulen-backend`'s CI runs |
| `provider` | the scripted model provider (`provider/server.mjs`), on <http://localhost:8090> | `node:26-alpine` by digest |
| `stripe` | the Stripe stand-in (`stripe/server.mjs`): its API on <http://127.0.0.1:12111> (the backend's `STRIPE_API_BASE`, and the tests' control), its payment page inside the network on 12112 | `node:26-alpine` by digest |
| `stripe-edge` | the payment page's `https:` address, <https://localhost:12443>: Caddy terminating TLS with its own local certificate authority, in front of `stripe` | `caddy:2` by digest, as `../auth-server`'s `edge` |
| `auth`, `db`, `mail` | the sign-in stack of `../auth-server` (GoTrue, its Postgres, the mail sink), included unchanged | as pinned there |

- **The backend image** is built from the checkout at `EULEN_BACKEND_DIR` (default `../eulen-backend`, beside this repository), the way Nixpacks installs it: Python 3.13 by digest, uv 0.11.21 (the release `eulen-backend`'s CI pins) by digest, and `uv sync --frozen --no-dev` against its `uv.lock`. **The commit is the checkout's**: `backend-commit.txt` names the one these tests are pinned to, which CI checks out; `up.mjs` names the commit it builds and says when it differs. To test another commit, check it out in the backend repository (or point `EULEN_BACKEND_DIR` at another checkout) and run `up.mjs` again; when the tests should follow it, change `backend-commit.txt` in the same change.
- **The backend runs its `local` profile** (`config/local.py`), where every dependency is optional, configured with what a turn needs: Postgres, Redis, the identity provider (GoTrue's issuer, and its JWKS inside the Compose network), CORS for the test page (`http://127.0.0.1:4180`), the production image of `../auth-server` (`http://localhost:8080`) and `pnpm dev` (`http://localhost:5173`), the inference provider, and Stripe (below). Email, web search and the model gateway (embeddings, reranking) are not configured, and the backend reports each as not configured, as it is designed to; the router is told no retrieval is needed, and a turn runs without them. Post-turn work (titles, memory) runs on `backend-worker-post-turn`, which the stack starts for Stripe's events; the scripted provider refuses its calls (their purposes have no script), so a thread stays "Untitled" here. Without the backend's `ingest` dependency group, attachments of the text, table, notebook and citation types are read; PDF, Word and PowerPoint need that group, and pictures and audio their own engines, none of which is configured. A text file reaches `ready` in well under a second; a picture's bytes under a text file's name fail `type_rejected`.

**The object storage stands in for Cloudflare R2**, which production uses: VersityGW speaks the same S3 API and enforces a bucket's CORS rule the way R2 documents it (a preflight from an unlisted origin is refused; a `PUT` whose length or type differs from the signed ones fails its signature), which is what the browser's upload depends on. Where they differ (VersityGW also sends `Access-Control-Allow-Credentials` and exposes `ETag`), nothing here relies on it. R2 itself is not exercised by these tests.

**The model provider is one of the two test doubles of the backend's own dependencies**, both at the external boundary; Stripe is the other (below). `provider/server.mjs` speaks the OpenAI-compatible HTTP shape `eulen-backend` `eulen/inference/client.py` sends through the `openai` SDK, read from its source:

- `GET /v1/models`: the catalogue the readiness probe reads, with `effort.supported_levels`.
- `POST /v1/chat/completions`, `stream: true` (the student's answer, `X-Eulen-Purpose: chat`): one chunk per token of a known answer (numbered words, `w001 ` to `w060 `), `TOKEN_DELAY_MS` apart (150 by default; `TOKEN_COUNT` 60), then `finish_reason: "stop"`, then the `usage` chunk the backend meters from (`stream_options.include_usage` is required), then `[DONE]`. A stream the backend closes early (a stop) is recorded as closed.
- `POST /v1/chat/completions`, `stream: false`, with a `json_schema` response format (structured calls): answered by `X-Eulen-Purpose`. `router` gets a `RoutingDecision` that needs no retrieval. Any other purpose is refused with a `400` naming it, so a call the backend starts making shows as a failure to script here, never a guess.
- It requires `Authorization: Bearer <PROVIDER_API_KEY>`, a fresh key `up.mjs` writes to `.env` here (ignored by git) on every start.
- `GET /_double/script` and `GET /_double/calls` give the tests the answer and every call received; `POST /_double/hold` `{ match }` holds every answer to a message containing `match` after its first two words, until `POST /_double/release` `{ match }`, so a test can act while an answer runs however slow the browser is. `POST /_double/route` `{ match, decision }` has the router judge every turn whose message contains `match` with `decision` (`is_course_specific`, `deep_research_score`) over the default routing, so a test can have a turn be about a course (`course_context_missing`) or worth deeper research (`deep_research_suggested`).

**A real provider instead.** Set `INFERENCE_API_KEY` in the environment before `up.mjs`; `INFERENCE_BASE_URL`, `INFERENCE_MODEL` and `INFERENCE_PROVIDER` default to the served configuration in `eulen-backend` `eval/economics/calibration.env` (`https://api.deepseek.com`, `deepseek-flash`, `deepseek`). The key passes from your environment to the containers through Compose, and is never written to a file. The model must be one `eulen-backend` has a price for, or it refuses to start. The tests in `e2e/backend` skip themselves against a real provider, whose answers are not known in advance; the stack is then for running the app against.

**Seeds.** None at start. Each test makes a confirmed account through GoTrue's admin API and signs in with a password; the account is provisioned in `eulen-backend` by its first request (`GET /v1/me`), as a student's is. A new account is on Idle, whose free session is one chat turn (`eulen/accounts/credits.py`, §32.110). What a test needs beyond that, it makes through the backend's own code:

- `plan.py` puts an account on a paid plan through `transition`, the function the backend's Stripe webhook calls (a test of a second chat turn). A plans test that needs a Stripe subscription behind the plan buys it instead: a checkout through the API, paid at the stand-in (`e2e/backend/billing.ts` `subscribe`).
- `drain.py` spends an account's 5-hour window of messages through `CreditService.reserve`, the admission every metered action passes, as an attachment being read holds its credits, so its next message is refused `window_exhausted` (the window refills over five hours; a test cannot spend it by talking).
- Institutions and their activation keys come from the backend's operator surface (`POST /internal/v1/admin/institutions`), with requests signed as an operator's tooling signs them (`eulen/security/signed_requests.py`) with the stack's `ADMIN_API_SECRET`.

**Keys.** `../auth-server/keys.mjs` makes GoTrue's signing key, and `up.mjs` the provider's, the Stripe stand-in's secret key and webhook signing secret, and the operator surface's secret, on every start, in `.env` here (ignored by git). Nothing secret is committed.

## Stripe, stood in

`stripe/server.mjs` stands in for Stripe at the backend's boundary (`docs/design/21-plans-usage-billing-architecture.md` §16.3), as the scripted provider does for the model. The backend is configured for it, in its `local` profile: `STRIPE_API_BASE=http://stripe:12111` (G5, eulen-backend PR #159: passed to `stripe.StripeClient` as its API address, refused at startup in production), a fresh `sk_test_…` secret key and `whsec_…` webhook signing secret, the stand-in's price ids for every plan and interval and for extra credits, the three return addresses on the test page's origin (`http://127.0.0.1:4180/billing/return?outcome=completed|cancelled|portal`), a one-second price cache (so a test that takes prices off sale sees it at once), the personal-card fallback switched on, and `ADMIN_API_SECRET`.

**The calls it serves** are exactly the ones `eulen/billing/stripe_gateway.py` makes through the `stripe` SDK (17.1.0, API version `2026-11-18.endive`), form-encoded as the SDK sends them:

| Call | Gateway method |
|---|---|
| `GET /v1/prices/:id` | `_terms` (every price shown or sold) |
| `POST /v1/checkout/sessions`, `subscription`, `payment` and `setup` mode | `checkout_session`, `setup_session` |
| `POST /v1/billing_portal/sessions` | `portal_session` |
| `POST /v1/customers`, `GET /v1/customers/:id`, `POST /v1/customers/:id` | `create_customer`, `default_payment_method`, `adopt_setup` |
| `GET /v1/setup_intents/:id` | `adopt_setup` |
| `GET /v1/payment_intents/:id` with `expand[]=latest_charge.balance_transaction` | `settled_charge` |
| `GET /v1/charges/:id` | `charge_amount_minor` |
| `POST /v1/subscriptions`, `GET /v1/subscriptions`, `POST /v1/subscriptions/:id` | `start_fallback_subscription`, `find_fallback_subscription`, `end_at_period_end` |

Anything else is refused the way Stripe refuses it, and logged: an unknown route is a `404` (`Unrecognized request URL`), an unknown parameter a `400` (`Received unknown parameter`), another `Stripe-Version` a `400`, a missing or wrong secret key a `401`. A call or parameter the backend starts sending is a failure to add here, never a guess. **Idempotency is Stripe's**: a `POST` whose key Stripe has answered gets that answer again, errors included, with `Idempotent-Replayed: true`; the same key with other parameters is an `idempotency_error`; a key whose first request is still running is a `409` (`idempotency_key_in_use`). Every key is recorded with how often it was sent and replayed.

**Its shapes are Stripe's.** `stripe/objects.mjs` builds every object it returns or sends (prices, checkout and portal sessions, customers, cards, setup and payment intents, charges, balance transactions, subscriptions, invoices, lists, events) with every property Stripe's description requires and nothing it does not declare. `node e2e/backend-stack/stripe/check-shapes.mjs` checks each against Stripe's published OpenAPI description (`stripe/openapi`, `latest/openapi.spec3.sdk.json` at the commit of tag `v2603`, whose `info.version` is `2026-11-18.endive`, the version the backend's SDK sends): required properties present, no undeclared ones, types, nullability, enums, expandable fields, nested objects, an event's `data.object` against its own object's schema, and every event type one Stripe sends. It refuses a description of any other version. When the backend's SDK moves, move `SPEC_COMMIT` there and `API_VERSION` in `objects.mjs`, and run it. CI runs it on every pull request (`.github/workflows/real-backend.yml`).

**The payment page.** A checkout's or portal's `url` is the stand-in's own page, at `https://localhost:12443`. The app opens only `https:` payment addresses (`src/features/billing/api.ts`), so the page is served over TLS by `stripe-edge` (Caddy, the image and command `../auth-server`'s `edge` uses, with its own local certificate authority), and the plans tests' browsers accept that authority (`test.use({ ignoreHTTPSErrors: true })` in `e2e/backend/plans.spec.ts`). A real host on `localhost` resolves in every engine on every platform; an intercepted navigation to a host that does not resolve did not load in WebKit on Windows, so the page is never intercepted. Its buttons:

- **Pay** does what Stripe does when a student pays, then sends the browser to `success_url`. A plan: a customer when the session named none, a card, an `active` subscription with the price and the session's `subscription_data.metadata`, and its first invoice, paid; Stripe's events `checkout.session.completed`, `customer.subscription.created` and `invoice.paid`. Extra credits: a payment intent with its card charge and its balance transaction (Stripe's US card fee, 2.9% + 30¢, which the backend's grant is net of); `checkout.session.completed` with `payment_status: paid`. A card for the fallback (**Save card**): a succeeded setup intent with a card on the customer; `checkout.session.completed` with the `setup_intent`, which the backend adopts as the customer's default.
- **Back** sends the browser to `cancel_url`. The session stays `open`, as Stripe leaves it, and is recorded as left.
- **Return**, on the portal's page, sends the browser to `return_url`, and sends the account's planned portal change, if a test set one.

The events are signed as Stripe signs them (`Stripe-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.<body>" with the webhook secret>`), at the moment they are sent, and posted in order to the backend's `/webhooks/stripe`; a delivery the backend does not take with a `2xx` is tried again, three more times, a second or more apart.

**The tests' control** (`/_double/…` on <http://127.0.0.1:12111>, never part of Stripe's API; `e2e/backend/billing.ts` `standIn` drives it), per account (the `eulen_user_id` the backend writes into every object's metadata):

| Request | What it does |
|---|---|
| `POST /_double/accounts/:user` `{ webhookDelayMs, deliver, firstPayment, portalChange }` | how this account's payments go: the events sent `webhookDelayMs` after paying, or held (`deliver: false`); a first payment `paid` (default), `incomplete_then_active` (the subscription is created `incomplete`, then the bank's authentication completes it: `invoice.paid`, `customer.subscription.updated` to `active`, `checkout.session.completed`, after `webhookDelayMs`) or `incomplete_then_expired` (created `incomplete`, and the page says the bank did not confirm it); a portal change `{ price, delayMs }`, sent `delayMs` after the student returns from the portal |
| `POST /_double/deliver` `{ user }` | sends the account's held events, now |
| `POST /_double/events` `{ user, type, status?, price?, delayMs? }` | sends what Stripe announces on a change to the account's latest subscription: `customer.subscription.updated` (a status, such as `incomplete_expired`, or a price), `customer.subscription.deleted` (it ended), `invoice.payment_failed` (a renewal declined, with the subscription's update to `past_due`) |
| `POST /_double/sessions/:id/pay` | what **Pay** does, without a browser (a test's setup) |
| `POST /_double/fail` `{ route, status }` | answers `route` (`"POST /v1/checkout/sessions"`, ids as `:id`) with Stripe's `api_error` at `status`, until `status: null` |
| `POST /_double/prices` `{ mode }` | `sold`, `archived` (every price returned inactive, as Stripe returns an archived one) or `unreachable` (a `500`) |
| `POST /_double/reset` | clears the failures and puts the prices on sale |
| `GET /_double/state?user=…` | the account's sessions (mode, status, the idempotency key that made each, whether the student went Back), subscriptions, customers, every webhook delivery and the backend's answer, held events, and every idempotency key its requests carried |

**What it does not model.** Stripe's own pages (the card form, its authentication, its portal's choices), declines other than a first payment left `incomplete`, proration, renewals on a clock, refunds and disputes, Stripe's retry schedule for webhooks (days), and other event orders (Stripe guarantees none; the backend's handling of any order is eulen-backend's own tests'). These, real latency, and the portal's configuration are what the manual Stripe test-mode pass checks (doc 21 §16.4). Nothing persists across a restart.
