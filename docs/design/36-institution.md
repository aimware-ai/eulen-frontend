# Institutions: design brief and architecture

- **Status:** written and built on 2026-12-10 under the founders' instruction to deliver the Institutions domain (audit area #18) end to end. Building a new surface without a separately approved brief departs from `CLAUDE.md` §4.1; the instruction to deliver is the approval to build (`CLAUDE.md` §2, named once here). Decisions I1–I17 were lead decisions, approved by the founders 2026-12-14 (D37), the founders keeping a key's one redirect to `/activate` (I5). **Amended 2026-12-12** to implement the founders' decisions of that day on the four questions §13 put to them: what the admin sees stays as built, the key link stays, an export is built (B6, I18–I21), and admins ask for help at one support address (I22); the use counted on a seat was also narrowed to what the seat actually paid for (B5, I12). §13 records what they decided.
- **Extends:** `03-ia-map.md` (three addresses), `18-sign-in.md` (sign-up takes a key), `21-plans-usage-billing-architecture.md` §5 and §11.4 (the activation key; I4 amends "never the URL"), `22-plans-brief.md` §5.5 (the key's words, now shared), `24-study-groups.md` G1 (the fragment link this reuses).
- **Sources, read for this document:** `eulen-backend` at `152b69e7` (and, for the amendment of 2026-12-12, `feat/institution-2` at `39dafbde`, PR #187):
  - code: `eulen/accounts/institution_admin.py` (the admin's two reads and their privacy rules), `eulen/accounts/institutions.py` (seats, keys, `normalise_key`, `redeem`, `lapse`, `renew`, `held_seat`), `eulen/billing/router.py` (`redeem-key`, its rate limits and refusals, `seat-fallback`), `eulen/billing/admin.py` (the signed operator surface: provision, quote, read, lapse, renew), `eulen/accounts/router.py` and `schemas.py` (`GET /v1/me`), `eulen/accounts/metering.py` (`CreditLedgerEntry`), `eulen/accounts/errors.py`;
  - documents: `EULEN_UX_BLUEPRINT.md` §5.9; `AIMWARE_CONCEPT.md` §4.9.3; `aimware-backend/AIMWARE_VOICE.md` §5.8; `EULEN_VOICE.md` §4.2, §4.4, §4.5; `EULEN_BACKEND_ARCHITECTURE.md` §19.6, §26.2, §32.100, §32.101.
  - This repository: `src/features/billing/` (the key on `/plan`), `src/features/study-groups/invite.ts` and `src/routes/join.tsx` (G1), `src/features/auth/`, `src/routes/_app.tsx`, `src/features/chat/WorkspaceRail.tsx`, `src/components/split-bar/`, `src/components/data-table/`.

## 1. Why, how, what

- **Why.** A university buys seats through a salesperson; each seat is a single-use activation key (blueprint §5.9). Two people were left without a place in the app. The institution's one designated admin had a backend dashboard (`GET /v1/institution/seats`, `/usage`) and no page, and no way for the app even to know they were the admin. A student given a key could only use it after finding "Have an activation key?" on Plan and usage, although the blueprint says the key is redeemed **as part of account creation**.
- **How.**
  - **The admin** gets one quiet page, `/institution`, reachable from the rail only by them. It answers the three questions an administrator brings, in order: is our plan in good standing and until when; how many seats are in use; who holds each and how much they use it. Aggregates come first, individuals second, and the page states plainly what the admin can and cannot see. It also tells the admin how keys reach students, because the backend never shows a key twice.
  - **The student** can bring a key into sign-up: typed into sign-up's own optional field, or opened as a link (`/key#<key>`). The key waits in this browser through email confirmation and a Google or Facebook round trip, and the first signed-in screen offers it on `/activate`, filled in, with the one press that uses it. An existing account follows the same link to the same page. No step requires a key, and the key never travels in a query string or a log.
- **What.** Addresses and the rail (§3); the backend contract and the changes it needed (§4); the admin's page (§5); the student's key (§6); states (§7); words (§8); accessibility (§9); motion and sound (§10); decisions (§11); verification (§12); what needs the founders (§13).

## 2. People and moments

| Moment | Who | What they need |
|---|---|---|
| The deal closed; the admin signs in for the first time | admin | to find their institution's page without being told where it is |
| Checking the plan before term ends | admin | the plan, the term's end, and whether it lapsed, as the backend says |
| "How many keys are still unused?" | admin | seats activated of seats bought, at a glance |
| Reconciling against the roster | admin | who holds each seat, by the address they signed in with, searchable and sortable |
| "Is anyone using this?" | admin | each seat's use, and the institution's total, never what students asked |
| Handing out keys | admin | how a student uses one, and that Eulen cannot show a key again |
| Given a key or a key link, no account yet | student | to create an account with the key already in hand, and not lose it to an email confirmation or a Google round trip |
| Given a key, already has an account | student | to use it in one step, and to be told plainly if their account can't take it and why |
| Deciding whether to use the key | student | to know what their institution will see about them |
| A key refused | student | why, in their terms, and what to do next |

## 3. Addresses and the rail

| Address | What it is | Guard |
|---|---|---|
| `/institution` | The institution's page: its plan and term, seats activated, who holds each, and their use | signed in. An account that is not its institution's admin sees "This page is for an institution's administrator", in place, with no request made for the institution's data |
| `/activate` | Use an activation key: filled in when one is waiting in this browser, empty otherwise | signed in |
| `/key#<key>` | A key link. The key is kept in this browser and the fragment dropped (`replace`), then the visitor goes to `/activate` if signed in, or to `/sign-up` if not | none |

- **The rail** shows **Institution** (Lucide `Building2`) only when `GET /v1/me` says `institution_admin: true`. Absent otherwise, never greyed (blueprint §4.6). It sits **last among the surfaces, after Notifications**: the Dashboard goes after Chat and the Writer after the Library (sessions of 2026-12-10), so the three never neighbour, and the end of the list is the remembered place for something used now and then (`CLAUDE.md` §4.2, serial position).
- **Naming.** The student's dashboard is `/dashboard`, "Dashboard". This page is `/institution`, "Institution", and its heading is the institution's own name. Nothing here is called a dashboard, so the two are never confused.
- **One redirect, once.** When a key is waiting in this browser for this account and has not yet been offered, the signed-in frame's guard (`_app` `beforeLoad`) sends the first signed-in screen to `/activate?next=<where the student was going>`, and `/activate` marks the key offered to this account. Whatever the student does there (activate, Not now, or leave by the rail), the guard never redirects again for that key; Not now and Continue lead to `next`. This is what carries a key through `/verify` and `/auth/callback`, which land on `/` and know nothing of keys.

## 4. Backend contract

| Need | Route | Notes |
|---|---|---|
| Is this account its institution's admin? | `GET /v1/me` → `institution_admin` | **added (B1).** Read with the account, already cached by every signed-in screen; never inferred by calling the admin routes |
| The institution, its standing, term and seats | `GET /v1/institution/seats` | `institution_name`, `tier`, `status` (`active`, `lapsed`; **added, B2**), `paid_through` (the latest seat's term end; **added, B2**), `seats_purchased`, `seats_redeemed`, and each seat: `seat_id`, `status` (`available`, `redeemed`), `holder_user_id`, `holder_email`, `redeemed_at`. `not_entitled` (403) for anyone but the admin, identical whatever else the caller is |
| Use per seat | `GET /v1/institution/usage` | per seat holder: `seat_id` (**added, B3**), `user_id`, `email`, `actions`, `credits_spent` (a decimal string); `total_actions`, `total_credits_spent` (**added, B3**). Counted only where the seat paid (B3, narrowed by B5). Same refusal |
| The students as a file | `GET /v1/institution/usage/export` | **added (B6).** `text/csv; charset=utf-8`, UTF-8 with a BOM, `Content-Disposition: attachment; filename="eulen-students-YYYY-MM-DD.csv"`, `Cache-Control: no-store`: a header row in the admin's saved language, then one row per seat in use with the same figures as `/usage`. Recorded in `institution_exports`. Same refusal; rate-limited per account (`institution_export_rate_limit_per_hour`, 30), a bare `429` with `Retry-After` |
| Use a key | `POST /v1/billing/redeem-key` `{ key }` | `RedeemResponse { tier, institution_name, paid_through }`. Refusals below. Rate-limited to 10 an hour per address and per account. No `Idempotency-Key`: the claim is atomic, and an unknown outcome is settled by reading the plan (doc 21 §11.4) |
| The plan after a key | `GET /v1/capabilities` | `status: institutional`, `account.payer: institution`, `account.institution_name`, `account.current_period_end` |
| Designate the admin | `PUT /internal/v1/admin/institutions/{id}/admin` | **added (B4)**, operator-only, signed. Not called by the app |

**Refusals of `redeem-key`**, every one with its next step:

| Code | When | Words (the backend's own `message` first, in the account's language; these where it sends none) | Next step |
|---|---|---|---|
| `activation_key_invalid` (400) | unknown, already used, its seat's term ended, or its institution lapsed: **one answer for all four**, by design, so a guess learns nothing (`institutions.py` `redeem`) | "That key didn't work. Check it with whoever gave it to you." | the field, focused, the key kept |
| `already_subscribed` (409) | the account pays for a plan of its own; the key was **not** used | the backend's copy | See your plan (`/plan`) |
| `seat_already_held` (409) | the account already holds a seat still paid for | the backend's copy | See your plan |
| `rate_limited` (429) | ten tries an hour | "Too many tries. Try again in N minutes." from `Retry-After` | the field, after the wait |
| network, timeout | no answer | read the plan first (doc 21 §11.4); then "Can't connect. Your key wasn't used." only if it wasn't | Try again online |
| anything else | | "Something went wrong" with the reference | Try again |

The four causes behind `activation_key_invalid` are **not** told apart, although the assignment listed them separately: the backend refuses them identically on purpose (an activation key is a bearer credential, and a distinct answer would tell someone probing keys which guess was closer). The words point to the one remedy all four share: the person who gave the key. An institution that has lapsed is told so on its own page (§5), where its admin can act.

### 4.1 Backend changes this area made (eulen-backend `feat/institution`)

- **B1. `MeResponse.institution_admin: bool`.** True exactly when `institutions.admin_user_id` is this account. The app needs to show the page's entry only to the admin, and must never probe `/v1/institution/*` to guess; the flag tells an account only about itself.
- **B2. The institution's standing and term on `/v1/institution/seats`.** `status` and `paid_through`, so the page can say whether the plan is active or lapsed and until when, as the backend has it; the admin had no read of either.
- **B3. Use counted on the seat only, with totals.** `/usage` summed every settled charge a holder had ever made: use from before the seat (a plan the student paid for themselves) and after it (a personal-card fallback, a seat at another institution) was disclosed to the institution. It now counts settled charges from the seat's activation to its own term end, and leaves out extra credits the student bought with their own card. `seat_id` joins use to seats exactly, and the totals are summed by the backend, so the client never adds decimals.
- **B4. Designating the admin.** `admin_user_id` could be set only at provisioning, and only to an account that already existed, so an admin who signed up after the deal could never reach the page. Operators now designate (or change) the admin by the account's sign-in address; each change is an `admin_designated` row in the institution's append-only history, naming the operator and their evidence. One account administers at most one institution. Migration `0079`.

### 4.2 Backend changes of 2026-12-12 (eulen-backend `feat/institution-2`)

- **B5. Use counted only where the seat paid.** B3's window was the seat's dates, so two cases still counted use the seat did not pay for: a student who bought a plan of their own while holding the seat (the seat waits behind it, §32.101), and a renewal that extended the seat across a gap the student's own card had covered (the personal-card fallback). A settled charge not paid from purchased credits now counts toward a seat only when, at the instant it was admitted (`credit_ledger.created_at`, when the plan in force let the action run): the seat was the one the account had most recently activated; the account's plan in force was the seat (`entitlement_snapshots`: its latest row at or before that instant reads `institutional`); and the seat's term in force then had not ended (the institution's latest `provisioned` or `renewed` row in `institution_events` at or before that instant; an institution provisioned before backend migration 0050, which recorded no such row, has the one-year first term 0050 gave its seats, from the institution's creation). The three are intersected as intervals per seat, and the ledger is read once per interval through `ix_credit_ledger_user_id_created_at`; a new index on `entitlement_snapshots (user_id, at)` serves the plan history. Every fact used is already stored and append-only; nothing is estimated.
- **B6. The students as a CSV file, and a record of every export.** `GET /v1/institution/usage/export` (above). Each export writes one row of a new append-only table, `institution_exports` (`institution_id`; `admin_user_id`, `ON DELETE SET NULL` so it can never stand in the way of removing an account; `row_count`; `at`), in the transaction that read the rows. Deliberately not a new `institution_event_kind`: that history is operators' and Stripe's actions, and a new enum value is a value the previous release cannot read on a rollback. The rows are the admin's own record in the platform-side account export (`EULEN_BACKEND_ARCHITECTURE.md` §25.4). Migration `0083`. Backend PR #187.

## 5. The admin's page (`/institution`)

Composed top to bottom, one column at the workspace's reading width:

1. **Heading.** The workspace bar's `h1` is "Institution", as every page's is; the institution's name heads the content as an `h2` that keeps the page's direction, the name isolated in it (`<bdi>`), in the page's largest type, with one line under it: "{plan} for {N} seats, paid through {date}."
2. **Standing,** only when it needs saying, as a Banner (warning):
   - **lapsed** (`status: lapsed`, term not yet over): unused keys won't work until renewal; students who joined keep the plan until the term's end (`institutions.py` `lapse`: a lapse stops new redemptions and nothing else).
   - **ended** (`paid_through` passed): the plan and the students' seats ended on that date.
   Both name the next step: an email to the support address (I22), a `mailto:` link. Renewal is an operator's act (§32.100), never the admin's, so the page offers no control that would pretend otherwise.
3. **What you can see.** One plain paragraph, always shown: the admin sees each student's email address and how much they use Eulen on their seat, and never what they ask, write or upload. It is the boundary the backend enforces (`institution_admin.py`), stated so the admin never wonders.
4. **Seats** (`h2`). A **Split Bar** (D30) of the whole pool: Activated and Not activated yet, each value in words and reachable by keyboard; its total is the seats bought. Under it, **Giving out keys** (`h3`), shown while any seat is unused: one key per student, from the list that came with the agreement; they type it when creating their account, or the admin sends it as a link (`{origin}/key#…`, shown left to right); each works once; Eulen cannot show keys again; more seats or a lost list go to the support address (I22).
5. **Students** (`h2`). Two figures first, the institution's totals: actions and credits used, with one line saying what an action is. Then a **Data Table** of the seats in use: email address (left to right, isolated), activated on (date), actions, credits used. Search by address; sort by any column (address by default); pages of 20 once there are more. Unused seats are not rows: they have no holder, and the Split Bar already counts them.

   **Export students** (I18–I21), an outline `sm` button with a download icon at the inline end of the table's toolbar, after the search: secondary, never the page's primary action, and absent while no seat is in use. It downloads the backend's file through the API client with the bearer token into a `Blob`, saved as `eulen-students-YYYY-MM-DD.csv` on **this device's calendar date** (`studentsFileName`); no token ever travels in an address. The backend's own `Content-Disposition` names the same pattern on the UTC date, for any other client; the app does not read it, because `ApiClient.requestBytes` returns the body alone and widening the shared client for one header is not worth its risk (§7.5), so near midnight the two dates can differ by a day and the app's is the one the admin sees. Pending on the control ("Exporting"); done is the browser's download and a toast ("Student list exported"); a failure is a toast with Try again where trying again can help, and the reference; offline, the button is disabled, still focusable, and described by "You can export when you're back online."; `not_entitled` reads the account again, as the page's reads do. The file holds all the seats in use, whatever the search shows.
6. **Changing the administrator.** One closing line: to make someone else the page's administrator, email the support address (I22). Designation is an operator's act (B4).

**Partial.** The seats and the use are two reads. If the use fails and the seats arrive, the page shows the seats and the holders, hides the two use columns and the totals, and says in a Banner that use couldn't load, with Try again. Nothing is shown as zero that wasn't counted.

**Freshness.** Both reads are cached for 30 s and read again when the page regains focus. A `not_entitled` answer (the admin was changed since the account was read) reads the account again and shows the non-admin state.

**Not built, deliberately** (I9): per-student activity over time, last-active dates, display names, and any way to revoke or reassign a seat. The backend offers none of them, and the first three would widen what an institution learns about a named student. The export (I10, now built) carries exactly what the page shows and nothing more.

## 6. The student's key

### 6.1 Where a key can come from

| Path | What happens |
|---|---|
| A key link, signed out | `/key#K`: kept (§6.2), fragment dropped, on to `/sign-up`. Sign-up's "Have an activation key?" is open, the key filled in, with "Your key is ready. It's used after your account is set up." "Sign in instead" leads to sign-in as usual |
| Typed at sign-up | the optional field, closed, above the three ways of creating the account so it applies to each. Kept when the student presses Create account (bound to the address typed, I17; forgotten again if the account is not created) **or** Google or Facebook, so it outlives the provider's round trip |
| A key link, signed in | `/key#K`: kept, on to `/activate` |
| Typed later | `/activate` (from the non-admin `/institution` state, or by address), or Plan and usage's "Have an activation key?" (unchanged in place; now the same form, filled in when a key is waiting) |

### 6.2 How it waits (`src/features/institution/key.ts`)

- In `localStorage` under one entry, `{ key, at, offered }`, the newest replacing any other, for **24 hours** (an email confirmation's own life; a key is longer-lived than an invite, but a key left on a shared computer should not outlast the visit for long).
- **Never** in a query string, a route's search params, a log, a Sentry breadcrumb, an analytics event or sign-up's metadata. The link carries it in the fragment, which browsers never send to a server or in `Referer`; `/key` replaces its own history entry at once (G1's pattern).
- **One person's key (I17).** A key typed at sign-up is bound to the address typed with it; a key offered on `/activate` is bound to the account it was offered to. Any other account never sees it: it is forgotten where it would have been shown. Sign-up, signed out, shows only a key a link brought that no one has been offered yet.
- Forgotten when it is used, when the student presses Not now, when any session on this browser ends (asked for, expired or refused) or becomes another account's, when sign-up fails, and after 24 hours. Where storage is refused (private mode, quota), it waits in memory for the page's life, and the stored copy is removed so it cannot contradict it.
- **Another browser or device.** Nothing carries it there: a confirmation link opened on a phone signs the student in without the key. "Check your email" says so before they go ("Open the link on this device and your key will be waiting. Somewhere else, you can enter it after you sign in"), and `/activate` and Plan and usage take it typed. Carrying it server-side was considered and refused (I3).

### 6.3 `/activate`

- The bar's `h1` is "Activation key"; the content opens with what it does ("It puts this account on your institution's plan. Each key works once."). The key is read once the account is known, so it is only ever this account's (I17).
- The field: labelled "Activation key", hint "From your institution", left to right, no autocomplete, spellcheck or autocorrect. **Tolerant input** (`CLAUDE.md` §4.2): case, spaces, dashes and other separators, and Arabic-Indic digits are normalized as the student types, exactly as the backend reads a key (`normalise_key`: its 32-symbol alphabet, which has no `0`, `1`, `I` or `O`), and when what they typed differs the field says what will be compared: "Read as ABCDE-FGHJK-…". Whether the key is valid is the backend's alone.
- **What the institution will see**, before the press: the admin will see the student's email address and their use on this plan, never what they ask, write or upload.
- **Activate** (primary) and **Not now** (forgets the waiting key here, goes on to `next`, or a new chat). Offline: Activate is disabled with "You're offline".
- **Success** replaces the form: "You're on {plan}" (`h2`), "Through {institution}, paid through {date}.", Start a chat, or Continue where `next` is another page (primary), and See your plan. Focus moves to the heading; the plan and usage caches are invalidated.
- **Refusals** sit under the field (§4), the key kept and the field focused; the two plan conflicts add See your plan.

## 7. States

| Screen | States |
|---|---|
| `/institution` | account loading (placeholder); the account failed to load or offline (StateMessage, Try again); not the admin (StateMessage, a way to `/activate` and to chat); loading (placeholders for the heading, the bar and the table); ready, active; lapsed; ended; no seat activated yet (the bar all "Not activated yet", the table's empty state, keys explained); some and all activated; use failed (partial: Banner, Try again, use columns hidden); export: offered while a seat is in use, preparing (pending on the control), done (download and toast), failed (toast, Try again, reference), offline (disabled, with its reason), refused (the account re-read); failed (StateMessage, Try again, the reference); offline with data (Banner, cached data); offline without data (StateMessage); refused `not_entitled` (the account re-read, the non-admin state) |
| `/activate` | the account loading; empty; filled from a waiting key; a key that is someone else's (not shown, forgotten); normalized ("Read as …"); empty submit refused in place; activating; success; each refusal of §4; offline (Activate disabled); unknown outcome resolved by reading the plan |
| `/key#…` | a key: kept, redirected; no key (bare `/key`): `/activate`, empty, or `/sign-up` signed out |
| Sign-up | the key's field closed, opened, filled from a link ("Your key is ready…"); "Check your email" with and without a kept key |
| Plan and usage | its key form as doc 22 §5.5, filled when a key is waiting |
| Rail | Institution present for the admin, absent for everyone else |

## 8. Words

Every string is in English and Arabic at full parity. The admin page's words are in `src/features/institution/messages.ts` and load with that page; the key's words (sign-up, `/activate`) are in `src/features/institution/key-messages.ts` and load with sign-up and `/activate`; only the rail's "Institution" is in the app's catalog. Register: the admin page is `AIMWARE_VOICE.md` §5.8, warmth without wit and no procurement dialect; the student's words are `EULEN_VOICE.md` §4.2 and §4.5.

### 8.1 The admin's page

| Where | English | Arabic |
|---|---|---|
| Rail, document title | Institution | المؤسسة |
| Under the name | {plan} for {seats} seats, paid through {date}. | خطة {plan}، {seats} مقعد، مدفوعة حتى {date}. (plural forms by rule) |
| Lapsed | Your institution’s plan is on hold until it’s renewed. Keys that haven’t been used won’t work until then. Students who already joined keep {plan} until {date}. | خطة مؤسستك متوقفة إلى حين تجديدها. لن تعمل المفاتيح غير المستخدمة حتى ذلك الحين. يحتفظ الطلاب الذين انضموا بخطة {plan} حتى {date}. |
| Ended | Your institution’s plan ended on {date}, and students’ seats ended with it. | انتهت خطة مؤسستك في {date}، وانتهت معها مقاعد الطلاب. |
| Renewal, after either | To renew, email {email}. | للتجديد، راسل {email}. |
| What you can see | You can see each student’s email address and how much they use Eulen on their seat. You can’t see what they ask, write or upload. | يمكنك رؤية البريد الإلكتروني لكل طالب ومقدار استخدامه لـEulen على مقعده. لا يمكنك رؤية ما يسأل عنه أو يكتبه أو يرفعه. |
| Seats | Seats · Activated · Not activated yet · {activated} of {seats} activated | المقاعد · مُفعَّلة · لم تُفعَّل بعد · المقاعد المفعّلة: {activated} من {seats} |
| Giving out keys | Each student needs one key from the list that came with your agreement. They enter it when they create their Eulen account, or you can send each key as a link like this: | يحتاج كل طالب إلى مفتاح واحد من القائمة التي وصلتك مع الاتفاق. يُدخله عند إنشاء حسابه في Eulen، أو يمكنك إرسال كل مفتاح رابطًا بهذا الشكل: |
| | Each key works once. Eulen can’t show keys again, so keep your list somewhere safe. For more seats, or if the list is lost, email {email}. | يعمل كل مفتاح مرة واحدة. لا يستطيع Eulen عرض المفاتيح مرة أخرى، فاحفظ القائمة في مكان آمن. لمقاعد إضافية، أو إن فُقدت القائمة، راسل {email}. |
| Students | Students · Actions · Credits used · An action is one thing Eulen does for a student, such as an answer, reading a file or a web search, so one message can count as more than one. | الطلاب · الإجراءات · الأرصدة المستخدمة · الإجراء هو عمل واحد يؤديه Eulen للطالب، مثل إجابة أو قراءة ملف أو بحث في الويب، لذا قد تُحتسب الرسالة الواحدة أكثر من إجراء. |
| Table | Students on a seat · Email · Activated · Actions · Credits used | الطلاب على المقاعد · البريد الإلكتروني · تاريخ التفعيل · الإجراءات · الأرصدة المستخدمة |
| Export | Export students · Exporting · Student list exported · The student list couldn’t be exported · You can export when you’re back online. | تصدير قائمة الطلاب · جارٍ التصدير · تم تصدير قائمة الطلاب · تعذّر تصدير قائمة الطلاب · يمكنك التصدير عند عودة الاتصال. |
| The file's header (the backend's, in the admin's saved language) | Email · Activated (UTC) · Actions · Credits used | البريد الإلكتروني · تاريخ التفعيل (UTC) · الإجراءات · الأرصدة المستخدمة |
| Changing the administrator | To make someone else this page’s administrator, email {email}. | لتعيين شخص آخر مسؤولًا عن هذه الصفحة، راسل {email}. |
| Table empty | No seats activated yet · When a student uses a key, their email address appears here. | لم يُفعَّل أي مقعد بعد · عندما يستخدم طالب مفتاحًا، يظهر بريده الإلكتروني هنا. |
| Use failed | How much students use couldn’t load, so it isn’t shown. | تعذّر تحميل مقدار استخدام الطلاب، لذا لا يظهر. |
| Failed | Your institution’s page couldn’t load. | تعذّر تحميل صفحة مؤسستك. |
| Offline, data | You’re offline. What’s shown may not be the latest. | أنت غير متصل بالإنترنت. قد لا يكون المعروض هو الأحدث. |
| Offline, none | You’re offline. Your institution’s page will load when you’re back online. | أنت غير متصل بالإنترنت. ستظهر صفحة مؤسستك عند عودة الاتصال. |
| Not the admin | This page is for an institution’s administrator · Have an activation key from your institution? You can use it here. · Use a key · Go to chat | هذه الصفحة لمسؤول المؤسسة · هل لديك مفتاح تفعيل من مؤسستك؟ يمكنك استخدامه هنا. · استخدم مفتاحًا · انتقل إلى المحادثة |

### 8.2 The key

| Where | English | Arabic |
|---|---|---|
| `/activate` bar heading, lead | Activation key · It puts this account on your institution’s plan. Each key works once. | مفتاح التفعيل · يضع هذا المفتاح حسابك على خطة مؤسستك. يعمل كل مفتاح مرة واحدة. |
| Filled from a link or sign-up | Your key is filled in. Check it, then activate it. | مفتاحك مُدخَل. راجِعه ثم فعّله. |
| Normalized | Read as {key} | يُقرأ هكذا: {key} |
| What the institution sees | Your institution’s administrator will see your email address and how much you use Eulen on this plan. They won’t see what you ask, write or upload. | سيرى مسؤول مؤسستك بريدك الإلكتروني ومقدار استخدامك لـEulen على هذه الخطة. لن يرى ما تسأل عنه أو تكتبه أو ترفعه. |
| Actions | Activate · Activating… · Not now | تفعيل · جارٍ التفعيل… · ليس الآن |
| Offline | You’re offline. You can activate your key when you’re back online. | أنت غير متصل بالإنترنت. يمكنك تفعيل مفتاحك عند عودة الاتصال. |
| Success | You’re on {plan} · Through {institution}, paid through {date}. · Start a chat · Continue · See your plan | أصبحت على خطة {plan} · عبر {institution}، مدفوعة حتى {date}. · ابدأ محادثة · متابعة · اعرض خطتك |
| Sign-up field | Have an activation key? · Activation key · From your institution. You can also add it later. | هل لديك مفتاح تفعيل؟ · مفتاح التفعيل · من مؤسستك. يمكنك أيضًا إضافته لاحقًا. |
| Sign-up, from a link | Your key is ready. It’s used after your account is set up. | مفتاحك جاهز. سيُستخدم بعد إعداد حسابك. |
| Check your email, with a key | Open the link on this device and your key will be waiting. Somewhere else, you can enter it after you sign in. | افتح الرابط على هذا الجهاز وسيكون مفتاحك بانتظارك. على جهاز آخر، يمكنك إدخاله بعد تسجيل الدخول. |

The refusals keep doc 22 §9.4's words (`plan.key.*`), now shared by Plan and usage and `/activate`.

**One term per thing:** the key is "activation key" (مفتاح التفعيل), never code or licence; using it is "activate" (تفعيل); a seat is "seat" (مقعد); the person is "administrator" (مسؤول), never "manager" or "owner"; a metered use is "action" (إجراء).

**Mixed direction:** the institution's name and every email address are isolated (`<bdi>` or `dir="auto"` on their own element); the key and the link are `dir="ltr"`; dates and counts use the interface's digits.

**The support address** (I22) is held once, in `src/features/institution/support.tsx` (`SUPPORT_EMAIL`), and never written into a message: the messages name it `{email}`, and the page passes a `mailto:` link, `dir="ltr"` so it stays whole and isolated inside Arabic. It is the admin's page's only: a student whose key is refused is still told to check it with whoever gave it to them.

## 9. Accessibility

- `/institution`: the bar's "Institution" is the `h1`; the institution's name, Seats and Students are `h2`; Giving out keys is `h3`. The totals are a `dl`. The Split Bar's parts are each a focusable item whose name reads its label, share and value; the Data Table's headers sort with Enter and Space and say their order; the search is labelled.
- `/activate`: the field's error is its description and takes focus; success moves focus to the success heading; the privacy line is plain text before the button, so it is read in order.
- Sign-up: the key's Disclosure is a button with its expanded state ("Have an activation key?"); the field's hint says it can be added later, so nothing reads as required.
- `/institution`'s Export (2026-12-12): a native button named "Export students", `aria-busy` with "Exporting" while pending and focus kept on it; offline, `aria-disabled` and still focusable, described by its reason; the outcome is a toast, announced by the toaster. The support address is a native link whose name is the address, `dir="ltr"`; as an inline text link it is exempt from the 44 px target (`CLAUDE.md` §4.2) and underlined, so it never relies on color.
- Throughout: 44 px targets, forced colors, increased contrast, reduced motion and 200% text, as the components already do.

## 10. Motion and sound

No motion of the page's own: the components' motion applies (the Split Bar's grow, the Data Table's row glide, the Disclosure). Sound follows `15-sound.md` §4: Activate is a primary `tap`; a successful activation is `success` on the frame it shows; a refusal is `error`; the Split Bar and Data Table sound as specified.

## 11. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| I1 | How the app knows the admin | `institution_admin` on `/v1/me` (B1) | the account's own fact, read once and cached; probing admin routes to guess would turn every account's first screen into a 403 |
| I2 | The admin's address and name | `/institution`, "Institution"; the institution's name as the heading | distinct from the student's `/dashboard`; the name is what the admin recognizes |
| I3 | Where a key waits | this browser, 24 h, never server-side | sign-up's metadata would put a bearer credential in the sign-in server's records and every access token; a pending-key record would be a second key store |
| I4 | A key link | `/key#<key>`, the fragment only. **Confirmed by the founders on 2026-12-12** | the founders asked for one; a fragment never reaches a server or `Referer`, and `/key` drops it from history at once (G1). **Amends doc 21 §5**, which ruled the key out of every URL; the query-string ban stands |
| I5 | Carrying the key through sign-up | the `_app` guard offers a waiting key once, on `/activate` | `/verify` and `/auth/callback` know nothing of keys; one redirect covers every way in, and "offered" means it can never trap |
| I6 | Redeeming without a press | never: the key is filled in, the student presses Activate | consent to the institution's visibility (I7) and to the plan change is the student's |
| I7 | Telling the student what the institution sees | on `/activate`, before the press | honesty (`CLAUDE.md` §6.3): the admin sees their address and use |
| I8 | The four causes of an invalid key | one message, as the backend answers | a distinct answer would be an oracle for guessing keys |
| I9 | What the admin sees, and per-student charts | each student's email address, activation date, actions and credits used on the seat, never content; no charts: one Split Bar of the pool, totals, then the table. **Confirmed by the founders on 2026-12-12** | aggregate first; a chart of named students' use would be a ranking nobody asked for |
| I10 | Export | **built (changed 2026-12-12, the founders' decision):** a file the backend makes (B6), never one assembled in the browser, holding exactly the page's rows, each export recorded (I19) | a client-side file would be a second, unrecorded copy of students' data; the backend's is one query, the same figures as the page, and an audit row |
| I11 | Unused seats in the table | not rows; counted by the Split Bar | a row with no holder says nothing a count doesn't |
| I12 | Seat use counted | **changed 2026-12-12 (B5):** only charges the seat paid for when they were admitted: the account's latest seat, its plan in force the seat, within the term in force then; never extra credits the student bought | what the institution paid for, and nothing of the student's own: not a plan they bought while holding the seat, nor their card's fallback across a gap a renewal later covered |
| I13 | Lapse and renewal on the admin's page | stated, with "To renew, email {support address}" (**changed 2026-12-12**, I22); no control | only an operator lapses or renews (§32.100) |
| I14 | Getting keys to the admin | the operator hands over the list; the page explains it can't show keys again, and the link format; more seats or a lost list go to the support address (**changed 2026-12-12**, I22) | keys are shown once, to the operator (`billing/admin.py`) |
| I15 | Admin designation | operators, by sign-in address (B4) | an admin who signed up after the deal could otherwise never be linked |
| I16 | Tolerant key input | normalize case, separators and Arabic-Indic digits as the backend does (its alphabet); say "Read as …" | `CLAUDE.md` §4.2 (Postel): show what will be compared; validity stays the backend's |
| I17 | A key on a computer others use | bound to the sign-up address or the account it was offered to; forgotten on any session end or account change | a single-use key shown to the next person to sign in on a lab computer would be theirs to spend (found by the independent review) |
| I18 | The export's format | CSV, UTF-8 with a BOM (Excel keeps Arabic), RFC 4180 line endings; the header in the admin's saved language; the activation date as an ISO date in UTC (`YYYY-MM-DD`, the header says UTC); actions a plain integer and credits a plain decimal, exact rather than the page's one decimal place, with `.` and ASCII digits whatever the language; every cell beginning with `=`, `+`, `-`, `@`, a tab or a carriage return prefixed with `'`; no totals row, no ids, no keys, no unused seats; saved by the app as `eulen-students-YYYY-MM-DD.csv` on the device's date (§5; the backend's header uses the UTC date) | a data file is read by software as much as by people: one unambiguous date and number form, and a spreadsheet that never evaluates a student's address as a formula |
| I19 | Recording exports | one append-only `institution_exports` row per export (who, when, how many rows), in the transaction that read them; `admin_user_id` `ON DELETE SET NULL`; never a new `institution_event_kind`. The app fetches the file as every `GET`: a timeout, a lost answer or a `5xx` is tried again, up to three attempts, so one press can record up to three rows (and count three times against the hourly limit) when an answer the server completed never arrived. Accepted: the record can over-count exports, never miss one, and the shared client is not widened for one route (`CLAUDE.md` §7.5). One export at a time: neither the button nor a toast's Try again starts a second while one runs, or while offline | an export is a disclosure of students' data and leaves a trace; the event enum is operators' and Stripe's history, and a new value breaks the previous release on a rollback |
| I20 | Where Export sits and how it says what happened | an outline `sm` button at the table toolbar's inline end; absent with no seat in use; pending on the control, done as the download and a toast, failure as a toast with Try again and the reference, offline disabled with its reason | secondary to reading the page (`CLAUDE.md` §4.2: one primary action, none here); a file of zero rows is not worth a control |
| I21 | Downloading without a token in an address | `ApiClient.requestBytes` (bearer header) into a `Blob`, saved through an object URL (`src/lib/save-blob.ts`, shared with the Library's reference files); the content policy is unchanged | a signed or tokened URL would put a credential in history and logs; `blob:` downloads need no policy change |
| I22 | Where admins ask for help | `support@eulen.ai`, held once (`support.tsx`), a `mailto:` link in the lapsed and ended banners, under Giving out keys (more seats, a lost list) and in the closing line (changing the administrator); never shown to students | the founders' decision of 2026-12-12; one place to change it; a student's key problem belongs to whoever gave the key |

## 12. Verification

- **Unit (Vitest):** the key's keeping (fragment, replace, 24 h, offered, forget, memory fallback); normalization and "Read as"; the guard's one redirect; the admin page's derivation of standing (active, lapsed, ended) and the join of seats and use; every refusal's words and next step; both catalogs at parity and formatting in both locales; the rail's gate.
- **Component:** `/institution` in every state of §7; `/activate` in every state; sign-up's key field (kept on submit and on a provider press, filled from a link, "Check your email" with a key); Plan and usage's form filled from a waiting key.
- **Real backend** (`e2e/backend/institution.spec.ts`, three browsers, an institution provisioned through the operator surface and its admin designated through B4): the admin finds the rail's entry and the page, sees standing, seats and use, searches and sorts; a non-admin sees neither; a student opens a key link signed out, creates an account, confirms, and activates on `/activate`; a key typed at sign-up; an existing account through the link; refusals (invalid, used, already on a seat); lapse and renewal shown on the admin's page; **(2026-12-12)** a seat holder's real turn, then Export: the downloaded file's BOM, header, row and figures against `/usage`, the request's address free of any token, and the backend's `institution_exports` row (`e2e/backend-stack/exports.py`); the support address as `mailto:` links on the admin's page and absent from a student's key refusal.
- **Backend (B5, B6):** the over-counts reproduced by failing tests first, then every case and its boundaries (a personal plan behind the seat, a fallback gap a renewal bridged, a lapse and resume, a sweep that ran late, a second institution's seat, a same-tier second redemption) beside every B3 case; the file's shape, both languages, formula neutralisation, refusals, the rate limit and the audit row (eulen-backend `tests/eulen/accounts/test_institution_admin.py`).
- **`visual-qa`:** both pages and sign-up, in both languages and directions, light and dark, more contrast, forced colors, reduced motion and 200% text, at 320 px, 64 rem and 88 rem; axe.
- **Budgets:** `pnpm size` (the first signed-in route under its budget, `FRONTEND_TECH_STACK.md` §8.1 D); `/sign-in`'s Total Blocking Time measured before and after on the production image (`FRONTEND_TECH_STACK.md` §8.1 B, step 3), since the route tree gains `/key` and `/activate`.

## 13. Decided by the founders on 2026-12-12

1. **What the admin sees about each student** (I9): stays as built: the email address, the activation date, and actions and credits used on the seat; never content. The use counted is narrowed to what the seat actually paid for (B5, I12).
2. **The key link** (I4): kept, `/key#<key>`, unchanged.
3. **Export** (I10): built, by the backend, holding exactly what the page shows, each export recorded (B6, I18–I21).
4. **Where admins ask for help** (I13, I14): `support@eulen.ai`, for admins only (I22).

### 12.2 Results (2026-12-12)

- **Unit and component:** the whole suite passed (160 files, 1,545 tests). New: the support address as `mailto:` links, left to right in Arabic and whole in the sentence; Export's success (the bearer header, the bare address, the file name), pending, failure with Try again and the reference then a retry, offline (disabled, described, no request), refused (the account re-read, no toast), absent with no holder, one export at a time from the button and the toast, the Arabic label; the file name by the device's date. The one-at-a-time test was seen to fail without its guard.
- **Real backend** (eulen-backend `feat/institution-2` at `39dafbde`, PR #187; `institution.spec.ts`, 9 tests): passed in **Chromium (9/9), Firefox (9/9) and WebKit (9/9)**. Covered, beside the seven tests of 2026-12-10: a seat holder's real turn, then Export; the downloaded file begins with the BOM, its header is `Email,Activated (UTC),Actions,Credits used`, its one row is the holder with an ISO date and the figures `/usage` reports; the request's address is the bare path; the backend recorded one `institution_exports` row naming the admin with one row. The support address is two `mailto:` links on the admin's page and absent from a student's key refusal. Found by the run and fixed: the toast's title is drawn twice (one copy hidden), so the test reads the toast, not the text.
- **Visual QA** (Chromium, emulated, real backend; each screenshot opened): the page ready, export pending, done, failed and offline, and the lapsed page, in English and Arabic, at 1440 px light, 1024 px dark, more contrast, more contrast dark and forced colors, 390 px with reduced motion, and 320 px with text at 200% (56 cells of states). axe (WCAG 2.2 AA) found nothing in any cell, forced colors included. Seen: the address stays whole and left to right inside Arabic, with its period after it; the button sits at the toolbar's inline end in both directions, and at 320 px and 200% it takes the full width under the search, its label wrapping; offline, its reason sits beside it. Screenshots: the `qa/institution-2` branch.
- **Budgets:** `pnpm size`: the first signed-in route is 389.94 KB against main's 389.88 KB (budget 400); `/institution`'s chunk 24.97 KB. `/sign-in` is untouched (its code does not change), so its Total Blocking Time is left to CI's Lighthouse job.
- **Independent review** (fresh context): 0 blockers, 0 major, 3 minor and 4 nits. Fixed: a toast's Try again could start a second export while one ran, or one offline (guarded, tested); the retry's extra audit rows (I19 now says so); the address constant unexported; a test's `navigator.onLine` restored. Left for the merge: `backend-commit.txt` names the backend branch's head and must be re-pinned to its merge commit.
- **Not verified:** a real iPhone; Safari's Adaptive Dark Mode; how long an export of a very large institution takes against the client's 15 s per attempt.

### 12.1 Results (2026-12-10)

- **Unit and component:** the whole suite passed (133 files, 1217 tests), with the tests §12 lists, plus route-level tests of `/key` and the signed-in guard and of the key's binding to one person (I17).
- **Real backend** (eulen-backend `feat/institution` at 3c88325c, #179): `institution.spec.ts` (7 tests) and `plans.spec.ts` passed in Chromium, Firefox and WebKit, 87 tests in all. Covered:
  - the admin reads the page from the rail;
  - a student never sees the entry;
  - a lapse and a renewal;
  - a key link activates on `/activate`;
  - a used key is refused in the backend's words;
  - a key typed at sign-up survives the email confirmation and is offered once;
  - a waiting key fills in Plan and usage.
- **Found by them and fixed:**
  - a cold load of `/plan` drew the key's form before the account was read, so a waiting key was not filled in;
  - a move made the instant `/activate` showed could be sent back to it (the key is now marked offered before the first paint).
- **Visual QA** (Chromium, emulated; full-page screenshots, each opened):
  - Matrix: the admin page (40 seats, 23 activated, paging), the lapsed and empty page, `/activate` (filled, refused, activated), the not-admin state and sign-up with a key. Each at 1440 px (English and Arabic, light), 1024 px (dark, more contrast, more contrast dark, forced colors), 390 px (reduced motion, English light, Arabic dark) and 320 px with text at 200% (both languages).
  - axe (WCAG 2.2 AA) passed in every cell.
  - Under emulated forced colors, axe reports the primary button's authored text color against the forced background, while the computed colors are the system's (black on white); contrast is the system's there, and every other rule ran.
  - Found and fixed: in Arabic the institution's Latin name took its own direction and sat at the wrong edge (the heading now keeps the page's direction and isolates the name); sign-up's key field clipped a whole key.
  - Screenshots: the `qa/institution` branch.
- **Budgets:**
  - `pnpm size`: the first signed-in route is 383.31 KB against main's 380.56 KB (budget 400). The public entry grows 1.27 KB brotli.
  - `/sign-in` Total Blocking Time on the production image, same machine, Lighthouse's mobile settings, seven runs each: main median 88 ms, this branch 94 ms (+6.8%, within 10% of main and under the 200 ms budget; §8.1 B step 3). Lighthouse CI's own collect aborted on transient `NO_NAVSTART` trace errors on this machine, so each run was taken on its own.
  - CI's Lighthouse job passed.
- **Independent review** (fresh context): 0 blockers, 3 major and 7 minor, all fixed (I17, the account's failed read on `/institution`, the wording of an action, styles, "Read as", a storage-refused loop, the rate-limit timer, tests).
- **Not verified:** a real iPhone; Safari's Adaptive Dark Mode; Google and Facebook sign-up end to end (their sign-in pages are placeholders in the test stack; keeping the key on leaving is unit-tested).
