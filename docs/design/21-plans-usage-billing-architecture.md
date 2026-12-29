# Plans, usage and billing: architecture

- **Status:** written 2026-12-07 and **approved by the founders on 2026-12-07**, with every recommendation of §18 adopted for P1–P9 (P5 resolved as (a), since G7 is built with this work), and with the instruction to build it in full: the backend gaps G1, G2 and G4–G7, the fixes D1–D5, the frontend, and its tests. Deploying waits for the founders' separate instruction. It decides addresses, the round trip to the payment page and back, how a purchase is confirmed, state ownership, cache invalidation, entry points, backend gaps and verification. It decides no visual design and no words: those are the plans brief, `22-plans-brief.md`, which is reviewed with this document.
- **Extends:** `19-workspace-architecture.md` (the signed-in workspace: its frame, providers, URL rules and state ownership, which this document follows and does not change) and `03-ia-map.md` (whose address table takes this document's rows when it is built, as it took Chat's).
- **Sources, read for this document:** `eulen-backend` at `42efb48f` (main): `eulen/billing/router.py` (every billing route, the webhook receiver), `eulen/billing/service.py` (`EventProcessor`: which Stripe events move what, `_STRIPE_STATUS`), `eulen/billing/jobs.py` (the event sweeper and its intervals), `eulen/billing/stripe_gateway.py` (`Price.daily_equivalent_usd`, the return addresses), `eulen/billing/catalogue.py` (`offers`), `eulen/accounts/capabilities.py` (`CapabilitiesResponse`, `UsageResponse`, `PlanResponse`), `eulen/accounts/subscriptions.py` (`Tier`, `SubscriptionStatus`, `BillingInterval`, the `subscriptions` row), `eulen/accounts/errors.py` and `eulen/accounts/copy.py` (every billing refusal and its words), `config/base.py` (Stripe and return-address settings), `EULEN_BACKEND_ARCHITECTURE.md` §18.7, §19, line 1993 (§32.110), `EULEN_UX_BLUEPRINT.md` §10. This repository: `src/features/capabilities/`, `src/features/chat/ChatComposer.tsx`, `src/features/conversation/failures.ts`, `src/lib/api/` (`client.ts`, `errors.ts`), `src/lib/auth/redirect.ts`, `src/lib/network/online.ts`, `build-tools/csp.ts`, `e2e/backend-stack/`, `docs/design/19-workspace-architecture.md`, `20-chat.md`, `components/UsageMeter.md`.

## 1. Why, how, what

- **Why.** Idle is "one free session per account … one chat turn, with the files it reads, then the paywall" (backend architecture line 1993, founder decision §32.110). The Chat screen refuses the second turn correctly, but nothing tells the student where to go next: `19-workspace-architecture.md` §14 records that "See plans" and "Add credits" are withheld because they "leads nowhere". Every new account therefore reaches a dead end after its first answer, and every locked control explains a limit it cannot resolve. The backend already sells every plan and sells extra credits (`/v1/billing/*`, `capabilities.plans`); the client reads none of it (`src/features/capabilities/api.ts` parses `tier`, `capabilities` and `reasoning` only).
- **How.** The backend is the only judge of price, plan and permission (`CLAUDE.md` §1.1). The client shows what `GET /v1/capabilities` and `GET /v1/usage` report, sends the student to the payment page the backend opens, and, when they come back, waits for the backend to say the plan or balance changed, within a stated bound, saying honestly what it knows at each moment.
- **What.** Addresses and the payment return routes (§3); where each piece lives (§4); the URL (§5); state ownership (§6); the backend contract (§7); the round trip (§8); confirmation, and the choice of polling over a plan-changed event (§9); outcomes for each flow (§10); usage, balances, paused and institutional plans, the fallback card and activation keys (§11); entry points (§12); cache invalidation and other tabs (§13); the state machine (§14); backend gaps (§15); verification (§16); assumptions (§17); decisions (§18); problems found while writing this (§19); what is essential and what is optional (§20).

## 2. Objects and tasks

