# Component spec: Announcement

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-02), in `src/components/announcement/`, live in the design playground at `/preview#announcement`. Remembering a dismissal (D28) is built: `src/features/announcements/` on `eulen-backend`'s announcements (founder instruction of 2026-12-03).
inputs: founder instruction of 2026-12-02; `research/2026-12-03-card-announcement-action-card-study.md`; `components/Card.md`, `Button.md`, `Toast.md`; 09-motion.md §3–§5; 15-sound.md §4; CLAUDE.md §4–§6
unknowns: which notices the product shows (03-ia-map.md). Where the slot sits is the app shell's to decide, when it is built
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.11, 2.1.1, 2.2.2, 2.3.3, 2.4.3, 2.5.8, 4.1.2, 4.1.3), WAI-ARIA region and status, HIG-PRINCIPLES

## Purpose and admission

**Used for:** a tip or a change worth knowing that stays until the student closes it, in a sidebar's footer or a page's corner.
**Not for:** feedback on something the student just did, or the outcome of work (use a `Toast`); a decision that blocks the page (a dialog); a limit or connectivity problem (the banners in 12-design-system.md §8).
**Primitive:** a `div` with the `region` role named by its title, holding a `Card`, the button family's `Button` or `ButtonLink` and `IconButton`.

## Anatomy

