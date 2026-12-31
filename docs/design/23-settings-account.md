# Settings and the account: design brief

- **Status:** written 2026-12-07 under the founders' instruction of that day to bring Settings & Account to a complete, production-ready state. **Approved by the founders on 2026-12-09**: decisions S1–S11 were approved in advance that day, with the authority to complete the area, which added Memory (§4.7, S12–S14) and the in-app notification switches (§4.5, S10 revised) the same day under that approval. **Composed as contents and chapters on 2026-12-17** at the founders' instruction of that day (§3, S1 as it now stands, S15–S16); the composition awaits their review.
- **Within:** "Quiet Editorial" (`02-direction.md`), the identity docs, the foundations (`05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`, `12-design-system.md`), the spine (`03-ia-map.md`) and the workspace (`19-workspace-architecture.md`, `20-chat.md`), whose decisions it does not change. Its composition (§3) added to one of them: three steps of the spacing scale and Settings' own frame (`05-layout.md` §3, §8, §10).
- **Sources, read for this brief:** `eulen-backend` at `a0b95e2a`:
  - `EULEN_UX_BLUEPRINT.md` §4.5, §5.3, §5.10, §9.1–§9.6, §9.9;
  - `eulen/accounts/schemas.py` (`MeResponse`, `ProfilePatch`, `PreferencesPatch`, `SignalResponse`), `router.py` (`/v1/me`, `/v1/me/profile`, `/v1/me/preferences`, `DELETE /v1/me`, the picture routes), `dependencies.py` (`_provision`: the abuse ladder at account creation, `captcha_required`, `account_restricted`, `account_deleted`; the email synced from each token), `security/turnstile.py`, `security/headers.py`, `send_email_hook.py` (`email_change`, `reauthentication` sent);
  - `eulen/agent/router.py` (`PUT /v1/me/presence`), `eulen/retention/router.py` (`/v1/notifications/preferences`, `/v1/notifications`), `eulen/services/notifications.py` (`record_for`: the in-app switch decides, when a notification is raised, whether it is kept for the feed), `eulen/accounts/entitlements.py`;
  - for Memory (2026-12-09): `EULEN_UX_BLUEPRINT.md` §5.10, §6.6, §8 (the empty panel), §9.5; `eulen/memory/router.py` (`GET/POST /v1/memories`, `PATCH/DELETE /v1/memories/{id}`; `limit` added in eulen-backend #171), `eulen/memory/models.py` (`MemoryAnchor`, `MAX_FACT_LENGTH`), `eulen/memory/service.py` (`PER_USER_CEILING`, `held`), `eulen/accounts/copy.py` (`MEMORY_FULL`);
  - `vendors/supabase_auth/config/auth.env.example` (secure email change on; email and password, Google and Facebook in this client).
- **This repository:** `src/features/shell/SettingsScreen.tsx`, `src/features/preferences/`, `src/features/people/` (picture upload and presence mode, built but used only by the playground), `src/lib/auth/`, `src/features/auth/`, `components/AuthEmail.md` §4.3 (the new-address, change-confirmation and verification-code messages, already designed).
- **Not here:**
  - **Plans and billing.** Their own brief and session own them (eulen-frontend #63), including what "Plan and usage" leads to; Settings holds the way there, in its Account chapter (§3).
  - **The notification centre itself** (the feed and its count): its own work, in the workspace (`src/features/notifications/`). Settings holds only the switches that decide what reaches it (§4.5).
  - **Setup.** It has its own brief (`47-setup.md`). Settings is where those fields are edited afterwards (blueprint §5.10).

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
- **How:** one page, in five chapters a student can hold in mind, each made of the parts they come for, with the page's contents above them (§3). Each change saves where it is made, and says that it did.
  - **Quick choices save at once**, as the switches already do.
  - **Several words are typed:** a short form with Save.
  - **Anything that touches sign-in** asks for a code first.
  - **Deleting the account** asks once, naming what happens.
  - **The account states** take the place of the workspace until resolved, each with one way forward.
- **What:** the chapters of §3, the account states of §6, and the time zone kept in step with the device (§5).

## 2. People and moments

| Moment | What the design must make easy |
|---|---|
| A student starts a new term, or changes major | saying so in one place, and seeing that Eulen took it in |
| A student signs up on a campus network | getting in, with one extra step at most, explained |
| A student changes their email or password | doing it safely, without being locked out halfway |
| A student wants fewer emails | finding the one switch for each kind |
| A student leaves | deleting the account without a support ticket, knowing what it does |

## 3. Composition

Settings reads as a short book about the account, which is the direction's own picture of Eulen ("a well-made study book", `02-direction.md` §3): its contents on one line where the page is wide, then five chapters, each a spread of a margin beside a column (`05-layout.md` §10). Structure is space and hairlines; nothing is boxed or raised, and no color is used that the rest of the workspace does not use.

### 3.1 The contents

The chapters by number and name, each a link to its place on the page (`/settings#eulen`), with no label of their own on the page (founder instruction, 2026-12-17: the line is its names alone). It is a navigation landmark named for assistive technology by the page's title ("Settings", «الإعدادات»). It is shown only where the chapters' margins stand beside their columns (§3.4); in narrower space, phones included, the page is the chapters alone, each still its own address and heading. Its names lie under the sliding highlight (`09-motion.md` §4.10). The numbers are two digits in the interface's own (`01`, `٠١`); they are drawn for the eye, and the list numbers its items for assistive technology. Choosing a chapter names it in the address in place of the page's own step in the history, not after it: Back leaves Settings, as it always did, rather than undoing a move down the page.

### 3.2 The chapters

| # | Chapter (its address) | Its parts | Saves |
|---|---|---|---|
| 01 | **Profile** (`/settings#profile`, from the chat's context line, `20-chat.md` §16) | The picture beside the name and studies the account holds now, then the details: name, where you live, role, country, then the studies the role has (§4.1). **Study groups:** how others see you (§4.4) | the picture at once; the details with Save; how others see you at once |
| 02 | **Eulen** (`/settings#eulen`) | **Answers:** how much Eulen thinks first, Council's level where the plan has Council, searching the web, continuing when the allowance is back, the time zone (§4.3, §5). **Memory** (`/settings#memory`): what Eulen remembers, in its words (§4.7) | at once; Memory with Add and Save, forgetting after a confirmation |
| 03 | **Look and sound** (`/settings#look`) | **Language.** **Display** (this browser): appearance and contrast. **Sounds and motion** | at once |
| 04 | **Notifications** (`/settings#notifications`, from the notification centre) | each kind of notification, in Eulen and by email (§4.5) | at once |
| 05 | **Account** (`/settings#account`) | **Email and password** (§4.2). **Plan and usage:** the way to `/plan`. **Help** (`/settings#help`, from the account menu; §4.8). **Delete account,** last (§4.6) | each through its own short flow; deleting after a confirmation |

- **Order:** who the student is; how Eulen works for them; how it looks and sounds; what it tells them; and the account itself, with leaving it last (serial position, `CLAUDE.md` §4.2).
- **Five, not eleven.** The parts are the same ones as before; gathered under five names, the page is held in mind as a few chunks (`CLAUDE.md` §4.2, Memory), and each name says what is behind it in one line.
- **A chapter's head:** its number, its name as a level-2 heading (`title-1`) and one line saying what it holds. The number is set at the name's size, in the regular weight and the secondary color: the two differ by weight and tone, not by scale. It is hidden from assistive technology, which has the heading.
- **A chapter's parts** stand one under the other behind a hairline. A part with a name of its own has a level-3 heading (`title-3`); a chapter's opening has none.
- **A chapter's rule** is a hairline across the page whose start is in ink: the margin's width where the margin stands beside the column, a short stroke (3 rem) where it stands above.

### 3.3 Choices as cards

A choice among two or three that saves at once is drawn as the Radio's cards (`components/Radio.md`), so the options are seen side by side: the language; the appearance, each with the icon the rail's own shortcut uses (the device, the sun, the moon); the contrast; and how others see you, whose cards carry their line of explanation. A choice inside a form with Save (the role) stays a plain radio.

### 3.4 In the space it has

Decided by the page's own width, never the device (`05-layout.md` §5):

| The page has | Layout |
|---|---|
| 61.5 rem or more | A chapter's head in a margin of 15 rem beside its column, which is 43 rem at most: three cards across, each one's name on a line. The head is held in place while its chapter is read. The contents' names stand in the column, the margin above them left empty |
| less | The head above the column; no contents |
| 34 rem or more | A kind of notification keeps one line, its two places in columns (§4.5); a fact's actions stand at its line's end (§4.7) |
| room for two fields of 16 rem | Fields two across, never three, which would part a pair (university and major) |

### 3.5 An address

Each chapter, and Memory, can be linked to. A part the address names is brought into view once its own content has loaded, and its heading takes focus, so a keyboard or screen-reader user starts there too. It comes to rest with its rule where the page's content begins. Once for each naming, however often the part's own content is read again (a failed read tried again, a read repeated when the window is looked at). It is then **kept where it was brought** while the rest of the page takes shape, and goes on being kept while its own content is read again (S16).

**The student's own move ends all of it,** from the moment the part is named: a wheel, a touch, a key, a press, or an activation however it is made (a screen reader's or a voice's arrives as a click alone). A key that does nothing alone is not a move: one held for another, or pressed to change the keyboard's language, as a student writing in Arabic and English does while a page loads. One who has gone elsewhere on the page while the part was still loading is not taken to it, and one who has moved on since it arrived is not brought back. A scroll that is not the page's own (a script's, a screen reader's, a voice's) ends the keeping too.

**A scroll does not say whose it is, so the page's size does.** A scroll that finds the part away from its place once the page has changed size is the page taking shape, and the part is brought back. One that finds it away with the page the size it was is someone else's (S16).

**On the way to a part, more arriving sends the travel on** to where the part now is, rather than ending it with a jump. The travel's own steps are not judged. A scroll that ends with the part away from its place and the page the size it was has been cut short by someone else, and the page is left where that put it (S16).

The page's own code is the only thing that brings a part into view. No element carries the address as its `id`, so a browser's own handling of an address's fragment finds nothing to scroll to, and the part rests in the same place in every browser (S16).

## 4. Behavior, by part

### 4.1 Profile

- **The picture:**
  - It shows over the initials (`components/Avatar.md`), with Change picture and Remove, beside the name and the studies the account holds now ("Mechanical Engineering at Cairo University", or whichever of the two it names; the email where there is no name). Those follow what is saved in the form below, so a student sees that Eulen took a change in.
  - The line naming a picture's limits is read after the page is drawn. Its place is kept from the start, so nothing under the profile moves when it arrives.
  - The file picker accepts only `GET /v1/capabilities/pictures`'s types. A file over `max_bytes` or under `min_side` is refused in place before any upload, naming the limit in the interface's digits.
  - The upload shows its progress on the button (`ApiClient.upload`).
  - Remove is immediate. The provider's picture or the initials return, and the toast offers no undo, because nothing is lost: the student can upload again.
  - With `picture_suspended`, Change picture is replaced by a line saying pictures can't be changed on this account for now; Remove stays.
- **Name, studies, role, residence:**
  - One form: Name and Where you live (two across where there is room, §3.4), Role (Student, Lecturer, Researcher), Country, then what the role has: University, Major and Year of study for a student, University for a lecturer, University and Major for a researcher. Under University, a student or lecturer may tick "My university isn’t listed" (`47-setup.md` S3), which clears and turns off the list and hides Major. What the role requires (`47-setup.md` §3) cannot be saved empty, and says so under its field; a name on its own always can.
  - University and major are picked from the catalogue, never typed (`46-courses.md` §4.1). Another university clears the major. A role that has no major or year drops them. An empty optional field clears it (`null`).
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
- **Other devices** (S18). "Sign out other devices" ends every other session of the account (`signOut({ scope: "others" })`) and keeps this one. It asks nothing first, since nothing is lost, and says when it is done. A device open at that moment runs on its access token until that ends, an hour at most (`GOTRUE_JWT_EXP`), and the toast says so.

### 4.3 Answers

- **How much Eulen thinks first.** A Select with the levels `GET /v1/capabilities` publishes, in its order and with the composer's words (`20-chat.md` §10).
  - A level outside the plan shows "Not in your plan" and cannot be chosen, as in the composer (C9).
  - It writes `reasoning_default`, the same value the composer's Thinking control shows, so the two always agree.
- **Council's level** (`council_reasoning_default`) appears only where the plan has Council (`capabilities.council`): absent otherwise, never greyed (blueprint §4.6).
- **Search the web when it helps** (`web_search_enabled`). A Switch, with the line "Web searches have their own allowance." The allowance itself is the plans brief's to show.
  - **Until the Terms of 8 February 2027** (founder decision of 2026-12-31: web search on by default from then), someone whose web search is off without their having chosen that sees a line under the switch: "From February 8, 2027, I’ll search the web unless you keep this off.", with **Keep it off**. It saves "off" as their choice, which the default never overrides; the line then goes and focus moves to the switch. Shown while the backend publishes `web_search_on_from`.
- **Continue when your allowance is back** (`auto_resume`, on for every account by the founder's decision of 2026-12-13). A Switch, with the line "If you’ve used your allowance, a message you send waits and is sent when there’s room again, and a task that couldn’t run tries again then if its schedule allows. Turn this off to be told right away instead." (A task's run is retried at that instant only when it falls before the task's next run and its deadline, eulen-backend `agent/tasks.py`.) On, a message the window cannot hold waits in its thread's queue and names when it sends (20-chat.md §5.4); off, it is refused and the student is offered extra credits where the plan allows. No gate: it changes when the allowance is used, never how much there is.
- **Time zone** (§5).

### 4.4 Study groups

"How you appear in your study groups": Automatic (from activity), Busy, Appear offline (`PUT /v1/me/presence`, `presence_mode`). It is a Radio group drawn as cards (§3.3), each with its line saying what others then see, saved at once and undone with a failure toast if refused. It is shown to every account, because a student is invited before they first open a group. It is a part of the Profile chapter: it is how the student appears to others, as their picture and name are.

### 4.5 Notifications

- **One line per kind**, named as the emails' own footers name them (`components/AuthEmail.md` §7.2), with two Switches: **In Eulen** (`channel: in_app`) and **Email** (`channel: email`), from `GET /v1/notifications/preferences`. Each saves at once, optimistically, and is undone with a failure toast.
- **Read as a group.** Each line is a group named by its kind, and each switch is named by its place, so it is read "Usage window, In Eulen". Where the page has 34 rem, the two places stand once above their columns and every kind keeps one line; in narrower space each switch has its place's name beside it, under the kind's name. The place's name is the switch's own label either way: drawn beside it in narrow space, where pressing the words turns the switch, and kept for assistive technology alone in wide space, where the switch keeps a whole target's width (`05-layout.md` §7).
- **What In Eulen does**, true to the backend: when a notification is raised, the switch decides whether it is kept for the notification centre's feed (`record_for` stores `in_app`, and `GET /v1/notifications` lists only those) and streamed. Turning it off stops new ones of that kind; what is already in the feed stays. After a change the feed and its unread count are read again.
- **Kinds the plan cannot produce are absent** (S9, read from `GET /v1/capabilities`):
  - Council results without Council;
  - task results without agent tasks;
  - the weekly recap without the recap;
  - streak milestones without a Dashboard.
- **The study reminder** (S17) is chosen above the kinds: a time on the student's own clock, saved at once. Its line of switches is there only while a time is set.
- **Account emails are not listed.** Confirmations, codes and resets cannot be turned off, and the chapter says so in one line under the kinds.
- **Linked to** as `/settings#notifications` from the notification centre: the chapter is brought into view once its switches have loaded, and its heading is focused (§3.5).

### 4.6 Delete account

- **The section states what happens**, true to `DELETE /v1/me`:
  - The account and everything in it disappear from view at once.
  - A paid plan on a card is cancelled.
  - The student leaves their study groups.
  - Their scheduled tasks stop.
- **Delete account** (destructive) opens the Modal's destructive confirmation, naming the account's email: "Delete the account {email}?", with "Delete account" and "Keep account".
- **On success**, Eulen signs out on this device and lands on `/sign-in` with "Your account was deleted." There is no undo: the backend offers none, and the dialog says so.

### 4.7 Memory

What Eulen remembers about the student (blueprint §6.6): every fact it holds, in the words it is shown, each correctable and forgettable. Reached at `/settings#memory`, a stable address for any screen that mentions what Eulen remembers; the part is brought into view once it has loaded, and its heading is focused (§3.5).

- **Add.** "Tell Eulen something to remember" (a Textarea, up to `MAX_FACT_LENGTH`, 500 characters, counted), with "Use in every answer" (`applies_to_every_answer`, for how every answer should be shaped), then Add. What it depends on is left to the backend, which ties a new fact to the university or major its words name (S13). Success clears the field and says "Eulen will remember this". The add is never repeated on the student's behalf: a lost answer may have stored it, and a second would store it twice; the words stay in the field.
- **Full** (`limit`, the same on every plan, 200). At the limit the form is replaced by "Memory is full. Eulen keeps up to 200 things about you. Forget one you no longer need to add another." No upgrade is offered, because none raises it. If the backend refuses an add anyway (`409 memory_full`, another tab filled it), its own words show under the field, with the text kept.
- **The list**, most recently changed first, as the backend orders it. Each fact: its words (`dir="auto"`, line breaks kept), a quieter line saying what it depends on ("While you study {major} at {university}") and "Used in every answer" where that applies, then Edit and Forget: at the line's end where the page has 34 rem, under the words in narrower space.
- **Set aside** (blueprint §5.10, `applies_now: false`). Facts that depend on a university or major the student has left are listed apart, under "Not in use now", with the line "These depend on a university or major you've moved on from. Eulen keeps them in case you go back, and you can bring any of them back now." Each says where it came from ("From when you were at {university}") and offers **Still true of me**, which makes it apply always (`depends_on: general`) and moves it, with focus, into the list in use.
- **Edit**, in place: the words (focused), **Applies** (Always; While I'm at {university}; While I study {major}; both), offered only for what the profile names now, and "Use in every answer". Save is enabled once something changed and sends only what changed. Cancel or Save returns focus to Edit. A refusal is said under the words: "Your profile doesn't name that university or major now" when the profile changed meanwhile (`invalid_scope`).
- **Forget** asks once (S12): "Forget this?", "Eulen won't remember it any more. This can't be undone.", Forget and Keep. Afterwards focus moves to the next fact's Edit, or the one before.
- **Empty.** "Nothing yet. As you talk with Eulen, what it learns about you appears here. You can also tell it something yourself." Never a prompt to fill it in.

### 4.8 Help

One sentence and one address, `support@eulen.ai` as a mail link (S19), in the Account chapter before Delete account, and on the page that is left when the account did not load. **Get help** in the account menu leads here. The backend's own words send a student to support ("Contact support if this looks wrong"), and a failure shows a reference: this is where both can be taken.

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
| `account_restricted` | The account can't be made from here | "Eulen can't create an account from here right now. Try again later, or on another device or network." | Try again; Sign out |
| `account_deleted` | The account was deleted | "This account was deleted." | Sign out |
| `account_suspended`, `account_closed` | Eulen has shut the account out, also in the middle of a visit (`54-site-legal-texts.md` §6) | That it is suspended or closed, that the email says why, and who looks at it again | Go to billing (which page opens is the backend's choice: the cancellation alone for a plan that renews); Cancel your plan (suspended only: a closed account's plan no longer renews); Sign out; Delete account: all the backend still allows |

- **The device's part** (2026-12-25, founder decision; eulen-backend `EULEN_BACKEND_ARCHITECTURE.md` §32.148). The backend counts the accounts opened on one device in a day: from the fourth on it asks for the check, and after fifty it refuses. So until this device has seen the account set up, the account's own read carries `X-Device-Signal`, a hash worked out on the device alone (`src/lib/device-signal.ts`), and `SetupGate` holds everything else back until that read is answered. Two phones of one model, set up alike, can give the same hash, which is why three accounts bring a question and not a refusal. A device that gives none within three seconds is let through without one.
- **The client layer** gains one explicit option for this: `turnstileToken` on `ApiClient.request`, sent as `X-Turnstile-Token`, which the backend's CORS already allows (`security/headers.py`). It is a critical-path change (`CLAUDE.md` §7.5), tested at the header level.

## 7. Motion and sound

- **Motion:** nothing of the page's own performs; two movements have a job.
  - The contents' highlight slides between the chapters' names (`09-motion.md` §4.10): where the pointer or the keyboard is.
  - A chapter chosen from the contents is travelled to (the browser's own smooth scroll), so the student sees where it lies on the page; at once where motion is reduced (`09-motion.md` §5). A page opened at an address is there at once.
  - A chapter's head is held in its margin while its chapter is read: it does not move, the page moves past it.
  - Forms open in place with no animation. The dialog is the Modal's. Switches, radios and cards are their own.
- **Sound:**
  - A chapter chosen from the contents plays `navigate`, subtle, as a link does (`15-sound.md` §4).
  - Saving plays the button's `success`, subtle.
  - A failure toast plays its `error`.
  - Delete account's confirmation plays `close`, strong (`12-design-system.md` §8, destructive confirmation).

## 8. States

| Area | States |
|---|---|
| The page | loading (the contents and the chapters keep their places, with a placeholder where each part will be, and the page is marked busy for assistive technology; opened with the account already known, only the chapters after the first are held, for the page’s first frame, so the press that opens it is answered within its budget); the account failed to load (said once, in place, with Try again and the reference; the display's own part stays, since it is this browser's and may be what makes the page readable, and so does the way to Plan and usage, which needs nothing of the account); offline (each control says it can't connect, keeps what was typed) |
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
| S1 | One page or sub-pages | one page, in the five chapters of §3, with its contents above them | One page reads faster than ten addresses; five chapters are held in mind where eleven equal sections were not. Each chapter and each named part is a heading a screen reader can jump to, and the contents take a student to any chapter. |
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
| S15 | How the page is composed | contents on one line, then a spread per chapter: its number, name and one line held in a margin, its parts in a column; space and hairlines, a chapter's rule starting in ink; choices of two or three as cards; a notification kind on one line | **Founder instruction, 2026-12-17:** raise the page's structure, arrangement, spacing, alignment and hierarchy to an art-directed standard, within Eulen's identity and with every function kept. The composition is the direction's own image made literal (`02-direction.md` §3): a contents line, numbered chapters, margins. It adds no color, material or motion language: ink, paper, hairlines, the sliding highlight and the existing type roles. Three spacing steps were added for it (`05-layout.md` §3). |
| S16 | A part the address names | brought into view once for each naming, and kept where it was brought while the page takes shape; all of it ended by the student's own move, from the moment the part is named | Measured on the real backend: a chapter below Memory arrived in view and was then pushed 430 px down when the facts loaded, and one below the profile 25 px when the picture's limits did. Scroll anchoring did not hold it in Chromium, and Safari has none. The page's size is watched instead, and the part brought back before the change is painted. The first wheel, touch, key, press or activation ends it, and so does a scroll that is not the page's own, so a student who has moved on is never pulled back, and one who went elsewhere while the part loaded is never taken to it. The record of a naming is the page's, not the part's, so it holds whichever part is drawn when: a part whose content is read again does not arrive twice, and goes on being kept in place meanwhile, by the size the page had when it was last brought into view. **A scroll is judged by the page's size, never alone.** Answers land within a frame of each other, so the scroll that brought the part back after one is reported once the next has already pushed it. Taken for someone else's, it ended the keeping: on CI (run 49965235408, Firefox, 2026-12-17) five answers landed within 52 ms of a chapter's arrival and the chapter was left 287.67 px away, and the same order of events leaves it away in every engine (`e2e/backend/settings.spec.ts` makes that order itself). A scroll that finds the part away once the page has changed size is therefore the page's doing, and only one that finds it away with the page as it was ends the keeping. (Where someone else's scroll and a change of size fall in the same frame, that scroll is undone once, and its next one ends the keeping: the two cannot be told apart.) **A travel is redirected, never interrupted, and judged only at its end** (measured in Chromium, Firefox and WebKit, 2026-12-17). More arriving on the way sends the travel on to where the part now is, which ends exactly there in all three. Ending it with a jump is worse motion, and can miss: on a bare page, an instant scroll in the middle of a smooth one ended 53 to 171 px past the place asked for in Chromium, which went on applying the scroll it was making. (Settings' own column did not show that miss in the test browsers; the rule does not rest on it.) A travel begun in the middle of another first carries on the old way, 105 to 138 px in Chromium and Firefox, so a step that takes the part farther is no sign of a stranger. `scrollend` is reported once, at the end of the last scroll, in all three, and within 15 ms of an instant scroll that cuts a travel short: a travel that ends away from the part with the page as it was has been cut short, and before this was heard, such a travel left the keeping deaf to every later scroll and the page was pulled back at its next change of size. The end is only remembered, with where the column stood, and acted on when the page next changes size (the page then stays where it was put): the end heard may be an earlier scroll's, the student's wheel a moment before or the travel's own first leg, and a later step that finds the column somewhere else then forgets it. A step that finds the column where the end left it does not: WebKit reports a scroll after its end, Chromium and Firefox before it (logged on Settings' own column, 2026-12-17), and taking that late report for the travel going on pulled WebKit's page back. **A key that does nothing alone is not the student's move:** a modifier pressed to change the keyboard's language while the page loaded ended the naming, and the part was never brought into view. **No element has the address as its `id`.** With one, the router brought the part's place into view before the part had loaded, a first jump before the real one, and WebKit, laying the page out again after the part arrived, scrolled the element the address names to another place: its first content against the edge, its rule and the space above it out of view (traced 2026-12-17: 73 px higher than where Chromium left it). With no such element, the page's own code alone decides where a part rests, once, the same in every browser (`e2e/backend/settings.spec.ts`). |
| S17 | The study reminder (founder instruction, 2026-12-23) | a time picker at the head of Notifications, off until a time is chosen, with "Turn off reminder" once one is; its two switches appear then; every plan; needs a time zone | one control says both whether and when; no time is suggested, because a default would be Eulen's choice rather than the student's |
| S18 | Signing out elsewhere | one button for every other device; no list of them | The need is a lab or library computer left signed in. The sign-in server names no device a student would recognize, so a list would be of dates and addresses to puzzle over. |
| S19 | Where to ask for help | an address, shown in words, in one place; no form, chat or board | An address can be copied and used from any mail account, also by someone whose Eulen does not load. |