| Object | Tasks, most frequent first |
|---|---|
| Plan (the student's own) | see which plan they are on and what it allows; see when it renews or ends; resume a paused plan; manage billing (change plan, update card, cancel) |
| Plan offer (the catalogue) | compare the paid plans; switch between yearly and monthly; choose one and pay |
| Allowance | see what is left in each pool and when it returns; see the free answer's state on Idle |
| Extra credits | buy them at the moment of a block; see the balance when there is one |
| Activation key | redeem one from an institution |
| Fallback card | for a student on an institution's seat: agree that their own card keeps their plan if the seat is not renewed; turn that off |

Comparing and choosing dominate for Idle students; seeing the allowance dominates for paying ones. The comparison is reached from where the need is felt (the composer's block, a locked control); the student's own plan is reached from the account menu (§12).

## 3. Addresses and the route tree

| Address | Purpose | Guard |
|---|---|---|
| `/plans` | **Plans**: the paid plans compared, the yearly or monthly choice, and Choose. For a student already paying, the same comparison with no per-plan buttons and one action under the plans, "Open billing settings" (`already_subscribed` is the backend's rule, §7; `22-plans-brief.md` §5.3) | signed in |
| `/plan` | **Plan and usage**: the student's plan and its state, the allowance, extra credits, billing, the institution's seat and its fallback card, and the activation key | signed in |
| `/billing/return` | **Where the payment pages send the student back.** Never a page anyone stays on: it reads what was being bought (§8.1), refreshes the plan and allowance, and **replaces** its own address with the destination (§8.3), so Back never returns to it | signed in; a session that ended meanwhile goes to `/sign-in?next=/billing/return?…`, which `safeReturnPath` keeps whole, query included (`src/lib/auth/redirect.ts:89-108`) |

Both pages sit inside the workspace frame, like Settings (`_app.settings.tsx`). Neither is in the rail: the rail holds surfaces a student works in (`20-chat.md` §5.1), and a plan is visited rarely. `03-ia-map.md` takes these rows when they are built.

**Route files** (TanStack Router, file-based, each its own chunk, `FRONTEND_TECH_STACK.md` §3.2):

```
_app.plans.tsx            "/plans"  — validates ?interval (§5)
_app.plan.tsx             "/plan"
_app.billing.return.tsx   "/billing/return" — validates ?outcome (§5), then replaces itself
```

**The payment pages' return addresses** are backend configuration, one per environment (`config/base.py:1326-1336`), and an operations task to set (§17, A3):

| Backend setting | Value | Reached when |
|---|---|---|
| `billing_checkout_success_url` | `https://<web origin>/billing/return?outcome=completed` | a checkout finished: a plan bought, extra credits bought, or a fallback card saved (the gateway uses the same pair of addresses for all three: `stripe_gateway.py:604-605`, `701-702`) |
| `billing_checkout_cancel_url` | `https://<web origin>/billing/return?outcome=cancelled` | the student left any of those three pages without finishing |
| `billing_portal_return_url` | `https://<web origin>/billing/return?outcome=portal` | the student came back from managing billing |

One return route for every flow, rather than one per flow, because the backend has one success and one cancel address for three kinds of session. What was being bought is known from the pending purchase this tab wrote before leaving (§8.1), never from the address.

## 4. Where each piece lives

| Piece | Mounted in | Why there |
|---|---|---|
| Capabilities and usage queries | where they are read, from the existing keys (`src/features/capabilities/queries.ts`) | already shared by the rail and the composer (`19-workspace-architecture.md` §4) |
| Seat-fallback query (`GET /v1/billing/seat-fallback`) | `/plan` only | read nowhere else |
| **The purchase follower** (§9): reads the pending purchase, runs the confirmation, announces its outcome | `_app.tsx`'s component, inside `SignedInScope`, beside the conversation engine, lazily loaded only when a pending purchase exists | the confirmation must continue while the student returns to their thread (overage) or moves on (§9.4); `SignedInScope` is keyed by the user id, so switching account drops it. Loading it only when a purchase is pending keeps it out of every first paint (`19-workspace-architecture.md` §4's measured constraint) |
| The other-tab listener (§13.2) | `SignedInScope` | one per tab, a few lines, no chunk of its own |

No new provider. The follower is a component, not a context: nothing reads it except the places that show its state, which read the pending-purchase store (§6).

## 5. What the URL holds

| State | Where | Why |
|---|---|---|
| Yearly or monthly on `/plans` | search param `interval` = `year` or `month`; absent = the backend's `default_interval` | a link to "the monthly prices" is shareable and survives reload; the default stays the backend's (§7.1) |
| The payment page's outcome | search param `outcome` = `completed`, `cancelled` or `portal`, on `/billing/return` only | set by the backend's configured addresses (§3) |
| What is being bought, its key, the baseline to compare against | **never the URL** | the pending purchase (§8.1) |
| An activation key | **never a query string or search param** | it is a bearer credential (`billing/router.py:101-109`): a URL's query is kept in server logs and `Referer`. **Amended 2026-12-10 (`36-institution.md` I4, founders' instruction):** a key link carries the key in the fragment only (`/key#<key>`), which no server and no `Referer` sees; `/key` keeps it in this browser for a day and replaces its own history entry at once, as the study-group invite does (`24-study-groups.md` G1). The key then fills in `/activate` and this page's form; it is never sent without the student's press |

Search params are validated with Zod in the route (`validateSearch`); an unknown value is dropped, as Chat's are (`19-workspace-architecture.md` §5).

## 6. Who owns what

One owner for each piece of state; server data is never copied into Zustand (`FRONTEND_TECH_STACK.md` §3.5).

| State | Owner | Key / store | Written by |
|---|---|---|---|
| The plan, its status, entitlements, every tier's matrix, the priced plans, the default interval, whether paused | TanStack Query | `["capabilities"]` (existing) | `GET /v1/capabilities`; the confirmation's reads (§9) write the same key, so the whole app updates the moment a plan is confirmed |
| Allowance, extra credits, the free answer | TanStack Query | `["usage"]` (existing) | `GET /v1/usage`; each turn's `budget` event (existing); the confirmation's reads for extra credits |
| The fallback card's offer and consent | TanStack Query | `["billing", "seat-fallback"]` | `GET /v1/billing/seat-fallback`; invalidated after consenting or withdrawing |
| **The pending purchase** (§8.1) | a small module over `sessionStorage`, read through `useSyncExternalStore` | `eulen.billing.pending` | the action that leaves for a payment page; cleared by its outcome (§10) |
| The confirmation's phase (fast, patient, stopped) and its failure count | the purchase follower's component state | — | §9 |
| Yearly or monthly | the URL | §5 | the interval control |

**Why `sessionStorage` for the pending purchase.** The payment page is opened in the same tab (§8.2), and a tab's session storage survives navigating to another origin and back (§17, A4, verified in all three engines by §16). It disappears with the tab, which is the right lifetime: a purchase is followed by the tab that started it. It holds no secret: an idempotency key is not a credential, and the record holds no card data, which never reaches Eulen.

## 7. The backend contract

Every rule here is the backend's; the client renders it and never recalculates it (`CLAUDE.md` §1.1).

### 7.1 Reads

| Read | What the client uses | Notes |
|---|---|---|
| `GET /v1/capabilities` | `tier` (entitlements in force), `held_tier` (what a resume restores), `status` (`active`, `past_due`, `paused`, `institutional`, `granted`), `dormant`, `capabilities` (this plan's matrix), `tiers` (every tier's matrix), `plans` (`tier`, `interval`, `amount`, `currency`, `daily_equivalent`), `default_interval`, `limits` (this plan's capacities) | `capabilities.py:171-204`. `plans` is empty when billing is unconfigured or unreachable: "a pricing surface with no prices is a capability that is absent" (`subscriptions.py:686-694`), so the client shows plans as unavailable, never a price of its own. A tier with only one interval sellable lists only that one (`catalogue.py:46-52`). `plans` follows the tier ladder; "the presentation decision — three tiers shown together with Plus visually central — is the client's to make from a stable order" (`catalogue.py:37-40`). `daily_equivalent` is rounded half-up to the cent, "never rounded down into a claim that the plan costs less than it does" (`stripe_gateway.py:127-135`). |
| `GET /v1/usage` | `general` and `web_search` (each `remaining_5h`, `remaining_5d`, `capacity_5h`, `capacity_5d`, `fraction_remaining`, `near`), `overage_credits`, `free_allowance.session_used` | `capabilities.py:207-258`; already read (`src/features/capabilities/api.ts:49-55`). Two pools, never summed (blueprint §10.4). |
| `GET /v1/billing/seat-fallback` | `available`, `consented`, `wording`, `wording_version`, `price` | `billing/router.py:563-592`. `available: false` "is the whole answer — the client shows no switch". The wording and price arrive in the account's language with its digits, so what is agreed to is what the server stores. |

The client's schemas grow to read the fields above. Enums the backend may grow (`tier`, `status`, every matrix value) are read as strings with a default branch, as today (`api.ts:8`).

### 7.2 Writes

| Action | Request | Success | Refusals (code, status), worded by the backend's `message` where it sends one (`failures.ts` pattern), the catalog otherwise |
|---|---|---|---|
| Choose a plan | `POST /v1/billing/checkout` `{ tier, interval }`, `Idempotency-Key` | `{ checkout_url }` | `not_entitled` 403 (Idle chosen); `billing_unavailable` 503 ("Nothing was charged — try again shortly"); `already_subscribed` 409 (a personal plan is in force: change it in billing, "nothing was charged") |
| Buy extra credits | `POST /v1/billing/overage`, `Idempotency-Key` | `{ checkout_url }` | `billing_unavailable` 503; `overage_unavailable` 403 (a lost dispute blocked purchases) |
| Open billing settings | `POST /v1/billing/portal` | `{ portal_url }` | `no_billing_account` 409 ("nothing to manage yet"); `billing_unavailable` 503 |
| Redeem an activation key | `POST /v1/billing/redeem-key` `{ key }` | `{ tier, institution_name, paid_through }` | `activation_key_invalid` 400 (one answer for every cause); `seat_already_held` 409; `already_subscribed` 409 with the redeem wording ("the key hasn't been spent"); `rate_limited` 429 (ten an hour, per address and per account), with no message and no details: only a `Retry-After` header in whole seconds (`errors.py:557-578`), which the browser can read (`eulen/security/headers.py:198-204`). `ApiError` gains `retryAfterSeconds`, read from that header (`client.ts` already reads it to time its own retries) |
| Agree to the fallback card | `POST /v1/billing/seat-fallback` `{ wording_version }` | `{ consented, setup_url }`: a card-saving page when no card is on file | `billing_unavailable` 503; `not_entitled` 403; a superseded wording is refused by validation (`_current_wording`), and the client reads the offer again |
| Turn the fallback card off | `DELETE /v1/billing/seat-fallback` | 204; "always allowed"; a fallback already charging ends at its period end | — |

**Idempotency.** The backend accepts `Idempotency-Key` on checkout and overage and passes it to Stripe, which dedupes natively (`billing/router.py:26-29`, `230`, `318`). The client:
- makes **one new key per action the student starts** (`crypto.randomUUID()`), and reuses it only for the client's own automatic retries of that one request, which `createApiClient` already does for a `POST` carrying a key (`client.ts:472`, `545`). A retry after a timeout therefore returns the same payment page, never a second one.
- never reuses a key for a different plan or interval: Stripe refuses a key reused with different parameters, so changing the choice is a new action with a new key.
- keeps the key in the pending purchase (§8.1), where it is also the **reference** shown if a purchase cannot be confirmed (§9.3): support can find the exact payment request by it.

The portal, redeem and fallback routes take no key. The portal is safe to repeat (a second session is harmless). Redeem and consent are not retried after a network failure or a 5xx (`isRepeatable` is false for a `POST` without a key). The one exception is a `429` whose `Retry-After` is 30 s or less, which the client retries by its existing rule (`client.ts:516-518`, `retry.ts` `MAX_RETRY_AFTER_MS`). That is harmless here: a rate-limited redemption read nothing and claimed nothing (`billing/router.py:398-401`). §11.4 handles redeem's unknown outcome.

**What the client validates.** `checkout_url`, `portal_url` and `setup_url` must parse as absolute `https:` URLs (Zod), or the response is `invalid_response` and nothing is opened. The client does not keep a list of payment hosts: the backend is trusted to name them, and a list would break the day a custom payment domain is configured; the scheme check stops a `javascript:` or `data:` value reaching `location`.

## 8. The round trip

### 8.1 The pending purchase

Written to `sessionStorage` (`eulen.billing.pending`) **after** the backend returns the payment page's address and **immediately before** leaving:

| Field | Meaning |
|---|---|
| `id` | the action's idempotency key (§7.2); for the portal and the fallback card, a fresh UUID used only as the reference |
| `kind` | `subscription`, `overage`, `fallback_card` or `portal` |
| `tier`, `interval` | for `subscription`: what was chosen |
| `userId` | the signed-in account; a record for another account is discarded unread (`SignedInScope` is keyed by user, so the follower never confirms for the wrong person) |
| `from` | the in-app path the student left from, kept through `safeReturnPath` (`redirect.ts:89`) |
| `baseline` | what is compared against on return: `tier`, `held_tier` and `status` before leaving, G2's `account` (period end, set to end, institution), and `overage_credits` as the backend reported it |
| `block` | for `overage`: the refusal the composer's block was showing (`code`, `pool`, `reset_at`, and the draft key it belongs to). The block lives only in the composer's React state (`ChatComposer.tsx:189`, `510-525`), and leaving for the payment page is a full page load, so it is gone on return unless restored from here (§8.3) |
| `startedAt` | when it was written; a record older than 24 hours is discarded (a payment page opened by the backend does not outlive a day) |

Only one purchase is pending per tab; starting another replaces it. Nothing in it is secret, and it is never sent anywhere.

### 8.2 Leaving

1. The student presses Choose, Add credits, Open billing settings, or "Agree and save a card". The button shows its busy state at once (`08-interaction.md`, async button) and ignores further presses.
2. The client sends the request (§7.2). A refusal is shown in place, with the backend's words; nothing is stored and nothing is opened.
3. On success: write the pending purchase, then `location.assign(url)` **in the same tab**. Not a new tab: a new tab would leave this tab's session storage behind, can be blocked as a pop-up, and makes "come back here" ambiguous.
4. The composer's draft survives the trip: drafts persist to `sessionStorage` (`19-workspace-architecture.md` §7), the same tab's storage.

### 8.3 Coming back

`/billing/return` runs once:

1. Validate `outcome`. Invalidate `["capabilities"]`, `["usage"]` and `["billing", "seat-fallback"]` (§13).
2. Read the pending purchase (§8.1). Then **replace** the address with the destination:

| `outcome` | Pending `kind` | Destination | What it shows on arrival |
|---|---|---|---|
| `completed` | `subscription` | `/plan` | the confirmation (§9) in place of the plan's status |
| `completed` | `overage` | `from` (the thread the block was in), else `/plan` | the composer restores its block from the pending purchase's `block` (§8.1), saying credits are being added; the confirmation runs (§9) |
| `completed` | `fallback_card` | `/plan` | the fallback section, re-read (§11.3) |
| `cancelled` | `subscription` | `/plans` | "Payment cancelled. Nothing was charged."; the pending purchase is cleared |
| `cancelled` | `overage` | `from`, else `/plan` | the block restored from `block` as it was, with "Payment cancelled. Nothing was charged." beside it; the words in the composer are where they were; the pending purchase is cleared |
| `cancelled` | `fallback_card` | `/plan` | "No card was saved." The consent stays recorded and charges nothing until a card exists (`billing/router.py:604-606`) |
| `portal` | `portal` | `from`, else `/plan` | nothing at first; the follower watches quietly (§9.3) and says "Your plan is now {plan}" if the plan changes |
| any | **none** (a record for another account, one too old, or a return opened in another tab) | `/plan` | the refreshed plan and nothing else: no claim is made about a purchase this tab did not start |
| an outcome that does not fit the pending `kind` (`completed` or `cancelled` with `portal`; `portal` with any other kind) | any | `/plan` | the refreshed plan and nothing else; the pending record is kept for its own outcome, so a purchase still under way in this tab is still followed (§9.3) |

3. Move focus to the destination's heading (`accessibility-engineering`; the page changed without the student pressing anything on it).

**Cancelled means nothing was charged** for that session: the cancel address is reached only by leaving the payment page without finishing it. The words say "nothing was charged", not "nothing has ever been charged".

### 8.4 Leaving the payment page another way

- **Back from the payment page** returns to the page the student left, often restored from the back-forward cache with its button still busy. On `pageshow` with `persisted`, the busy state resets. The pending purchase stays: the follower makes one read (§9.4); if the plan changed, it says so; otherwise the record expires unseen.
- **The tab is closed during payment.** Nothing to follow in this tab. The next visit reads the plan fresh (the `["capabilities"]` key is read on load); the change appears as the plan itself, without an announcement.
- **The session ended meanwhile.** The return address goes through sign-in and comes back whole (§3). The pending purchase is still in the tab's storage; if the student signs in as another account, it is discarded (§8.1).

## 9. Confirmation

The payment page sends the student back before Eulen knows the outcome. The backend learns it from Stripe's webhook: verified, stored, acknowledged, then processed by a worker (`billing/router.py:3-11`). For a plan, the transition happens on `customer.subscription.created`, not on `checkout.session.completed` (`service.py:609-615`). For extra credits, the grant waits until the charge has settled, and is retried until it has (`service.py:632-642`, `708-712`). If the hand-off to the worker is lost, the sweeper collects the stored event within its five-minute interval (`jobs.py:98-104`). A failing event then retries on a durable schedule of minutes to hours (`jobs.py:115-139`). The client cannot shorten any of that. It can only find out promptly, and say honestly what it knows.

### 9.1 The decision: polling the plan, not a plan-changed event

**Decision (lead; approved by the founders 2026-12-14, D37): poll `GET /v1/capabilities` (or `GET /v1/usage` for credits) on a bounded schedule after a return. Do not add a plan-changed event for this.**

| | Polling the existing reads | A `plan_changed` event on `GET /v1/events` |
|---|---|---|
| Backend change | none | a publish from inside the webhook's transaction, after commit, for every kind of change (plan, status, credits, fallback card) |
| Client change | a timer and two existing reads | the notification stream's client, which does not exist yet (`19-workspace-architecture.md` §4: "built with the first surface that shows one of its events"), opened on every signed-in tab |
| Latency after the backend has applied the change | at most the current interval: 1–10 s in the first minute, 30 s after | about one network round trip |
| When the webhook is late, dropped or failing | identical: both wait on the same processing | identical |
| After a full page load from the payment page | the first read is the answer if processing already finished | the stream replays "everything published since", or everything when no `Last-Event-ID` is sent (`chat/router.py:783-787`), so the client must still compare against the current plan |
| Cost | typically 1–3 reads per purchase; at most 30 scheduled reads (§9.2) | one long-lived connection per tab, all the time |

The event would save a few seconds in the common case and nothing in the failures that matter. Polling needs no backend change and no new connection, and it fails the same way the event would. The deciding factor is that **the confirmation is a short, student-started wait on one page load**, not a standing need. When the notification stream is built for its first real consumer (Council progress, task results, the recap), a `plan_changed` event becomes an additive speed-up for this follower, and polling stays as its fallback. That is listed as optional (§20).

### 9.2 The schedule

Reads start when the destination mounts (§8.3), and count from that moment:

| Phase | Reads | When | Cumulative reads |
|---|---|---|---|
| **Fast** | at 0, 1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 50 and 60 s | the normal path: a webhook processed in seconds | 13 |
| **Patient** | every 30 s from 60 s to 10 min | **only while the page is visible**; hidden pauses it, visible again reads at once | up to 30 scheduled reads (the last at 9:30); each may make up to three attempts under the client's retry rules, and Check again and later loads add one each |
| **Stopped** | none automatically | after 10 min | — |

**Why 10 minutes.** The backend's recovery path for a lost hand-off is the sweeper, every five minutes (`jobs.py:98`). Ten minutes covers one missed hand-off, one sweep and its processing, with margin. Beyond that, the event is failing and retrying on a schedule of minutes to hours (`jobs.py:115-139`), or Stripe itself is retrying delivery. Polling for hours would be a loop dressed up as a schedule, so the follower stops and says what it knows (§9.3).

**Each read** goes through the API client with its usual retry rules (`retry.ts`):
- a transient failure (network, timeout, 5xx) is not an outcome; the schedule continues. After three in a row the state says it can't check right now, and keeps trying.
- offline (`src/lib/network/online.ts`) pauses the schedule; coming back online reads at once.
- `signed_out` hands over to the session lifecycle (`03-ia-map.md` §3); the pending purchase waits in the tab.
- any other `4xx` stops the confirmation with a failure state and the response's reference.

### 9.3 When it counts as confirmed, and what is said meanwhile

| Kind | Confirmed when (read from the backend, compared against `baseline`) | Meanwhile |
|---|---|---|
| `subscription` | `tier` is the chosen tier **and** `status` is `active` or `past_due` | `held_tier` is the chosen tier while `dormant` is true: Stripe created the subscription before the first payment finished (`incomplete` maps to `paused`, `service.py:160-169`). This is still "confirming", never "paused": while a purchase is pending, the confirmation replaces the plan's own status line, so a student who just paid is never told their plan is paused. **If that first payment never completes** (`incomplete_expired`, also `paused`), the backend as written leaves the account dormant on a plan it never had, and `/plan` would then say "Your {plan} plan is paused … Resume", which would be untrue. Gap G6 closes it. **A student on a seat** buying a personal plan whose first payment is `incomplete` is put back on the seat, and the later `active` update is ignored: charged, never moved, never confirmed. Gap G7 closes it, and P5's option (a) waits on it. Both findings come from reading `service.py:959-1016` and `1056-1072`, not from running them. §16.3 scenarios 12 and 13 run them. |
| `overage` | `overage_credits` is greater than `baseline.overage_credits`, compared and never computed | extra credits are offered only at a block (§12), and a blocked student is not spending, so the balance does not drop meanwhile (§17, A10) |
| `fallback_card` | with gap G4: `card_on_file` is true. Without it: not observable, so no confirmation runs, and the section says what was recorded ("You agreed …") and nothing about the card | — |
| `portal` | any difference from `baseline` in `tier`, `status`, or G2's period end or set-to-end; the change was made on the portal, so the student is told what it is now | the same schedule as the others (§9.2), **silently**: no confirming state is shown, because the student may have changed nothing. It ends at the first difference (announced: "Your plan is now {plan}", or the plan's new status line) or at 10 minutes (nothing said, record cleared) |

**States**, worded in `22-plans-brief.md` §9:
1. **Confirming** (fast phase): "Confirming your payment", and that the student can keep using Eulen. Not modal: the page is usable.
2. **Taking longer** (patient phase): it says this is taking longer than usual and that the plan will update here as soon as the payment is confirmed.
3. **Not confirmed yet** (stopped): it says the payment is not confirmed yet, and that if the student was charged, the plan updates as soon as it is. It offers **Check again** (one read per press) and shows the purchase's reference (§7.2) in a secondary position (`CLAUDE.md` §4.3). It never says "failed" and never says "nothing was charged": neither is known.
4. **Can't check right now**: offline (the schedule resumes when the connection returns), or three failed reads while online (the schedule continues). Each has its own words.
5. **Confirmed**: the plan or balance now shown, announced once (polite live region), with the outcome sound under `15-sound.md`. The pending purchase is cleared, and other tabs are told (§13.2).

After **stopped**, the pending purchase stays until it expires (24 h). Every later load of the app in this tab makes one read, and a confirmation found then is announced as in state 5.

### 9.4 The follower keeps going when the student moves on

The follower lives in `_app.tsx` (§4), so leaving `/plan` or returning to the thread does not stop it. A confirmation while the student is elsewhere is a toast ("You're on {plan} now"), and the composer's lock, the reasoning levels and the rail's surfaces update from the same query key. On the thread a block was in, the block restored from the pending purchase (§8.3) lifts on confirmation of credits. If a send was refused before the student left, its words are back in the composer (`19-workspace-architecture.md` §7), ready to send.

## 10. Outcomes, flow by flow

| Flow | Outcome | The student sees | Cache | Pending purchase |
|---|---|---|---|---|
| Choose a plan | refused before leaving (`already_subscribed`, `not_entitled`, `billing_unavailable`) | the backend's words beside the plan's button; for `already_subscribed`, "Open billing settings" | invalidate `["capabilities"]` (the plan was not what this page thought) | not written |
| | network or timeout after the client's retries | "Can't connect", and the button ready again; pressing again is a new action with a new key, since the first may never have reached the backend | — | not written |
| | cancelled on the payment page | "Payment cancelled. Nothing was charged." on `/plans` | refreshed (§8.3) | cleared |
| | completed → confirmed | `/plan` with the new plan; announcement | written by the confirmation | cleared |
| | completed → not confirmed in 10 min | §9.3, state 3 | — | kept until 24 h |
| Buy extra credits | refused (`overage_unavailable`, `billing_unavailable`) | in the composer's block, the backend's words; the block's other information stays | — | not written |
| | cancelled | back in the thread, the words kept, "Nothing was charged" beside the block | refreshed | cleared |
| | completed → confirmed | the block lifts; "Your extra credits are added" | `["usage"]` written | cleared |
| | completed → not confirmed | the block says the credits are not confirmed yet, with Check again and the reference | — | kept |
| Open billing settings | `no_billing_account` | not reachable: the action is shown only where G2's `has_billing_account` is true, so **it is not shown at all until G2 exists**. The backend's words for this refusal say "you're on the free plan" (`copy.py:811-814`), which is untrue for a student on a seat (the portal is offered to them too, `billing/router.py:289-299`), so the interface must never reach it | — | not written |
| | return | the plan as it now is; a change found within 10 minutes is announced (§9.3) | refreshed, then the silent schedule | cleared on a change or at 10 min |
| Redeem a key | success | "You're on {plan} through {institution}, paid through {date}" | invalidate `["capabilities"]`, `["usage"]` | — |
| | refused | the backend's words under the field; the key stays in the field (it was not spent, `billing/router.py:386-389`) | invalidate `["capabilities"]` for `seat_already_held` and `already_subscribed` | — |
| | `rate_limited` | when to try again, from the `Retry-After` header, rounded up to whole minutes, in the interface's digits | — | — |
| | unknown (network after sending) | §11.4 | — | — |
| Fallback card | consent recorded, `setup_url` null (a card is on file) | "Your card will keep {plan} if your seat isn't renewed" | invalidate `["billing", "seat-fallback"]` | not written |
| | consent recorded, `setup_url` present | leave to save a card (§8.2) | — | written (`fallback_card`) |
| | turned off | "Turned off", with what happens to a month already paid (backend: ends at period end, nothing refunded, `billing/router.py:675-678`) | invalidate | — |

## 11. Usage, balances, paused and institutional plans, the fallback card and activation keys

### 11.1 Usage and balances

- **Allowance** on `/plan`: one Usage Meter per pool, each showing both windows (5 hours, 5 days), with `total` = capacity and `used` = capacity − remaining, and no forecast or `startsAt`, because a window refills continuously (`components/UsageMeter.md` §"eulen-backend", line 133). Two pools, never summed. `near` comes from the backend, never from a client threshold.
- **Idle:** the free answer's state from `free_allowance.session_used`, not the windows ("Idle's limit is this, not the windows above", `capabilities.py:256-258`).
- **Extra credits:** `overage_credits` "reported plainly and never used as a prompt" (`capabilities.py:252-254`). Shown on `/plan` only when greater than zero, in units the founders chose (P4, §18). Never offered there: buying is offered only at a block (§12).
- **Out:** a pool's block names its reset from the refusal's `reset_at` (existing, `failures.ts`).

### 11.2 Paused and past due

- **`dormant`** (status `paused`): "paused, resumable on re-upgrade — nothing is lost" (blueprint §10.8). `/plan` says the plan in `held_tier` is paused and that everything is kept, with **Resume {plan}** as its one primary action: a checkout for `held_tier` (checkout does not refuse a paused account, `billing/router.py:239-245`), at the interval held before (gap G2), or the default interval until G2 exists. The comparison on `/plans` marks `held_tier` as the plan to resume.
- **`past_due`**: still entitled ("a card Stripe is still retrying", `subscriptions.py:130-139`). `/plan` says the last payment didn't go through and the plan continues while it is retried, with **Open billing settings** as the primary action, and **Cancel plan** (`?action=cancel`) under Billing settings, because the payment processor's own page offers no cancellation until the bill is paid. No countdown and no threat (`CLAUDE.md` §6.3).

### 11.3 Institutional seats and the fallback card

- **`institutional`**: the plan is the institution's. `/plan` names the plan and the institution, and "paid through {date}" (gap G2: `institution_name` and `current_period_end` are not readable today; `RedeemResponse` carries them once, at redemption).
- **`granted`** (2026-12-29, `56-admin.md`): Eulen's staff gave the plan free, until a day or until they end it (`payer: "grant"`, `interval` null, `current_period_end` the last day or null). `/plan` names the plan, says it is free of charge and until when, and never says it renews. `/plans` sells only what is above it, as for a seat: buying replaces it at once. When it ends the account is on Idle, or back on its seat, with everything it made kept.
- **The fallback card** appears only where `GET /v1/billing/seat-fallback` says `available`. Its words are the server's `wording`, shown whole and unedited, in the account's language with its digits, because the consent is to those exact words (`billing/router.py:186-191`). "Agree and save a card" sends `wording_version`. Turning it off is always offered once consented, and needs no confirmation: it is reversible by agreeing again, and it ends no access (the seat is untouched).
- **Buying a personal plan while on a seat**: the backend allows it (a creation event may take an account off a seat as a standing fallback, `service.py:959-972`; the seat resumes when the personal plan ends, `_resume_seat`). Whether the comparison offers it is P5, decided (§18).

### 11.4 Activation keys

- **Placement:** on `/plan`, behind "Have an activation key?" (one level of disclosure, `CLAUDE.md` §4.2); `/plans` links to it. Also at sign-up and on `/activate` (`36-institution.md` §6), one shared form (`src/features/institution/KeyForm.tsx`); filled in from a key waiting in this browser, never from a query string (§5).
- **Input:** case, spaces, dashes and other separators, and Arabic-Indic digits are normalized as the student types, and the form says what it understood ("Read as …", `36-institution.md` I16); the server normalizes again and alone decides validity ("a key copied out of an email still works", `billing/router.py:140-141`). `dir="ltr"`, `autocomplete="off"`, `spellcheck="false"`, `autocapitalize="characters"`. Empty is refused in place before sending.
- **Never logged:** the request body is excluded from LogTape and Sentry breadcrumbs, as tokens already are (commit `f63e9e4`, "Keep tokens out of the request log"); the build's tests assert it.
- **Unknown outcome:** if the request fails without an answer (network, timeout), it is not retried automatically. Before sending, the client keeps a baseline: G2's `payer`, `institution_name` and `current_period_end`. After the failure it reads `["capabilities"]` again, and the redemption happened **only if** the account is now on an institution's plan that differs from the baseline: a new institution, or a later paid-through date. Status alone is not enough. A student whose seat has run out may redeem another key (`billing/router.py:375-378`) while still showing `institutional` until the seat sweep runs, every 15 minutes (`jobs.py:74`). If it happened, the success state is shown from that read; otherwise the field is ready to try again, and "Your key wasn't used" is said only when that read succeeded (2026-12-10: a failed read used to say it too). A retry that answers `seat_already_held` right after an unknown outcome triggers the same comparison before the refusal is shown, so a student whose first attempt succeeded is never told their key failed.

## 12. Entry points

| Where | When | Action | Leads to |
|---|---|---|---|
| The composer's block (`20-chat.md` §5.6) | `free_allowance_exhausted` | "See plans" | `/plans` |
| | `window_exhausted`, `cost_ceiling_reached` **with** `overage_available` | "Add credits" (its one action, `20-chat.md` §5.6) | the overage checkout (§8.2), returning to this thread |
| | `exceeds_window`: **a failure Banner with an action, not a block** (corrected while building, 2026-12-07). It refuses one action that no window can hold (`errors.py:651-679`), so blocking the whole composer would wrongly stop smaller messages. The Banner keeps today's place (`ChatComposer.tsx`, outside `LIMITS`), and gains one action: "Add credits" with `overage_available`, "See plans" without | "Add credits" or "See plans" | as above, or `/plans` |
| | `window_exhausted`, `cost_ceiling_reached` **without** `overage_available` | "See plans" | `/plans` |
| A locked control (Thinking level, Deep research; C9) | always | "See plans". **Supported by the component but not shown in the app today:** `onSeePlans` is a prop of `src/components/composer-controls/ComposerControls.tsx` (declared at lines 106 and 262, rendered at 154-160 and 344-349) that only tests pass. This step connects it | `/plans` |
| The account menu (`RailParts.tsx:145-153`) | always | "Plan and usage", above Settings | `/plan` |
| Settings | always | a line linking "Plan and usage" | `/plan` |
| `/plan` | Idle / paused / past due / active | See plans / Resume {plan} / Open billing settings / Open billing settings (secondary) | `/plans` / checkout / portal / portal |
| The usage hint (`near`) | a window is near | **none**: it informs and does not sell ("never pre-sold", blueprint §10.5) | — |
| The backend's billing emails (`components/AuthEmail.md` §7: seat ending, and others under the `billing` category) | when sent | their button, today the home page (`AuthEmail.md` line 200) | `/plan`, once it exists (D3) |

No upgrade prompt exists anywhere else: "the limit-exhaustion moment already is that trigger; no separate, manufactured upgrade prompt" (blueprint §10.7; backend §19.4). No prompt at sign-up, none on a timer.

## 13. Cache invalidation

### 13.1 This tab

| Event | Invalidate | Why |
|---|---|---|
| Any arrival at `/billing/return` | `["capabilities"]`, `["usage"]`, `["billing", "seat-fallback"]` | whatever happened on the payment page, these may have changed |
| A confirmation's reads | written directly (`fetchQuery` on the same keys) | the whole app moves at once |
| Confirmed plan | `["usage"]` too | a plan's capacities differ (`limits`) |
| Redeem success; a redeem's unknown outcome | `["capabilities"]`, `["usage"]` | §11.4 |
| A refusal that shows this page's plan was stale: `not_entitled`, `free_allowance_exhausted`, `already_subscribed`, `no_billing_account`, `seat_already_held` | `["capabilities"]` | the plan changed elsewhere (another tab, another device, an operator) |
| Consent given or withdrawn | `["billing", "seat-fallback"]` | — |
| A turn's `budget` event, a turn's end | `["usage"]` | existing (`19-workspace-architecture.md` §8) |

`["capabilities"]` keeps its ten-minute `staleTime` (`queries.ts:12`): plans change only through the events above. While a purchase is pending, the follower's own reads replace staleness.

### 13.2 Other tabs

On a confirmed change, the follower writes a timestamp to `localStorage` (`eulen.billing.changed`); every other tab of the origin hears the `storage` event and invalidates `["capabilities"]` and `["usage"]`. This is the pattern the interface's preferences already use across tabs (`src/lib/i18n/preference.ts:106`, `src/lib/motion/preference.ts:75`). The value carries no account data. A tab of another account just reads its own plan again.

## 14. The state machine, by surface

Every state, in English and Arabic, both directions, with its words, is in `22-plans-brief.md` §9. The architecture's states:

| Surface | States |
|---|---|
| `/plans` | loading; loaded, by the student's plan: Idle with the free answer unused or used, paused (the held plan marked to resume), paying (no per-plan buttons; one "Open billing settings" under the plans), institutional or given free (by P5); a plan offered in only one interval; no plans for sale (`plans` empty); failed to load (Try again, reference); offline; leaving (the chosen plan's button busy); refused before leaving |
| `/plan` | loading; Idle (unused, used); active (monthly or yearly, renewing or ending: gap G2); past due; paused; institutional (with or without the fallback offer; consented or not); given free (with or without a last day); confirming / taking longer / not confirmed yet / can't check / confirmed (§9.3); failed; offline |
| Allowance | within; near; out (with its reset); web search out while messages are not; extra credits shown or not |
| Activation key | closed; open and empty; submitting; refused (each code); rate limited; succeeded; unknown outcome resolved |
| Fallback card | not offered (nothing shown); offered; agreeing; leaving to save a card; agreed; turning off; turned off; refused |
| Composer block (existing) | plus: restored after the return (§8.3); adding credits (confirming); taking longer; credits not confirmed yet; nothing was charged; `exceeds_window`'s Banner with its action (§12) |
| `/billing/return` | one transient state ("Coming back to Eulen", for the moment before it replaces itself) |

