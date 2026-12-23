status: approved by the founders (D2–D5): Eulen's sound library is the complete Reference A sound library, Cuelume's fourteen cues in all four materials, played under the philosophy below. Implemented in `src/lib/sound/`, the Toast and the button family; the account setting is the backend's `sounds_enabled`. See §9.
inputs: 01-brief.md, 02-direction.md, research/2026-11-21-toast-motion-sound-study.md, research/2026-11-30-button-study.md, Cuelume 0.2.10 (MIT), eulen-backend accounts/schemas.py (PreferencesPatch), CLAUDE.md §4.4 and §6
unknowns: whether Web Audio respects the iOS silent switch on current iOS (to verify on a device)
grounding: HIG-MOTION (supplement visual feedback with audio), WCAG 1.4.2, WCAG 1.3.3

# Eulen sound language

Eulen sounds the way it feels to use: every control answers the hand that uses it, every place and surface has a sound for arriving and leaving, and every result the student waits for is heard. Sound is the third feedback channel, after the visual state and the text announcement, and never the only one.

## 1. Principles

| # | Principle | Test |
|---|---|---|
| S1 | **Supplement, never substitute.** Every sound accompanies a visible change and, where it matters, a text announcement `[D:HIG-MOTION]` `[S:WCAG 1.3.3]`. | With sound off, no information is lost. |
| S2 | **A cue names a job, not a component.** The same job sounds the same everywhere: confirming a choice is `select` in a menu, a list or a settings page. | Every sound comes from the library in §2, chosen by the job table in §4. |
| S3 | **The interface is heard.** Direct actions (pressing, choosing, toggling, typing), movement (opening, closing, going somewhere) and outcomes (finished, failed, ready) all sound. | A session with sound on feels tactile from the first press to the last result. |
| S4 | **Importance is emphasis, not volume.** How much an action matters picks `subtle`, `normal` or `strong`, each its own arrangement of the cue. | Routine actions are subtle; consequential ones are strong; nothing is made louder to matter more. |
| S5 | **One sound per moment.** A gesture or a moment plays one cue, the most specific one; nothing repeats into a buzz; outcomes never pile up. | No two cues are heard for one press, and no burst is heard when several things finish together. |
| S6 | **The student is in control.** One setting turns every sound off, at once, everywhere, and is remembered. | Turning it off silences anything ringing within milliseconds. |

## 2. The library

Eulen's library is the complete Reference A sound library: **Cuelume's fourteen cues** (MIT), synthesized live with Web Audio, with no audio files. Each cue exists in three emphases (`subtle`, `normal`, `strong`, 42 arrangements per material) and in **four materials** (`default`, `mech`, `bubble`, `press`). Cues that move (`select`, `toggle`, `navigate`, `count`) also play going back, and `tap` and `type` adapt to how they were played.

| Family | Cue | Job |
|---|---|---|
| Input | `tap` | a button or direct activation |
| | `type` | a keystroke that edits text |
| | `select` | choosing an option: a menu item, a list row, a tab, a segment |
| | `toggle` | switching a state on or off |
| Movement | `open` | a menu, popover, dialog, drawer or disclosure opening |
| | `close` | closing, dismissing, cancelling, a destructive confirm |
| | `navigate` | going to another page, route or step; back reverses it |
| Outcome | `success` | work confirmed done |
| | `warning` | done, but it needs a look |
| | `error` | a recoverable failure or refusal |
| | `ready` | a result is there to open, nothing to confirm |
| | `attention` | Eulen is blocked until the student answers |
| Progress | `loading` | slow work started |
| | `count` | a number animating to a new value |

The material says what kind of event it is before the student knows which one: knocks and drips for input, air for movement, rounded tones for outcomes.

## 3. Material

**Every cue, everywhere in the product, plays in `bubble`**: rounded, soft and short, the material of the sounds Eulen's outcomes were first heard in. The other three materials are part of the library, available through the sound module (`setSoundMaterial`), and compared in the design playground; the product plays `bubble` only.

Materials are matched by how loud they sound, so the material never changes the level. Volume is the library's own (full), and the student's only control is on or off (§6).

## 4. Where sound is used

Pick the cue by the job, then the emphasis by the consequence.

**Emphasis.** `subtle` for routine, frequent or secondary actions (quiet button variants, icon-only buttons, toolbars, group items, links in text, toasts, autosave); `normal` for ordinary primary actions; `strong` for consequential moments (publishing, paying, a destructive confirm, a long job that finished while the student was elsewhere).