Media (optional, across the top, to the card's edges) · an icon in a disc (optional, decorative) · the title · a description (optional) · one action (optional, full width) · the close button (top inline-end corner; `ghost`, or `secondary` over media so it stays visible). Every part but the title is optional.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `title` | node | required | names the region |
| `description` | node | — | one or two lines of supporting words |
| `icon` | node | — | in a 2 rem disc (1.75 rem at `sm`), hidden from assistive technology |
| `media`, `mediaRatio` | node, string | —, `16 / 9` | a picture or drawing across the top; decorative unless it says otherwise; a video must not play by itself |
| `action` | `{ label, onAction }` or `{ label, href, render?, onClick? }` | — | a button, or a link drawn as a button (a router's link through `render`) |
| `dismissible` | boolean | `true` | shows the close button |
| `dismissLabel` | string | "Close" ("إغلاق") | the close button's name |
| `open`, `onOpenChange` | boolean, `(open) => void` | — | controlled; `onOpenChange(false)` when the student closes it |
| `defaultOpen` | boolean | `true` | uncontrolled |
| `size` | `sm`, `md` | `md` | 0.75 or 1 rem of padding: a narrow sidebar, or a page corner |
| `variant` | `filled`, `outline` | `filled` | `outline` where the surface around it is already filled |
| `floating` | boolean | `false` | for a page corner: the floating layers' shadow (`--elevation-float`) |

The width is the container's: it fills the sidebar or the corner box the page gives it. Remembering a dismissal is the app's job, through `eulen-backend` (§Remembering a dismissal); the component stores nothing.

## Remembering a dismissal

**Decision (D28, founder decision of 2026-12-03):** when a student closes an announcement, the dismissal is stored per account in `eulen-backend`'s database, so it stays closed on every device and in every session. **Status: built** (founder instruction of 2026-12-03), as described under §How it is built. No announcement reaches students until the app shell places the slot and operators publish one.

**Requirements:**

1. **The backend is the source of truth.** Which announcements a student sees, and which they have closed, comes from `eulen-backend` (CLAUDE.md §1.1). The device never stores a dismissal as its only record: no `localStorage`, cookie or IndexedDB in place of the database.
2. **Every announcement has a stable identifier** issued by the backend. A dismissal is keyed by account and that identifier. A changed notice that must be seen again is a new announcement with a new identifier; a dismissal never expires or reopens by itself.
3. **One per-account record, written idempotently.** Closing the same announcement twice, or from two devices at once, leaves one dismissal and returns success. The table follows the backend's per-user pattern (`UserScopedMixin`, as `notification_preferences` in `eulen/services/models.py`): it is included in the account export (`eulen/analytics/account_export.py`) and deleted with the account.
4. **A dismissed announcement is never drawn, not even for a frame.** The client renders only what the backend reports as open, so a notice closed on one device does not flash on another while data loads. The first render keeps its current rule: an announcement present when the page loads is simply there, with no entrance.
5. **Closing responds at once.** The close plays and focus moves as today (§Motion, §Accessibility contract); the write happens in the background, not before the animation.
6. **A failed write is retried and never undoes the close.** The announcement stays closed for the rest of the session, the client retries the write with the API client's retry rules (`handling-errors`), and offline it retries when the connection returns. If the write never lands, the announcement may appear again in a later session; it never reappears in front of the student who just closed it, and the failure shows no error, because nothing the student asked for was lost.
7. **The component stays storage-free.** `Announcement` keeps its `open` / `onOpenChange` API; the app layer calls the backend from `onOpenChange(false)`. No prop for storage is added.
8. **Built under the usual rules:** the backend change is delegated to a subagent and reviewed (CLAUDE.md §1.3); the integration is verified against a real running `eulen-backend`, across two sessions, as two devices (§9).

### How it is built

- **Backend** (`eulen-backend`, `eulen/retention/`): operators publish an announcement, with its title and an optional description in English and Arabic, and withdraw it, on the signed administrative surface (`POST /internal/v1/admin/announcements`, `…/{id}/withdraw`; `OPERATIONS.md`). Its id is issued by the backend and its words never change under it. `GET /v1/announcements` returns what is published, not withdrawn and not dismissed by this account, newest first, in the account's language (`language` names it). `PUT /v1/announcements/{id}/dismissal` writes one row per account and announcement (`announcement_dismissals`, primary key `(user_id, announcement_id)`, `ON CONFLICT DO NOTHING`): a repeat, or two devices at once, succeed and leave one row with the first close's instant; an unknown id is `not_found`. The rows are in the account export and are deleted in the account deletion's own transaction.
- **API client** (`src/lib/api/`): the fetch-based client of FRONTEND_TECH_STACK.md §4, with the retry rules requirement 6 refers to (`retry.ts`).
- **App** (`src/features/announcements/`): `AnnouncementSlot` renders the newest open announcement in an `Announcement`, `open` and `onOpenChange` only. It draws nothing until the backend has answered. Closing calls `useDismissAnnouncement`, a TanStack Query mutation: the card closes at once, each attempt follows the client's retry rules, a failed round is tried again after 5 s, 10 s, 20 s and on to five minutes (six more rounds), paused while offline or hidden and resumed on reconnect, and each failed request is logged once, by the API client, with its reference (`FRONTEND_TECH_STACK.md` §4.5), never shown. What this session closed is read from those mutations, held in memory for the page's life, so a closed card does not return before the write lands. Nothing is written to `localStorage`, cookies or IndexedDB.
- **One notice per visit:** the slot keeps the notice it first showed; after it is closed, the next one shows on the slot's next mount, not in its place. If the backend stops reporting it open (closed on another device, or withdrawn), the card closes the same way, and focus inside it moves on as the close button would move it.
- **Direction:** the notice's words are in the account's language (`language` in the answer), which can differ from the interface's. They are written in that language's direction, set from the language rather than guessed from the first letter (a notice may open with a name written the other way), as a block of their own with `unicode-bidi: isolate`, so they align to their own start. The close button stays in the interface's language and direction.
- **Arrival:** the notice is simply there when the backend's answer arrives, with no entrance, as on a first render (§Motion).
- **Playground:** "Saved to your account" (`/preview#announcement`) runs the real feature against a running `eulen-backend` with a pasted access token, kept in memory only, until the app has sign-in.

**Decided 2026-12-03 by the lead, under the founders' instruction to build D28 now; the founders may revisit any of them:**

- **Audience:** every account, whatever its plan or when it signed up.
- **Timing:** published and withdrawn by an operator only; no scheduled start or end.
- **Content:** text only, a title and an optional description; the backend sends no icon, picture or action link.
- **The next notice:** after a student closes one, the next open notice appears on their next visit, not in its place at once.
- **Account deletion:** the account's dismissals are hard-deleted in the deletion's own transaction, as the founders instructed: a deliberate exception to the backend's indefinite retention, recorded in `eulen-backend` `EULEN_BACKEND_ARCHITECTURE.md` §4.6.

**Scope:** where the slot sits in the app (a sidebar footer, a page corner) belongs to the app shell's build, not to this one.

## Measurements

Card padding and gap from `Card.md` (`sm` 0.75 rem and 0.5 rem, `md` 1 rem and 0.75 rem); title `subhead` 600; description `footnote`, secondary; the close button is the `xs` IconButton (1.75 rem drawn, 44 px target), 0.5 rem from the corner; the text keeps 1.5 rem clear of it when there is no media. The action is the `sm` button, full width: `outline` on a filled card, `secondary` on an outline card, so it never disappears into the fill.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Closing | the card leaves on `motion.exit` (200 ms, ease-in, 0.5 rem down, scale 0.98, opacity 0, 2 px blur); 100 ms in, its space closes on `motion.resize` (240 ms, strong ease-out), so what is below glides up; then it unmounts | a 150 ms fade (`motion.reduced-fade`); the space goes with it at once |
| Opening (after closing, or when the page shows it) | from its closed drawing for one frame: its space opens on `motion.resize`, and 100 ms in, the card enters on `motion.enter` (320 ms, strong ease-out) | a 150 ms fade; the space at once |
| First render | none: an announcement that is there when the page loads is simply there | — |

The space is a grid row going from `1fr` to `0fr`, so no layout property of the card itself animates; the clip applies only while it moves, so a floating card's shadow is never cut at rest. Every transition can be reversed mid-way (closing then opening continues from where it is, M7). While it closes it is `inert`: out of the tab order and the accessibility tree.

## Sound

Closing it: `close`, subtle (not the button's tap). The action plays its button's cue. Appearing is silent.

## Accessibility contract

- **Role:** `region`, named by its title; a page that shows one while the student works passes `role="status"`, so it is announced politely.
- **Names:** the close button "Close" ("إغلاق"); the action by its label.
- **Keys:** Tab reaches the action, then the close button, in reading order; Enter or Space presses them.
- **Focus:** closing it from inside moves focus to the next control after it in reading order, or the one before when nothing follows, so the keyboard keeps its place; the same happens when the page closes it while focus is inside; focus never falls to the page.
- **Icon and media:** decorative and hidden, unless the media says otherwise.
- **Forced colors:** the card keeps its edge (Card), the icon's disc gains one, the floating shadow is dropped.
- **Direction:** the close button sits at the inline end, the icon at the start; text resolves its own direction.

## Tests

`Announcement.test.tsx`: region and name; hidden icon; action as a button and as a link; the Arabic and custom close names; no close button when not dismissible; uncontrolled closing with `close` and no tap; `defaultOpen`; controlled closing and opening from its closed drawing; focus to the next control, or the one before, also when the page closes it while focus is inside; `role="status"`; floating and media. `AnnouncementSlot.test.tsx`: nothing drawn before the backend answers; the newest notice in its language; closing at once with the write in the background; no return while the write is pending; background retries with no error shown; offline writes sent on reconnect; no retry of `not_found`; closing when the backend stops reporting it; nothing stored on the device. `e2e/announcements.spec.ts`: the same through the playground against the backend's contract, a second session that never draws a closed notice, axe in both languages in all three browsers (in Firefox behind `guardFirefoxAriaReflection`, `e2e/axe.ts`: Firefox 159 crashes a page when axe reads `ariaLabelledByElements`, dequelabs/axe-core#5549), and, given a running backend and two tokens, a notice closed on one device gone on the other. `e2e/cards.spec.ts`: closing marks it closed and inert, the content below moves up and focus stays on a control, the switch brings it back to where it was; the reduced form fades without travel or blur; the sidebar footer at the sidebar's width; the floating shadow; 320 px wide; axe in both languages.

## Owner and version introduced

Introduced on 2026-12-03; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
