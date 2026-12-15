# Settings and the account: design brief

- **Status:** written 2026-12-07 under the founders' instruction of that day to bring Settings & Account to a complete, production-ready state. **Approved by the founders on 2026-12-09**: decisions S1–S11 were approved in advance that day, with the authority to complete the area, which added Memory (§4.7, S12–S14) and the in-app notification switches (§4.5, S10 revised) the same day under that approval.
- **Within:** "Quiet Editorial" (`02-direction.md`), the identity docs, the foundations (`05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`, `12-design-system.md`), the spine (`03-ia-map.md`) and the workspace (`19-workspace-architecture.md`, `20-chat.md`), whose decisions it does not change.
- **Sources, read for this brief:** `eulen-backend` at `a0b95e2a`:
  - `EULEN_UX_BLUEPRINT.md` §4.5, §5.3, §5.10, §9.1–§9.6, §9.9;
  - `eulen/accounts/schemas.py` (`MeResponse`, `ProfilePatch`, `PreferencesPatch`, `SignalResponse`), `router.py` (`/v1/me`, `/v1/me/profile`, `/v1/me/preferences`, `DELETE /v1/me`, the picture routes), `dependencies.py` (`_provision`: the abuse ladder at account creation, `captcha_required`, `account_restricted`, `account_deleted`; the email synced from each token), `security/turnstile.py`, `security/headers.py`, `send_email_hook.py` (`email_change`, `reauthentication` sent);
  - `eulen/agent/router.py` (`PUT /v1/me/presence`), `eulen/retention/router.py` (`/v1/notifications/preferences`, `/v1/notifications`), `eulen/services/notifications.py` (`record_for`: the in-app switch decides, when a notification is raised, whether it is kept for the feed), `eulen/accounts/entitlements.py`;
  - for Memory (2026-12-09): `EULEN_UX_BLUEPRINT.md` §5.10, §6.6, §8 (the empty panel), §9.5; `eulen/memory/router.py` (`GET/POST /v1/memories`, `PATCH/DELETE /v1/memories/{id}`; `limit` added in eulen-backend #171), `eulen/memory/models.py` (`MemoryAnchor`, `MAX_FACT_LENGTH`), `eulen/memory/service.py` (`PER_USER_CEILING`, `held`), `eulen/accounts/copy.py` (`MEMORY_FULL`);
  - `vendors/supabase_auth/config/auth.env.example` (secure email change on; email and password, Google and Facebook in this client).
- **This repository:** `src/features/shell/SettingsScreen.tsx`, `src/features/preferences/`, `src/features/people/` (picture upload and presence mode, built but used only by the playground), `src/lib/auth/`, `src/features/auth/`, `components/AuthEmail.md` §4.3 (the new-address, change-confirmation and verification-code messages, already designed).
- **Not here:**
  - **Plans and billing.** Their own brief and session own them (eulen-frontend #63), including the "Plan and usage" section of Settings, which keeps the place #63 gives it.
  - **The notification centre itself** (the feed and its count): its own work, in the workspace (`src/features/notifications/`). Settings holds only the switches that decide what reaches it (§4.5).
  - **Onboarding's nudge.** It belongs to the onboarding brief. Settings is where those fields are edited afterwards (blueprint §5.10).

## 1. Why, how, what

- **Why:** Settings is where a student makes Eulen theirs, and where they leave it.
  - Today it holds only the language, the display and two switches. A student cannot:
    - say what they study, which is the single fact that sharpens every answer (blueprint §9.2, §12.1);
    - change their name, their picture, their email or their password;
    - choose how they appear to a study group;
    - stop an email;
    - delete their account.
  - Three account states have no screen at all. Each leaves the workspace broken with no way forward:
    - **Challenged at creation.** A new account is asked to prove it is a person (`captcha_required`). The client never sends the proof, so the account is never made. This is likeliest on a shared campus network (`asn_challenge`).
    - **Refused at creation** (`account_restricted`).
    - **Deleted** (`account_deleted`).
- **How:** one page, as it is now, in sections ordered by how often a student comes for them. Each change saves where it is made, and says that it did.
  - **Quick choices save at once**, as the switches already do.
  - **Several words are typed:** a short form with Save.
  - **Anything that touches sign-in** asks for a code first.
  - **Deleting the account** asks once, naming what happens.
  - **The account states** take the place of the workspace until resolved, each with one way forward.
- **What:** the sections of §3, the account states of §6, and the time zone kept in step with the device (§5).

## 2. People and moments

| Moment | What the design must make easy |
|---|---|
| A student starts a new term, or changes major | saying so in one place, and seeing that Eulen took it in |
| A student signs up on a campus network | getting in, with one extra step at most, explained |
| A student changes their email or password | doing it safely, without being locked out halfway |
| A student wants fewer emails | finding the one switch for each kind |
| A student leaves | deleting the account without a support ticket, knowing what it does |

## 3. Sections, in order

The page keeps its single column at the reading width, with an `h2` per section. Order follows serial position: frequent first, then leaving last.

| # | Section | Contents | Saves |
|---|---|---|---|
| 1 | Profile (`/settings#profile`, from the chat's context line, 20-chat.md §16) | picture; name; what you study (university, major); role (student or teacher); where you live | the picture at once; the rest with Save |
| 2 | Account | email (change, confirmed from both addresses); password (change, with a code) | each through its own short form |
| 3 | Plan and usage | owned by eulen-frontend #63 | — |
| 4 | Language | unchanged | at once |
| 5 | Answers | how much Eulen thinks first (the default); Council's level where the plan has Council; search the web when it helps; time zone | at once |
| 5a | Memory (`/settings#memory`) | what Eulen remembers, in its words: add, correct, bring back, forget (§4.7) | adding and correcting with Add and Save; forgetting after a confirmation |
| 6 | Display (this browser) | unchanged | at once |
| 7 | Sounds and motion | unchanged | at once |
| 8 | Study groups | how you appear: automatic, busy, appear offline | at once |
| 9 | Notifications (`/settings#notifications`) | for each kind of notification, by the names the emails' own footers give that section ("Eulen's notification settings"), a switch for In Eulen and one for Email | at once |
| 10 | Delete account | the consequences, then Delete account | after a confirmation |

## 4. Behavior, by section

### 4.1 Profile

- **The picture:**
  - It shows over the initials (`components/Avatar.md`), with Change picture and Remove.
  - The file picker accepts only `GET /v1/capabilities/pictures`'s types. A file over `max_bytes` or under `min_side` is refused in place before any upload, naming the limit in the interface's digits.
  - The upload shows its progress on the button (`ApiClient.upload`).
  - Remove is immediate. The provider's picture or the initials return, and the toast offers no undo, because nothing is lost: the student can upload again.
  - With `picture_suspended`, Change picture is replaced by a line saying pictures can't be changed on this account for now; Remove stays.
- **Name, studies, role, residence:**
  - One form: Name, University, Major, I'm a (Student, Teacher), Where you live. Every field is optional.
  - University and major are free text (`ProfilePatch`: the backend resolves what is typed). An empty field clears it (`null`).
  - Save is enabled once something changed. Saving shows the button's pending state, then "Saved".
  - When the backend returns `profile.context_changed`, its own message, which is fixed and voice-reviewed (§5.10), is shown in a success toast in place of "Saved". Eulen says it noticed, in character, as the blueprint asks.
  - A refusal (a name too long, `422`) is said under its field.
- **No "complete your profile" pressure:** nothing counts or rates completeness (`CLAUDE.md` §6 item 3).

### 4.2 Account

- **Email.** The current address, then Change email, which opens a one-field form in place.
  - Sending asks the sign-in server to change it (`updateUser({ email })`), with links back to `/verify`.
  - The section then says: "Confirm the change from both addresses. Until then you sign in with {old}." The server keeps the pending address (`new_email`), and it is shown beside the current one.
  - **The two links.** The first one opened says: "One more step: open the link we sent to your other address." The second says the email has changed and moves on to Settings.
  - The token is refreshed, so `GET /v1/me` reads the new address (the backend takes it from each token).
  - Refusals come in the server's words, via the auth catalog (`features/auth/copy.ts`): an address in use, an invalid address, too many requests.
- **Password, for an account that has one** (an email-and-password identity). An account that signs in only with Google or Facebook sees "You sign in with Google." and no password control.
  - Change password opens a dialog (Modal) that asks for the new password. Saving calls `updateUser({ password })`.
  - **The sign-in server decides whether a code is needed** (S5). Where its policy asks for reauthentication, it refuses with `reauthentication_needed`. The dialog then has a code emailed to the account (`reauthenticate()`), says why ("To keep your account safe, we sent a code to {email}."), keeps the password typed, and sends it again with the code (`updateUser({ password, nonce })`).
  - Verified against the real server (2026-12-07): a code the server does not ask for is not checked by it, so the dialog never asks for one.
  - Refusals:
    - a wrong or expired code, with "Send a new code";
    - a password too weak, the server's rule, as at sign-up;
    - the same as before.
  - Success closes the dialog with "Password changed", and focus returns to Change password.

### 4.3 Answers

- **How much Eulen thinks first.** A Select with the levels `GET /v1/capabilities` publishes, in its order and with the composer's words (`20-chat.md` §10).
  - A level outside the plan shows "Not in your plan" and cannot be chosen, as in the composer (C9).
  - It writes `reasoning_default`, the same value the composer's Thinking control shows, so the two always agree.
- **Council's level** (`council_reasoning_default`) appears only where the plan has Council (`capabilities.council`): absent otherwise, never greyed (blueprint §4.6).
- **Search the web when it helps** (`web_search_enabled`). A Switch, with the line "Web searches have their own allowance." The allowance itself is the plans brief's to show.
- **Continue when your allowance is back** (`auto_resume`, on for every account by the founder's decision of 2026-12-13). A Switch, with the line "If you’ve used your allowance, a message you send waits and is sent when there’s room again, and a task that couldn’t run tries again then if its schedule allows. Turn this off to be told right away instead." (A task's run is retried at that instant only when it falls before the task's next run and its deadline, eulen-backend `agent/tasks.py`.) On, a message the window cannot hold waits in its thread's queue and names when it sends (20-chat.md §5.4); off, it is refused and the student is offered extra credits where the plan allows. No gate: it changes when the allowance is used, never how much there is.
- **Time zone** (§5).

### 4.4 Study groups

"How you appear in your study groups": Automatic (from activity), Busy, Appear offline (`PUT /v1/me/presence`, `presence_mode`). It is a Radio group, saved at once and undone with a failure toast if refused. It is shown to every account, because a student is invited before they first open a group.

### 4.5 Notifications

- **One group per kind**, named as the emails' own footers name them (`components/AuthEmail.md` §7.2), holding two Switches: **In Eulen** (`channel: in_app`) and **Email** (`channel: email`), from `GET /v1/notifications/preferences`. Each saves at once, optimistically, and is undone with a failure toast.
- **What In Eulen does**, true to the backend: when a notification is raised, the switch decides whether it is kept for the notification centre's feed (`record_for` stores `in_app`, and `GET /v1/notifications` lists only those) and streamed. Turning it off stops new ones of that kind; what is already in the feed stays. After a change the feed and its unread count are read again.
- **Kinds the plan cannot produce are absent** (S9, read from `GET /v1/capabilities`):
  - Council results without Council;
  - task results without agent tasks;
  - the weekly recap without the recap.
- **Account emails are not listed.** Confirmations, codes and resets cannot be turned off, and the section says so in one line.
- **Linked to** as `/settings#notifications` from the notification centre: the section is brought into view once its switches have loaded, and its heading is focused.

### 4.6 Delete account

- **The section states what happens**, true to `DELETE /v1/me`:
  - The account and everything in it disappear from view at once.
  - A paid plan on a card is cancelled.
  - The student leaves their study groups.
  - Their scheduled tasks stop.
- **Delete account** (destructive) opens the Modal's destructive confirmation, naming the account's email: "Delete the account {email}?", with "Delete account" and "Keep account".
- **On success**, Eulen signs out on this device and lands on `/sign-in` with "Your account was deleted." There is no undo: the backend offers none, and the dialog says so.

### 4.7 Memory

What Eulen remembers about the student (blueprint §6.6): every fact it holds, in the words it is shown, each correctable and forgettable. Reached at `/settings#memory`, a stable address for any screen that mentions what Eulen remembers; the section is brought into view once it has loaded, and its heading is focused.

- **Add.** "Tell Eulen something to remember" (a Textarea, up to `MAX_FACT_LENGTH`, 500 characters, counted), with "Use in every answer" (`applies_to_every_answer`, for how every answer should be shaped), then Add. What it depends on is left to the backend, which ties a new fact to the university or major its words name (S13). Success clears the field and says "Eulen will remember this". The add is never repeated on the student's behalf: a lost answer may have stored it, and a second would store it twice; the words stay in the field.
- **Full** (`limit`, the same on every plan, 200). At the limit the form is replaced by "Memory is full. Eulen keeps up to 200 things about you. Forget one you no longer need to add another." No upgrade is offered, because none raises it. If the backend refuses an add anyway (`409 memory_full`, another tab filled it), its own words show under the field, with the text kept.
- **The list**, most recently changed first, as the backend orders it. Each fact: its words (`dir="auto"`, line breaks kept), a quieter line saying what it depends on ("While you study {major} at {university}") and "Used in every answer" where that applies, then Edit and Forget.
- **Set aside** (blueprint §5.10, `applies_now: false`). Facts that depend on a university or major the student has left are listed apart, under "Not in use now", with the line "These depend on a university or major you've moved on from. Eulen keeps them in case you go back, and you can bring any of them back now." Each says where it came from ("From when you were at {university}") and offers **Still true of me**, which makes it apply always (`depends_on: general`) and moves it, with focus, into the list in use.
- **Edit**, in place: the words (focused), **Applies** (Always; While I'm at {university}; While I study {major}; both), offered only for what the profile names now, and "Use in every answer". Save is enabled once something changed and sends only what changed. Cancel or Save returns focus to Edit. A refusal is said under the words: "Your profile doesn't name that university or major now" when the profile changed meanwhile (`invalid_scope`).
- **Forget** asks once (S12): "Forget this?", "Eulen won't remember it any more. This can't be undone.", Forget and Keep. Afterwards focus moves to the next fact's Edit, or the one before.
- **Empty.** "Nothing yet. As you talk with Eulen, what it learns about you appears here. You can also tell it something yourself." Never a prompt to fill it in.

## 5. Time zone (S11)

- The backend schedules tasks and counts streak days in a stored IANA zone (`MeResponse.timezone`), "set from the device, once" (`PreferencesPatch.timezone`). Today the client never sets it.
- **When it is null**, the device's zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) is saved in the background after sign-in, once.
- **Settings shows the stored zone in words** ("Time zone: Cairo"). When this device is in another zone, it offers "Use this device's time zone ({zone})". Nothing changes silently after the first time: a student travelling for a week should not have their deadlines moved.

## 6. Account states (S7)

- **Detection.** `GET /v1/me` is the account's own read and is made on every signed-in page, so `SignedInScope` reads its failure codes.
- **What takes the workspace's place.** One of these, in the public frame's single column: the mark, the language, one primary action.

| Code | State | Words | Action |
|---|---|---|---|
| `captcha_required` | One more step before the account is made | "One more step. Confirm you're a person to finish setting up your account." | the security check (Turnstile, as at sign-in), then Continue, which reads `/v1/me` again with `X-Turnstile-Token`, then shows the workspace and reads everything again |
| `account_restricted` | The account can't be made from here | "We can't set up your account from this connection. Try again later, or from another network." | Try again; Sign out |
| `account_deleted` | The account was deleted | "This account was deleted." | Sign out |

- **The client layer** gains one explicit option for this: `turnstileToken` on `ApiClient.request`, sent as `X-Turnstile-Token`, which the backend's CORS already allows (`security/headers.py`). It is a critical-path change (`CLAUDE.md` §7.5), tested at the header level.

## 7. Motion and sound

- **Motion:** none new.
  - Forms open in place with no animation.
  - The dialog is the Modal's.
  - Switches and radios are their own.
- **Sound:**
  - Saving plays the button's `success`, subtle.
  - A failure toast plays its `error`.
  - Delete account's confirmation plays `close`, strong (`12-design-system.md` §8, destructive confirmation).

## 8. States

| Area | States |
|---|---|
| The page | loading (placeholders in each section's place); the account failed to load (in place, Try again, the reference); offline (each control says it can't connect, keeps what was typed) |
| Picture | none (initials); uploading (progress); refused before upload (the limit); refused by the server (its words); suspended; removing |
| Profile form | unchanged; changed; saving; saved; saved with a context message; refused (under the field); failed (toast, Try again) |
| Email | current; form open; sending; waiting for both confirmations (pending address shown); one confirmed; changed; refused |
| Password | none (OAuth only); dialog: sending code; code sent; saving; wrong code; weak; same; failed; changed |
| Answers, presence, notifications | as the existing switches: optimistic, undone with a failure toast; a locked level |
| Memory | loading (placeholders); failed to load (in place, Try again, the reference); empty; listed; some set aside; full; adding; add refused (under the field: full, or not taken); editing; saving; edit refused (under the field); forgetting (confirmation, pending); forgotten; bringing back; any write failed or offline (toast, its words, Try again where repeating is safe) |
| Delete | idle; confirming; deleting; failed (toast, the account stays); deleted (signed out) |
| Account states | challenged (check loading, failed to load, refused); restricted; deleted |

Both languages and both directions in every row. Emails, codes and zone names stay in their own direction (`<bdi>`).

## 9. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| S1 | One page or sub-pages | one page, sections in the order of §3 | Ten short sections read faster than ten addresses; each section is a heading a screen reader can jump to. |
| S2 | When things save | choices at once; typed text with Save; sign-in changes through a short flow | Instant for reversible choices; a form for words, which are often typed in several attempts. |
| S3 | University and major | free text, as the backend resolves it; no list | The backend owns resolution (`ProfilePatch`); a client list would be a second source that drifts. |
| S4 | Email change | the sign-in server's secure change, confirmed from both addresses; `/verify` finishes `email_change` links | No new backend; both inboxes protect the account from a session left open. |
| S5 | Password change | the new password, with an emailed code **when the sign-in server asks for one** (`reauthentication_needed`) | The first design asked for a code every time. Against the real server (GoTrue, as eulen-backend configures it) a code it does not ask for is never checked, so asking would only look like protection. **Founder decision, 2026-12-07: the server asks.** eulen-backend sets `GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_REAUTHENTICATION=true` (#161), and its sign-in server refuses to start without it, so a password change from a session over a day old needs the emailed code; a fresher session changes it directly. The real-sign-in-server tests run with the same setting. |
| S6 | Deleting | a destructive confirmation, no undo, signed out after | The backend deletes with no restore; an undo would promise what does not exist. |
| S7 | Account states | a screen in place of the workspace for `captcha_required`, `account_restricted`, `account_deleted` | Each left the workspace broken with nothing to do. |
| S8 | Presence | always shown, three choices | An invitation can come before the first group. |
| S9 | Which email kinds | only those the plan can produce | Same rule as the rail: absent, not greyed (blueprint §4.6). |
| S10 | In-app notification switches | **revised 2026-12-09**: shown, beside Email, for every kind the plan can produce | First "not yet", while no screen showed in-app notifications. The notification centre now does, so each kind gets both switches; the backend decides from them what reaches the feed. |
| S11 | Time zone | saved from the device once; changed only by the student after | Tasks and streaks need a stored zone; moving it silently would move deadlines. |
| S12 | Forgetting a fact | a destructive confirmation; no undo | The backend's delete is real and final (blueprint §4.6), which is the point of the button. A client-side delay before the delete would offer Undo, but a page closed meanwhile would leave a fact the student was told was forgotten; re-creating it would change who wrote it and its history. So it asks once, and says it can't be undone. |
| S13 | Where a new fact applies | left to the backend on Add; chosen in Edit | Unstated, the backend ties a fact to the university or major its words name, and the list then shows it. A choice preset to "Always" would override that silently; one left unset would read as a question. Edit offers the choice with the fact's real value selected. |
| S14 | Memory's limit | read from the backend (`limit`, eulen-backend #171) and stated before typing at the limit | The panel says it is full before a student writes something the backend would refuse, and never offers to buy room, because the limit is the same on every plan. |