| Moment | Cue |
|---|---|
| Primary, accent or destructive button | `tap`, normal |
| Secondary, outline or ghost button; icon-only button | `tap`, subtle |
| Link styled as a button; split button's link | `navigate`, normal (subtle for quiet variants) |
| Text link or Link Button: link / action | `navigate`, subtle / `tap`, subtle |
| Group item that holds a choice (view switch, toolbar mark) | `toggle`, subtle, back when turning off |
| Checkbox, switch | `toggle`, back when turning off |
| Filter chip turns on / off | `toggle`, subtle / `toggle`, subtle, back |
| Action chip; chip link | `tap`, subtle; `navigate`, subtle |
| Tag removed (a removable chip) | `close`, subtle |
| Card that is a link / a button | `navigate`, subtle / `tap`, subtle |
| Action card: filter on / off; action; link | `toggle`, subtle / `toggle`, subtle, back; `tap`, subtle; `navigate`, subtle |
| Announcement closed | `close`, subtle |
| A search field cleared, by its button or Escape (`components/SearchField.md`) | `close`, subtle |
| Tab, segmented control, radio | `select`, with the direction of the move |
| Tabs scrolled by a scroll button at an edge | `navigate`, subtle, with direction |
| A chart's summary rolls to a new value (`components/BarChart.md`) | `count`, subtle, back when it falls; silent when it changes again within a second |
| A usage meter's figure rolls; the numbers beside it roll silently (`components/UsageMeter.md`) | `count`, subtle, back when it falls; silent when it changes again within a second |
| A usage meter's status grows more urgent: near, used up, over (`components/UsageMeter.md`) | `warning`, subtle; silent on first draw and on the way back down |
| A split bar's legend turns a part off / on; its total rolls to the page's new values (`components/SplitBar.md`) | `toggle`, subtle, back when turning off; `count`, subtle, back when it falls, silent when a legend press moved it |
| Menu, dropdown or select list opens / closes | `select` / `close`, subtle |
| Menu item or select option chosen | `select` |
| Checked row in a menu turns on / off | `toggle` / `toggle`, back |
| Submenu opens / closes (by hover, click or keyboard) | `select` / `close`, subtle |
| Dialog or drawer opens / closes | `open` / `close` (silent when the app closes it) |
| A time picker opens / a row pressed changes the time / it closes (`components/TimePicker.md`) | `select` / `select` / `close`, subtle |
| A timeline point other than the chosen one is chosen (`components/Timeline.md`) | `select`, subtle; nothing for the chosen one again or for moving focus |
| Popover opens / closes (`components/Popover.md`) | `open` / `close`, subtle; silent when the page closes it or cancels the change |
| An answer rated Helpful or Not helpful / the rating taken back (`components/AnswerFeedback.md`) | `toggle`, subtle / `toggle`, subtle, back |
| What went wrong with an answer sent / Not now (`components/AnswerFeedback.md`) | `success`, subtle / `close`, subtle |
| A follow-up question sent (`components/FollowUps.md`) | `tap`, subtle, as Send; nothing when the questions appear |
| Disclosure, accordion expands / collapses | `open` / `close`, subtle |
| Destructive confirm (delete, remove) | `close`, strong |
| Page, route or step change; back | `navigate`; `navigate`, back |
| Carousel, pagination | `navigate`, subtle, with direction |
| A table's sort header | `tap`, subtle |
| Keystroke in a text field or the composer | `type` (lighter when fast; never in passwords, shortcuts or IME composition) |
| Number field steps (a button, an arrow key) | `count`, subtle, back when it goes down; once per press or key press, never while held |
| Slider moves (a key, a press on the track, a drag) | `count`, subtle, back when it falls; a drag ticks per step, at most one per 50 ms |
| Date picker opens / closes; a day chosen; month changes | `select` / `close`, subtle; `select`; `navigate`, subtle, with direction |
| Message sent; generation started | `tap`; `loading`, subtle |
| Generation stopped | `close` |
| Answer finished streaming | `ready`, subtle |
| Upload, export, deep research or Council started | `loading`, subtle |
| …finished | `success` (a file to open: `ready`) |
| …finished while the student was in another part of Eulen | `ready`, strong |
| …failed | `error` |
| A progress bar's work ends well / fails / starts again after it ended (`components/ProgressBar.md`) | `success`, subtle / `error` / `loading`, subtle; changes only: silent for a bar that appears already working or settled, and for a caller whose control sounds the work (`silent`) |
| Files dropped on or chosen from a drop zone (`components/DropZone.md`) | none of its own: the button's `tap`, then the attachments' own `loading`, `success` or `error`; a drop of several where one is asked for is shown and said, not heard |
| Partial failure, connection retrying, a limit approaching | `warning` |
| Form rejected, permission refused | `error` |
| Field fails validation | `error`, subtle |
| Saved, synced, copied | `success`, subtle |
| Eulen needs an answer to continue (approval, a question) | `attention` |
| Reminder due | `attention` |
| A scheduled agent task's result arrives while the student is in Eulen | `ready` |
| A number animates to a new value (a counter, the usage meter) | `count`, with the animation's duration; back when it falls |
| Toast | the cue for what it reports, subtle: `loading` when work starts, `success` or `error` when it settles; dismissing it is `close`, subtle |