## 15. Backend gaps

Each is made by a subagent in `eulen-backend` under `CLAUDE.md` §1.3, reviewed and approved by the lead, **only after the founders approve this document**. All are additive for existing clients.

| # | Gap | Found at | Proposed change | Needed for | Essential? |
|---|---|---|---|---|---|
| G1 | **What separates the paid plans is not published.** In the matrix, Plus and Pro are identical: every reasoning level, priority admission, deep research `limited` (`entitlements.py:171-195`). What differs is their allowance, and how many deep research runs `limited` means: 1 per rolling 5 days on Plus and 2 on Pro, held in configuration (`config/base.py:1947`, `1965`; `deep_research.py:246-250`) and published nowhere. `limits` gives only this account's capacities. Without G1 the comparison would show Plus and Pro as the same plan at two prices, or say "Limited" with nothing a student can picture (`CLAUDE.md` §4.2, Claims). | `capabilities.py:193-195`; `_matrix`; `deep_research_run_cap` | beside `tiers`: `tier_limits: dict[Tier, tuple[PoolLimits, ...]]` and `deep_research_runs_per_5d: dict[Tier, int \| None]` (null where `none` or `full`), both read from the configuration that enforces them. A typical cost per message is **already published**: `costs[]` gives `typical_credits` for each reasoning level (`capabilities.py:87-114`, `372-410`). What P3's option (b) would still need is a basis a student can picture, not a new number | `/plans` comparison | **yes** |
| G2 | **The account's billing facts.** The client cannot read the interval, the period end, whether a card plan is set to end, the institution's name, or whether a billing account exists. "Renews on 5 March" could be false: a cancellation in the portal keeps `active` until the period ends, and `cancel_at_period_end` is not stored (its only read is `service.py:1047`, in `_reopen_departure`). | `CapabilitiesResponse`; `subscriptions` row (`billing_interval`, `current_period_end`, `stripe_customer_id`, `institution_seat_id`) | `account: { interval, current_period_end, ends_at_period_end, payer: "card" \| "institution" \| "none", institution_name, has_billing_account }` on `GET /v1/capabilities`; `ends_at_period_end` needs one nullable column written from `customer.subscription.updated` (a migration) | `/plan` status lines; showing Open billing settings only where it works; Resume at the held interval | **yes** |
| G3 | **The extra credits' price.** Nothing publishes what a pack costs before the student leaves for the payment page, unlike deep research, whose cost is named before the student commits (blueprint §10.3). | `buy_overage` (`billing/router.py:314-358`); `gateway.overage_price_id` | `overage: { amount, currency } \| null` on `GET /v1/capabilities` | the block's "Add credits" can name the price | recommended; not blocking (the payment page shows the price before any charge) |
| G4 | **Whether a card is on file** for the fallback. | `SeatFallbackResponse` (`billing/router.py:171-195`) | `card_on_file: bool` | confirming a saved card (§9.3); saying "Save a card" or "Your card is saved" truthfully | **yes**, for the fallback card |
| G6 | **A first payment that never completes leaves a plan the student never had.** A `customer.subscription.created` arriving `incomplete` maps to `paused` (`service.py:160-169`), and `_subscription_changed` still records the chosen tier with status `paused` (`service.py:993-1024`). If the payment then expires (`incomplete_expired`), the account is dormant on that tier: the interface would offer to "resume" a plan that never started (`CLAUDE.md` §6.3). From reading code, not run. | `service.py:930-1024` | **lead's recommendation:** a creation that is not yet entitled, on an account with no live plan, records the Stripe identifiers but no tier or status; the `updated` event that makes it `active` records the transition as `CHECKOUT`. Alternative: G2 says whether a paused plan was ever active, and the interface hides "paused" when it was not. The first fixes the data, the second only its display | `/plan` telling the truth after a failed first payment | **yes** |
| G7 | **A seat holder's personal plan can be charged and never applied.** For an account on a seat, a creation arriving `incomplete` (`paused`) puts the account back on the seat (`_resume_seat`, `service.py:990-991`, `1056-1072`). The later `active` update is ignored because the account is `institutional` and the event is not a creation (`service.py:959-972`). From reading code, not run. | `service.py:959-1001` | the same rule as G6, so an unentitled creation does not trigger `_resume_seat`, and the first entitled event for that subscription applies | a seat holder buying a personal plan (P5's option (a)); without it, P5 must be (c) | **yes**, if P5 is (a) |
| G5 | **A test-only Stripe address.** The gateway builds `stripe.StripeClient(secret_key)` with Stripe's own addresses (`stripe_gateway.py:321`), so no stand-in can be put at the boundary. | `stripe_gateway.py:321`; `config/base.py:1026-1053` | `stripe_api_base: str \| None`, passed as the client's API base; **refused at startup outside the test profile** | §16.3 | **yes**, for verification |

