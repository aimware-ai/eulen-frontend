# The marketing site's Pricing page

status: built 2026-12-21 at the founders' request, from wireframes 04 and 05 and their answers of that day; for their review; on its review address only (`/preview/pricing`, `/ar/preview/pricing`), not yet at `/pricing`
inputs: the founders' answers of 2026-12-21 (§1); `38-site-structure.md` §4–§7, §9 (Q1, Q2, Q4, Q11); wireframes 04 and 05; `22-plans-brief.md` (P1, P3, P7, P9); the app's `src/features/billing/` (`compare.ts`, `messages.ts`, `PlansScreen.tsx`); `eulen-backend`'s `GET /v1/plans` (`eulen/accounts/capabilities.py`), `eulen/billing/departures.py` and `stripe_gateway.py`
unknowns: final copy (`site/src/preview/pricing-words.ts`)
grounding: WCAG 1.3.1, WCAG 1.4.10, WCAG 2.4.3, WCAG 4.1.3

## 1. What the founders decided, 2026-12-21

**Answered by the founders:**
- **Voice:** Eulen's "I" where it speaks. Prices and labels stay plain.
- **Q11, refunds:** the rule as the backend has it (`departures.py`, the founders' decision of 2026-10-22): a cancelled plan runs to the end of the period paid for, isn't charged again, and payments aren't refunded.
- **Q11, currency:** US dollars, the backend's only currency today.
- **Q4, extra credits:** mentioned in one answer, without a price. The app shows the price at the block, before the student pays (`POST /v1/billing/overage`).

**Taken on the agent's recommendation, the founders not having answered within five minutes (to confirm):**
- **Tax:** nothing about it on the page. The backend's checkout doesn't turn on tax calculation (`stripe_gateway.py` has none), so "tax shown before you pay" would be untrue. The founders' first answer assumed it might be on.
- **Idle:** said plainly. The app's own line is "Idle includes one free answer, with the files it reads."
- **The comparison:** exactly the app's rows and words, by one rule (38 §6), not the wireframe's longer list.
- **The period:** yearly first and chosen by default (`default_interval`), monthly one press away, the period kept in the address. Each price is shown "a year" or "a month" with "about … a day" (`daily_equivalent`, a unit conversion).

## 2. The page (`site/src/components/pricing/`)

Everything about the plans comes from `GET /v1/plans` when the page loads (`published.ts`), read by the app's own schema: `publishedPlansSchema` in `src/features/capabilities/api.ts`, added here as a part of `capabilitiesSchema`. Each card's "what it adds" and the comparison come from the app's `comparisonRows`, which now takes `PlanFacts` (the matrix and allowances) instead of the whole `/v1/capabilities`. So the site and the app can't describe a plan differently. Prices, periods, plan names, "Choose {plan}", "Not available monthly right now" and Idle's line are the app's own words (`BILLING_MESSAGES` and the app catalog, under the site's `I18nProvider`). The page's other words are its own.

**The page, in order:**
1. **Head.** "Plans and prices", with a lead in which "Start free" is underlined.
2. **The period and the currency.** The app's segmented Tabs, drawn at once and inert until prices arrive. When only one period is priced, a line names it instead. The currency line reads "Prices are in US dollars".
3. **The four cards**, in the backend's order: Idle, then Plus, Pro and Max. Each card has its name, its price for the period, the daily figure, then its action, so every action stands level. Below that is "Everything in {previous plan}, and:" with the rows where this plan differs from the one before (`cards.ts`, `addsOver`).
   - **Idle** is "Free", with the app's one-free-answer line, and **Start free** goes to sign-up.
   - **Plus** has a Royal Blue edge and the page's one filled action (Q1).
   - **Choose** goes to `sign-up?next=/plans?interval=…` in the period shown.
4. **Under the plans:** the payment line once, then "Have an activation key?", which goes through sign-in to `/activate`, and "Buying for your students?", which goes to Institutions.
5. **The comparison** (`#compare`). A real table with plan columns and row headers; its row of plan names sticks under the header as the page scrolls. Below 720px it becomes one list per row. It is never a sideways scroll box, which would stop that row sticking.
6. **Questions about paying:** cancelling and the student's work, changing plan or period, refunds, a failed payment, reaching a limit, currency, and a plan from a university.
7. **The site's closing band.**

**States (sheet 05)**, announced once through a polite `output`:

| State | What the page shows |
|---|---|
| Loading | Placeholders the size of what replaces them. Idle's card is whole. No Choose. |
| Failed | 503, network error, unreadable answer, or ten seconds with no answer: "Prices can't be shown right now." with Try again (on press only). No prices are kept or guessed. The comparison waits. |
| Offline | The same, said as a connection problem. It tries again by itself when the browser comes back online. |
| Nothing priced | Names and what each plan adds, with no prices, Choose or period switch, and "Paid plans aren't on sale right now. You can still start free." |
| A period missing | "Not available monthly right now." and "See its yearly price", which switches the period. No Choose. |
| No scripting | A line that prices need the page's scripts. |
| Ready | Prices, actions and the comparison. |

## 3. The pen's marks

The page uses the shared pen (`pen-marks/`):

| Mark | Where | When |
|---|---|---|
| Double underline | "Start free" in the lead | As it comes into view |
| Ring | Plus's name, the plan most students can choose | As it comes into view |
| Underline | A plan's price | **Under the pointer anywhere on its card**, or with keyboard focus inside it |

Two additions to the pen came with this page:
- **Late marks.** Marks that arrive after the page opens, as Pricing's do with its prices, are found as they come (a `MutationObserver`). Marks whose element leaves are removed.
- **Enclosing trigger.** A hover mark can listen on an enclosing element (`data-mark-trigger`).

## 4. Found and fixed on the way

- **Double text size at 320px.** At 320px wide with 200% text, About, Institutions and Pricing all scrolled sideways: single words wider than their columns, grid columns sized by their content, and Institutions' plan tiles' minimum width. Each page now breaks a word only when it can't fit (`overflow-wrap: anywhere`), its grids follow the page's width, and the tiles size by their border box. All three are clean at 320 and 390px at 200%, and at 1440px.
- **The comparison's top row.** It was hidden under its own sticky header row, because the table's box scrolled sideways (§2.5).

## 5. Verified, and not

- **Against the real backend:** the local `eulen-backend` stack, now built from `feat/plans-allowance-and-monthly`; Pricing reads `GET /v1/plans` from it on the review server, `127.0.0.1:5180`, which the stack allows (§7). Idle's local windows (1,500 and 300 credits) are the backend's own defaults, which it documents as never Idle's limit; the page no longer shows them (§7, §8).
- **Every state of §2,** in Chromium, by altering the real answer: loading, failed then Try again, offline then back online, nothing priced, Pro priced yearly only with monthly asked in the address, then "See its yearly price".
- **The period:** by pointer and by keyboard (arrow keys, Enter). The address follows it, and Choose carries it (`next=/plans?interval=month`).
- **axe** (WCAG 2.2 AA) in both languages: no violations.
- **Reduced motion:** the marks are there before scrolling.
- **Forced colors:** checked, with Plus's edge drawn thicker.
- **Width:** no sideways scroll at 320, 390 or 768px at 200% text, or at 1440px.
- **Unit tests:** `pricing/cards.test.ts` (plans shown, periods, offers, what each plan adds). The app's billing tests still pass after the `PlanFacts` change.
- **Not verified:** Firefox and WebKit, and the site's end-to-end suite, which doesn't cover review pages. Screen readers and real phones are not owed for the site.

## 6. Open

- **Tax at checkout:** a backend change in `stripe_gateway.py` and Stripe's settings, awaiting the founders.
- **The backend branch** `feat/plans-allowance-and-monthly` (`433f9615`) is local, not pushed: its PR goes first, and the site and app read both fields as optional until it is live.

## 7. Changed by the founders, 2026-12-21 (second round)

- **No bilingual pitch.** "Every plan works in English and Arabic." is gone from the lead. Bilingual support is a baseline, not a feature (`CLAUDE.md` §5, positioning note). Home's Languages section became "From an answer to cards" (`41-site-bridge-and-page.md` §3), its language question became one about using your own course files, and its closing line now ends "about your course". Each change is in both languages, and the structure, enzyme and facts are kept.
- **Per-period figures.**
  - **Yearly:** "About {monthly} a month", from the backend's new `monthly_equivalent` (the yearly price over twelve, half-up to the cent).
  - **Monthly:** "About {daily} a day", as before.
  - **Where:** on Pricing, Home's plans and the app's Plans screen alike.
  - **Older backend:** one without the field shows no per-month line, never one computed here.
- **Idle's basics.** Idle's card lists what it includes ("Idle includes:") from the same comparison rows: one free answer, Quick, Light and Deep thinking, its place when Eulen is busy, flashcards written by you, and the Writer for your documents. "No card needed" sits under "Free".
- **Idle's allowance, as the backend has it.** `eulen-backend` now publishes `allowances` (`windows` for the paid plans, `free_session` for Idle; backend branch `feat/plans-allowance-and-monthly`, commit `433f9615`, decision §32.127). The comparison says Idle's allowance as "One free answer" (§8 merged its two rows into one). Before, Idle's 1,500- and 300-credit windows, which the backend documents as never its limit, read as "3× Plus's allowance" and "6× Plus's web searches".
- **Why plans weren't shown on the review server.** The review ran on `127.0.0.1:5180`, which the local stack's `CORS_ALLOWED_ORIGINS` didn't allow, so Home and Pricing got no plans. The site's development server now has that address of its own (`site/vite.config.ts`, apart from the app's `localhost:5173`), and the stack allows it (`e2e/backend-stack/compose.yaml`).
- **Double text size at 320px:** Home now holds to it too (`overflow-wrap: anywhere` in its two sections, and its answers grid following the page width).

## 8. One usage allowance, as the founders position it (2026-12-21, third round)

- **What changed.** Messages and web searches are one row, "Usage allowance" ("رصيد الاستخدام"), on Pricing's cards and comparison and on the app's Plans screen, which share `comparisonRows`. Neither shows the two separately.
- **The figures:**
  - Plus: "Plus's allowance";
  - Pro: **4×** Plus's;
  - Max: **6×** Plus's;
  - Idle: "One free answer", from the backend's `allowances`.
- **Positioning, not windows.** The multiples are the founders' instructed positioning (`ADVERTISED_ALLOWANCE` in `src/features/billing/compare.ts`), recorded as a founder-instructed exception (`CLAUDE.md` §6). They are not a ratio of the backend's windows, which today give about 2× and 3× for the general pool.
- **Unchanged.** `eulen-backend` is not touched. The app's usage meters (`AllowanceMeters`, `plan.pool.*`), its limits and its limit messages still show the real pools and figures.
- **Removed as dead.** The window-ratio function `allowanceMultiple`, and the catalog's web-search row and value words (`plans.row.webSearches`, `plans.value.searches.*`).
- **Verified:** on the review server in both languages, with ten comparison rows and no web-search row. The unit tests in `billing.test.ts` and `cards.test.ts` pass, and the app's `e2e/app/plans.spec.ts` now expects "4× Plus's allowance". That e2e suite needs the sign-in stack, so CI runs it.