**Never sounded:** hover; a badge or an avatar, which are never pressed; every streamed token or step inside a run (one cue when the run ends); a live number that changes more than about once a second; a toast that repeats what the control on screen already said (`sound: 'silent'`); anything while the tab is hidden.

## 5. Timing and frequency

| Rule | Value |
|---|---|
| **On the act.** A control sounds on the activation itself (pointer, touch, pen or Enter / Space), with the visible response, never after a delay. An outcome sounds in the same frame its visible state changes. | ≤ 24 ms after the event |
| **One cue per gesture.** The cues one gesture raises compete, and the most specific plays: an item that is chosen also closes its menu (`select` wins), an item that is toggled was also pressed (`toggle` wins). A press waits one frame for a richer cue. | rank: tap, type < count < navigate < close < open < select, toggle < loading, ready < success, warning, error < attention |
| **One press, one sound.** A `tap` that follows a richer cue of the same gesture stays silent. | 250 ms |
| **No buzz.** The same cue again faster than a tick is dropped, so a dragged slider ticks and fast typing stays light. | 50 ms (typing: one sound per 40 ms at most) |
| **One report per moment.** After an outcome, outcomes of no higher rank stay silent, so several things finishing together are one sound; something more urgent (`attention`) still sounds. | 2,000 ms |
| **Never late.** A cue the browser cannot start (before the first gesture, or after an interruption) is dropped, not queued. | — |
| **Started by a click or a key.** Audio starts on the first click, tap or key press (`src/lib/sound/sound.tsx`), never on the press itself: starting it builds the output and its room, and on `pointerdown` that work would hold back the press's first frame (`FRONTEND_TECH_STACK.md` §8.1 C; measured 2026-12-04). | — |

## 6. Contexts and the setting

**Decided: on by default, with a clear setting to turn it off, stored per account (D4).**

| Context | Behavior |
|---|---|
| Setting | Settings → Preferences → "Sounds", a switch with one line of explanation, alongside language and the reasoning default (`EULEN_UX_BLUEPRINT.md` §9.5). Off silences anything ringing and releases the audio device at once; on starts audio inside that same click. |
| Storage | `sounds_enabled` on `PATCH /v1/me/preferences`, default `true`, returned on `GET /v1/me`. Before sign-in, a device-level value applies, on unless this browser turned it off. |
| First gesture | Audio starts inside the page's first pointer or key gesture, as browsers require. Nothing sounds before it. |
| Hidden tab | Silent. In-app and email notifications carry what happened while the student was away. |
| Reduced motion | Does not silence sound: they are separate preferences. |
| Assistive technology | Cues are short and quiet, so they do not mask screen-reader speech; nothing is inferred about assistive technology, and sound never replaces the live-region announcement or the visible state (S1). Cues are under 3 s, so WCAG 1.4.2 does not strictly apply; the setting gives control anyway. |
| No Web Audio | Every cue is a silent no-op; nothing errors. |

## 7. Delivery

- **Synthesis:** Cuelume 0.2.10 (MIT), a dependency (`FRONTEND_TECH_STACK.md`); its notice ships with every build as `third-party/cuelume-NOTICE.txt`. One shared `AudioContext`, created on first use and suspended a second after the last cue; a context the browser closed or froze is replaced.
- **Eulen's sound module** (`src/lib/sound/`) is the only code that touches audio. Components call `cue(name, options)`; the module applies the setting, the hidden-tab rule and the timing rules (§5), then hands the cue to Cuelume in Eulen's material.
- **Typing:** a text field spreads `TYPING_FIELD_PROPS`; Cuelume sounds its keystrokes under the same setting.

## 8. Verification

1. **Unit:** every rule in §5 and the setting (`engine.test.ts`, `preference.test.ts`); the Toast's cue choices (`toast.sound.test.tsx`).
2. **Browsers:** in Chromium, Firefox and WebKit (`e2e/sound.spec.ts`): nothing on load; a press and an outcome start Web Audio; nothing while Sounds is off, remembered across reloads; no page error.
3. **Devices:** iPhone (silent switch on and off), Android, Safari on a Mac and Chrome on Windows, by a person listening.

## 9. Implementation