**Not asked for:** a `plan_changed` event (§9.1), a checkout-status read (polling the plan answers the only question the student has), a pre-upgrade prompt endpoint (the backend refuses to have one, §19.4).

## 16. Verification

### 16.1 Unit (Vitest)

The pending-purchase store: write, read, expiry, another account's record discarded. The return route's mapping table (§8.3), every row. The confirmation schedule on fake timers: every read time, pausing when hidden and offline, resuming, the three-failure state, the 10-minute stop, Check again, the 24-hour expiry. URL validation (`https:` only). Comparing decimal strings without arithmetic. Every refusal code to its words, the backend's message preferred. Entitlement values with no words (an enum the backend grew) leave their row out, logged once. Prices, daily equivalents and dates in both locales and digit systems. The activation key absent from every log record.

### 16.2 The interface's states (Playwright, the app configuration)

Every state of §14 with mocked responses, through the full `visual-qa` matrix in CI (`CLAUDE.md` §9): viewports, light and dark, increased contrast, forced colors, reduced motion, large text, RTL, Chromium, Firefox and WebKit. Plus the same-tab round trip in WebKit and Firefox specifically: session storage surviving a cross-origin navigation and back (A4).

### 16.3 Against the real backend, with Stripe stood in at its boundary (CI)

Like the model provider (`19-workspace-architecture.md` §13), Stripe is the one test double, at the external boundary, in `e2e/backend-stack/`:

- **The stand-in** (`e2e/backend-stack/stripe/server.mjs`) speaks exactly the Stripe API calls `StripeGateway` makes (`stripe_gateway.py`, enumerated method by method when it is built). These include retrieving prices; creating checkout, portal and setup sessions; creating and updating customers; reading the default payment method; retrieving a setup intent (`adopt_setup`, `stripe_gateway.py:715-740`); reading payment intents with their settled charge; and updating a subscription (ending a fallback, `stripe_gateway.py:856`). Anything else is refused loudly, as the scripted provider does. Its response shapes are checked against Stripe's published OpenAPI description, pinned to the API version the backend's SDK sends, so the stand-in cannot drift into shapes Stripe never returns.
- **Its payment page** is a minimal page at the address it returns. "Pay" signs the events Stripe would send (`checkout.session.completed`, `customer.subscription.created`, `invoice.paid`, and for credits, the session with `payment_status: paid`), with the stack's webhook secret and Stripe's signature scheme. It posts them to the backend's `/webhooks/stripe` after a **configurable delay, or never**, then redirects to `success_url`. "Back" redirects to `cancel_url`.
- **It records every idempotency key** it receives, so a test can assert one session per key.
- **Needs** G5, and the backend pin (`e2e/backend-stack/backend-commit.txt`) moved to a commit that has G1, G2, G4–G7 (§19, D2).

Scenarios, each in Chromium, Firefox and WebKit:
1. An Idle student's second turn is refused, "See plans", Plus yearly chosen, paid: `/plan` confirms within the fast phase; the composer unlocks with the words still in it.
2. The same with the webhook delayed 20 s: the confirmation reaches "taking longer", then confirmed.
3. The webhook never sent: the page's clock (Playwright `clock`) is moved past 10 minutes: "not confirmed yet" with the reference equal to the key the stand-in recorded. Sending the webhook then and pressing Check again confirms.
4. Cancelled on the payment page: "Nothing was charged"; the stand-in shows no completed session; the plan is unchanged.
5. A double press and a retry after a dropped response (`e2e/backend/api-link.mjs` cuts the link): one session at the stand-in.
6. A paid student blocked by `window_exhausted` with overage on: Add credits, paid, back in the thread. The block is restored after the full page load, and lifts when `overage_credits` rises.
7. Open billing settings: back from the portal; the stand-in sends a downgrade (`customer.subscription.updated`) 5 s after the return. The silent schedule finds it and announces it, and another tab's plan updates through the `storage` event.
8. `already_subscribed`, `no_billing_account`, `billing_unavailable` (the stand-in answers 5xx), and no plans for sale (prices withheld).
9. Paused (`customer.subscription.updated` with `status: canceled`): Resume, paid, confirmed. Past due (`invoice.payment_failed`, status `past_due`): still entitled, Open billing settings.
10. An activation key, seeded through the backend's own institution tooling (the operator endpoint outside `/v1`): redeemed; each refusal; rate limited; the unknown outcome of §11.4 with the link cut after sending.
11. The fallback card: offered, agreed, card saved at the stand-in's setup page, `card_on_file` true; turned off.
12. A first payment that never completes (`created` as `incomplete`, then `incomplete_expired`): with G6, the plan stays as it was and `/plan` never says "paused"; without G6, this scenario reproduces the defect.
13. A seat holder buys a personal plan whose first payment is `incomplete`, then `active`: with G7, the personal plan applies and confirms; without G7, this scenario reproduces the defect.