**Files.**
- `cues.ts`: the fourteen cues, the four materials, Eulen's material and the ranks.
- `engine.ts`: the timing and frequency rules.
- `preference.ts`: the setting.
- `sound.tsx`: `cue()`, `soundInput()`, `TYPING_FIELD_PROPS`, `setSoundMaterial()` and the `SoundProvider`.

**Wired:**
- **Button family:** presses, links, group choices, the split button's menu and its items (`components/Button.md` §Sound).
- **Toast:** work started and settled, dismissal, and copying a reference (`components/Toast.md` §Sound).
- **Dropdown and Select:** opening and closing, choices, checked rows and segments with their direction, submenus (`components/Dropdown.md` §Sound, `components/Select.md` §Sound).
- **Tabs and Bar Chart:** a tab chosen, with its direction; a scroll button; a chart's summary rolling (`components/Tabs.md` §Sound, `components/BarChart.md` §Sound).
- **Segmented control:** `select` with its direction, for the student's choice only (`components/SegmentedControl.md` §Sound).
- **Search field:** `close`, subtle, when it is cleared; its typing is the Input's (`components/SearchField.md` §Sound).
- **Usage Meter:** its figure rolling, and a status that grows more urgent (`components/UsageMeter.md` §Sound).
- **Split Bar:** a legend press, "Show all", the long legend opening and closing, and the total rolling (`components/SplitBar.md` §Sound).
- **Progress Bar:** `success`, subtle, or `error` when the work ends, and `loading`, subtle, when it starts again, for changes only, with `silent` to defer to the control that began it (`components/ProgressBar.md` §Sound).
- **Popover:** `open` and `close`, subtle, from its open state, none when the page closes it or cancels the change; the Writer's locked kinds and the Composer's locked Deep research use it (`components/Popover.md` §Sound).
- **Time Picker:** as the Date Picker: `select` to open and for a row pressed that changes the time, `close`, subtle, whenever it closes; the arrow keys are silent, as moving through a list is; the Tasks form uses it (`components/TimePicker.md` §Sound).
- **Timeline:** `select`, subtle, for a new point chosen; the Writer's history uses it (`components/Timeline.md` §Sound).
- **Facts:** silent; a changed number rolls without a `count` (`components/Facts.md` §Sound).
- **Sources:** the Popover's, the Tabs' and the Checkbox's own cues; nothing of its own (`components/SourcePicker.md` §Sound).
- **Answer feedback:** `toggle`, subtle, for a rating and back for taking it back; `success`, subtle, when what went wrong is sent; `close`, subtle, for Not now and Escape (`components/AnswerFeedback.md` §Sound).
- **Follow-up questions:** `tap`, subtle, for a question sent; silent when they appear (`components/FollowUps.md` §Sound).
- **Drop Zone:** silent by design; its button and the attachments it produces sound (`components/DropZone.md` §Sound).
- **The chat's components:** the Composer (Send `tap`, Stop `close`), attachments (`loading`, `success`, `error` for changes only; remove `close`), messages (`ready`, subtle, for a finish seen here; a notice's `error` or `warning`; copy `success`; versions `navigate`), Jump to latest (`navigate`), sources (`open`), the run status card (`loading`, `success` or `ready` strong, `error`; Cancel `close`) and the Banner (`warning`, `error`) (`components/Composer.md`, `Attachment.md`, `Message.md`, `MessageList.md`, `Source.md`, `RunStatus.md`, `Banner.md`). The workspace (2026-12-06, `20-chat.md` §8): a thread or surface chosen `navigate`, subtle; a sheet `open` and `close`, subtle; archive and withdraw `close`, subtle; a disclosure `toggle`, subtle, with direction; a choice from the composer's lists `select`, subtle; the usage hint `warning`, subtle, once; tooltips, placeholders, state messages and the source panel silent.
- **Settings' contents:** a chapter chosen `navigate`, subtle, as a link (`23-settings-account.md` §7); nothing for a link opened in another tab.
- **Design playground:** every control sounds as in the product, its settings bar included. The Sound section plays every cue at each emphasis and direction in each material, with a field for typing.

**The setting:**
- **Before sign-in:** the device value (`localStorage` key `eulen.sounds.device`) applies, and tabs follow each other's changes.
- **Signed in:** `setAccountSoundsEnabled()` hands control to the account's `sounds_enabled`, and the device value applies again on sign-out.
- **Settings → Preferences:** the "Sounds" switch of `PreferenceSwitches` writes `sounds_enabled` through `PATCH /v1/me/preferences`, and `useAccountPreferences()` reads it from `GET /v1/me` (`src/features/preferences/`, shared with "Reduce motion"; `09-motion.md` §5 describes the write's behaviour).