### 16.4 Stripe test mode (before release, and after any Stripe API version change)

The same stack with Stripe's own test environment in place of the stand-in. The keys come from the shell and are never committed. Webhooks are forwarded with the Stripe CLI (`stripe listen --forward-to`), and the payment pages are completed **by a person**, following a written checklist kept beside the stack's README (§17, A8). Cards: `4242 4242 4242 4242` (succeeds), `4000 0025 0000 3155` (asks for authentication), `4000 0000 0000 0002` (declined). Renewals and a failed renewal use Stripe's test clocks. It proves what the stand-in can't: real response shapes, real redirect behavior, the portal's configuration (A2), and real webhook latency, which is recorded so §9.2's schedule is checked against a measurement and not only against the code.

### 16.5 Budgets

`/plans`, `/plan` and `/billing/return` are their own chunks. `/sign-in`'s initial JavaScript (`pnpm size`) and the Lighthouse budgets must be unchanged (`FRONTEND_TECH_STACK.md` §8.1). The follower loads only when a purchase is pending.

## 17. Assumptions

Each is checked by the step named, or stays an assumption in this document.

| # | Assumption | Checked by |
|---|---|---|
| A1 | Stripe Checkout offers only immediate methods (cards, wallets). If bank debits were enabled, a plan could take days to confirm; §9's "not confirmed yet" stays honest, but that would be a slow path for many students | Stripe dashboard configuration; operations |
| A2 | The billing portal is configured to switch between the configured prices, update cards and cancel. Otherwise `already_subscribed`'s "change your plan from billing" leads nowhere | §16.4; operations |
| A3 | Each environment's backend has the three return addresses of §3 set to that environment's web origin | operations, with deployment |
| A4 | Session storage survives the same-tab round trip to the payment page in Chromium, Firefox and WebKit (it is per tab and per origin, and lives across navigations) | §16.2 |
| A5 | The backend processes a webhook within seconds on its fast path. This rests on the code, not a measurement: hosted latency is unmeasured | §16.4 records it |
| A6 | Plan names stay in Latin script in Arabic text ("خطة Plus"), isolated | founder decision P8 |
| A7 | Plans and credits are priced in US dollars. Credits are not sold unless the price is a one-off dollar charge (`can_sell_overage`, `billing/router.py:338-340`); a paid checkout in another currency would fail its grant during processing (`service.py:704-707`). The client formats whatever `currency` it is given | §7.1 |
| A8 | Stripe's guidance discourages driving its hosted pages from automated browser tests, so test mode is a manual pass. I haven't checked the current wording of that guidance | before §16.4's checklist is written |
| A9 | Stripe sends the student to `success_url` only once the session is complete | §16.4 |
| A10 | A student blocked on a pool does not spend extra credits while away paying, so a rise in `overage_credits` means the purchase arrived | §16.3 scenario 6 |

## 18. Decisions

**Lead decisions** (approved by the founders 2026-12-14, D37): polling over a plan-changed event, with the schedule and bound of §9; one return route dispatching by the pending purchase (§3, §8); the pending purchase in session storage (§6); the same tab (§8.2); `https:`-only validation of payment addresses (§7.2); a new key per action, kept as the reference (§7.2); no activation key in a URL (§5); the follower in `_app.tsx`, lazily loaded (§4); other tabs told through `storage` events (§13.2); `/plans` and `/plan` outside the rail (§3); no confirmation dialog for turning the fallback card off (§11.3).

**Founder decisions** (decided 2026-12-07: each recommendation below adopted; the brief, `22-plans-brief.md` §11, carries each one's options and consequences):

| # | Question | Recommendation |
|---|---|---|
| P1 | **"Plus in the middle" with three paid plans.** The blueprint's rule was written for Idle, Plus and Pro, where Plus was the middle one. Now the paid plans are Plus, Pro and Max, and in ladder order Pro is in the middle. | Ladder order (Plus, Pro, Max), with Plus as the one emphasized plan: the filled Card, the primary button and the first place in reading order (`22-plans-brief.md` §4.1). Not reordered. |
| P2 | Two addresses (`/plans` to compare, `/plan` for the student's own) or a section of Settings | two addresses, as §3 |
| P3 | How the difference in allowance is stated (needs G1) | relative to Plus, in whole multiples rounded down ("3× Plus's allowance") |
| P4 | The unit extra credits are shown in | "credits", the same word the purchase uses, with the number |
| P5 | Whether a student on an institution's seat is offered personal plans | only plans above the seat's, with the line that the seat resumes when the plan ends, **once G7 is fixed**; until then, none |
| P6 | Whether the comparison lists capabilities the web app has not built yet (Council, the Dashboard, the Writer, tasks, the weekly recap) | list only what the student can use today; add each row when its surface ships. Council and Tasks rows added 2026-12-09 with their surfaces (`30-council-and-tasks.md` §7.4); Dashboard and Weekly recap rows added 2026-12-10 with the Dashboard (`33-dashboard.md` §5, D16); the Writer's row 2026-12-10 (`31-writer-architecture.md` §12: documents on every plan, spreadsheets and slides where `writer` is past `document`, suggestions where `writer_drafting`) |
| P7 | A yearly-savings line | none: the daily equivalent only, a unit conversion and not a discount framing (blueprint §10.1) |
| P8 | Plan names in Arabic | Latin script, isolated (A6) |
| P9 | Whether the deep research row ships with G1's runs per 5 days, or is left out until it can say something a student can picture | ship with G1 |

## 19. Problems found while writing this

These are escalated, not fixed: the founders' instruction for this work is that no code changes before approval (`CLAUDE.md` §8.1).

| # | Problem | Where | Proposed fix |
|---|---|---|---|
| D1 | **The free answer's words imply it comes back.** "You’ve used your free allowance for now." and "استنفدت رصيدك المجاني حاليًا." Idle's free session is one per account and never resets (§32.110), so "for now" and "حاليًا" are untrue (`CLAUDE.md` §6.3). They are reachable: a queued turn refused when its time comes carries no backend message (`failures.ts:12-16`). | `src/lib/i18n/messages.ts:85`, `:638` | "You’ve used your free answer." / "استخدمت إجابتك المجانية." with "See plans"; a low-risk change, made with this work or before it if the founders prefer |
| D2 | **The real-backend stack is pinned behind the backend it is claimed against.** The pin is `a0b95e2a` (eulen-backend #154). Backend `main` (`42efb48f` when this was written; `244a3753` at review, with no change under `eulen/` or `config/` between them) adds #155 (the bucket's CORS rule) and #156 (a thread's research runs on its read). The Chat build relies on both (`19-workspace-architecture.md` §12, §14). I haven't checked which of Chat's real-backend claims ran against the older pin. | `e2e/backend-stack/backend-commit.txt` | move the pin to `main` and run `pnpm test:backend`; billing verification moves it again for G1, G2 and G4–G7 |
| D3 | **One place, named the same everywhere.** The backend's refusals (`copy.py:820-823`, `860-868`) and the founder-approved notification emails (`components/AuthEmail.md` §7, lines 162-166) send the student to "billing settings" / "إعدادات الفوترة". The interface has no place by that name yet, and the emails' button leads to the home page until "the client serves those routes" (`AuthEmail.md` line 200). | `eulen/accounts/copy.py`; `AuthEmail.md` §7 | the interface adopts the approved words rather than changing them: the action that opens the portal is "Open billing settings" / "فتح إعدادات الفوترة", and the `/plan` section holding it is "Billing settings" / "إعدادات الفوترة" (`22-plans-brief.md` §10). The backend's billing emails link to `<client origin>/plan` once it exists (one line in the backend change carrying G2) |

| D4 | **A limit's reset is shown as a time with no day.** The composer's block formats `reset_at` with `formatTime` only (`ChatComposer.tsx:518-520`). The 5-day window's reset can be days away, so "You can go on at 4:20 PM" can name the wrong day (`CLAUDE.md` §6.3). Found by reading code; not run. | `src/features/chat/ChatComposer.tsx:518-520` | the time alone when the reset is today; the day and time otherwise (`22-plans-brief.md` §9, `{time}`) |
| D5 | **Three Arabic words for the allowance and the credits.** The app's catalog calls the allowance «رصيد» (`messages.ts:641`). The approved emails call it «حصة» (`AuthEmail.md` line 159). The backend calls bought credits «أرصدة إضافية» (`copy.py:425`). | as named | the brief adopts «رصيد» for the allowance and «أرصدة إضافية» for bought credits (`22-plans-brief.md` §10); the founders decided on 2026-12-14 (D37) that the emails say «رصيد»; checked the same day, they already do: eulen-backend changed its email copy on 2026-12-07 (796eea9f, "call the allowance رصيد"), and no «حصة» is left in it |

## 20. Essential and optional

**Essential**, because without it a student cannot get past the first answer, or the interface would say something untrue:
- §3–§14 as written.
- G1, G2, G4, G5 and G6; G7 if P5 is (a).
- D1–D5.
- The verification of §16.1–§16.3, and §16.4 before release.
- Operations: the return addresses (A3) and the portal's configuration (A2).

**Optional**, and not part of this step:
- A `plan_changed` event on the notification stream, as a speed-up once that stream exists (§9.1).
- G3, the extra credits' price before leaving.
- A usage history (a backend enhancement; `components/UsageMeter.md` line 133).
- Comparison rows for surfaces not yet built (P6): none now. Council and Tasks have theirs (`30-council-and-tasks.md` §7.4), the Dashboard and the weekly recap theirs (`33-dashboard.md` §5), and the Writer its own (`31-writer-architecture.md` §12), spreadsheets and slides included since their editors shipped.
- Institutional purchasing, which is sales-led by the backend's decision (`billing/router.py:21-24`).

## 21. As built (2026-12-07)

Built at the founders' instruction of 2026-12-07, in `src/features/billing/`, with the composer, the account menu and Settings wired to it. What the build settled that this document left open, and what it corrected, as lead decisions (approved by the founders 2026-12-14, D37):

- **The plans pages carry their own words.** The 88 strings only Plans and Plan and usage show are in `src/features/billing/messages.ts`, merged over the app's catalog by `BillingI18n`, as the design playground adds its own (`src/preview/messages.ts`). The words the rest of the app shows about billing stay in the app's catalog: the composer's block, the follower's toasts, the bar's headings, the plan names. Measured reason: with every string in the app's catalog, the first signed-in page's JavaScript was 343 kB against its 340 kB budget (`FRONTEND_TECH_STACK.md` §8.1 D; `main` was 330.9 kB). It is now 339.6 kB. The budget has since been raised to 400 kB (founder decision, 2026-12-08, `FRONTEND_TECH_STACK.md` §8.1 D).
- **One module for the state the first page reads.** The pending purchase, the follower's state, the return's notice and restored block, the busy button and the other-tab signal are one module (`state.ts`), for the same budget: one small chunk rather than five. The code that leaves for a payment page (`leave.ts`) loads when "Add credits" is pressed, not with the composer.
- **The schedule's count.** 30 scheduled reads at most (13 fast, the last at 60 s; 17 patient, the last at 9:30), not 31 as §9.1 first said; corrected there.
- **`exceeds_window` keeps its Banner** and gains its action (§12), rather than becoming a composer-wide block: it refuses one action.
- **The capabilities read tolerates the new fields' absence.** `tier_limits`, `deep_research_runs_per_5d` and `account` (G1, G2) read as absent from a backend that does not publish them yet, so the rail and the composer never fail on the order two deployments land in. The plans pages then leave out what they cannot say, never guessing (P9: no "Limited" without its number). The fields the backend already publishes (`held_tier`, `status`, `dormant`, `tiers`, `plans`, `default_interval`) are required, and the app tests' stand-in answers them as the backend does (`e2e/app/stack.ts`).
- **Return notices are in place.** "Payment cancelled. Nothing was charged." is a Banner on the destination, closed by the student, or beside the composer's restored block in a thread.

**Verified** (commands and results in PR #63):
- Unit: `src/features/billing/billing.test.ts` covers the schedule, decimal comparison, confirmation per kind, the pending record, the return's table (every row), the comparison's rows in both languages, standing, refusal words, reset times (D4) and the block hand-off. The plans catalog's own test is `messages.test.ts`.
- The app against the real sign-in stack, in Chromium, Firefox and WebKit (`e2e/app/plans.spec.ts`, 27 tests):
  - Idle to Plus yearly, through a stand-in payment page and back, confirmed after a delayed change; the idempotency key sent; Back not landing on the return;
  - a cancelled payment;
  - a refusal in the backend's words;
  - a paying student sent to billing settings;
  - a locked control leading to Plans;
  - axe on both pages in English and Arabic, light and dark, with Arabic-Indic prices.

  The pending purchase survived the same-tab trip in all three engines (A4).

**Against the real backend, with Stripe stood in (§16.3), as built.**
- **The stand-in:** `e2e/backend-stack/stripe/` serves exactly the calls `StripeGateway` makes, in Stripe's error format for anything else. It replays idempotency keys as Stripe does, and its response shapes are checked in CI against Stripe's OpenAPI description at the API version the backend's SDK sends.
- **Its payment page:** served over `https://localhost:12443` by a TLS edge, so every engine resolves it. It signs and delivers the events in order, with delay, holding, a first payment that needs authenticating or never completes, and planned portal changes. Its control endpoints and limits are in `e2e/backend-stack/README.md`.
- **The pin** moved to eulen-backend `083368e8` (PR #159), which also settles D2.

**All 13 scenarios run in Chromium, Firefox and WebKit** (`e2e/backend/plans.spec.ts`). Deviations from §16.3:
- **Scenario 2** moves the page's clock past the fast phase, since a 20 s delay falls inside it.
- **Scenario 9** pauses through `customer.subscription.deleted`, which is how Stripe reports a subscription ending. §16.4's test-mode pass confirms that.
- **Scenario 12** sends the expiry seconds after the creation, not Stripe's day.

**What these tests found, and fixed:**
- **8e (app):** the `already_subscribed` refusal disappeared once the page drew the paying layout. It now stays above the plans.
- **10e (app):** a `seat_already_held` was read as success even with no lost answer. §11.4's rule is now applied exactly.
- **A backend race:** two events for an account with no `subscriptions` row could be processed together, since `resolve(..., for_update=True)` locks nothing then. That let G6 happen again under concurrency. It is fixed in eulen-backend PR #159 (`083368e8`): each account's events are applied one at a time, under a lock on the account's own row. A test that forces the interleaving fails before the fix and passes after, and the stack is pinned to that commit.
