status: approved 2026-11-21 (founder approval of the final specifications, the playground selections, and D8–D10). Chart and diagram colors (D17) added 2026-11-22; `color.brand`'s dark values (D18) and server-drawn diagram pictures (D19) added 2026-11-23, closing O1; interface charts drawn by the client (D30, narrowing D19 to pictures in answers) added 2026-12-03; the component and token architecture as built (D32) and the layout system (`05-layout.md`) added 2026-12-04; no question is open in the design language. The application spine is built on it (`03-ia-map.md`); §10 lists the order of work.
inputs: 01-brief.md, 02-direction.md (accepted), 09-motion.md, 15-sound.md, components/Toast.md, research/2026-11-21-toast-motion-sound-study.md, FRONTEND_TECH_STACK.md, CLAUDE.md
unknowns: the product's own screens (chat, Library, the Writer, research), which join `03-ia-map.md` as each is designed under its own brief.
grounding: HIG-PRINCIPLES, HIG-COLOR, HIG-MOTION, WWDC26-250

# Eulen design system: foundation and behavioral language

Eulen's components are built for Eulen. What makes them one family is a shared **behavioral language**: the same states, choreography, sounds and tokens, applied with the same restraint everywhere. This document defines that language. `09-motion.md` and `15-sound.md` detail two of its channels; `components/Toast.md` is the first component written in it.

**How it was derived.** Reference implementations were studied hands-on and measured: a toast component and its effects add-on (References A and A+), Cuelume, and earlier the libraries in `FRONTEND_TECH_STACK.md` §6.2 (`research/2026-11-21-toast-motion-sound-study.md`). What they do well was filtered through Eulen's accepted direction, "Quiet Editorial": calm, trustworthy and approachable; motion that confirms rather than performs; one expressive moment, reserved for genuine work. Patterns that passed were rewritten in Eulen's terms. Patterns that failed are recorded with the reason.

## 1. Language principles

| # | Principle | What it means in practice |
|---|---|---|
| L1 | **One state vocabulary.** | Every surface that does work speaks the same states (§2), with the same names in code, copy, motion and sound. |
| L2 | **Change in place.** | A pending toast, button or card becomes its outcome; it is never swapped for a new element elsewhere. |
| L3 | **Only what changed moves.** | Shared words, icons and layout stay still; only the difference animates. |
| L4 | **Three channels, never one.** | Every state change is visible, announced in text, and heard (`15-sound.md`). Removing any one channel loses no information. |
| L5 | **Spend expression on genuine work.** | The one expressive moment is a long job in progress. Outcomes are brief. Nothing celebrates routine. |
| L6 | **Color has one meaning each.** | Royal Blue is Eulen's one brand color: the mascot, evidence, the working light and the first series of a chart Eulen draws. Semantic colors mean states (success, warning, failure, information), each always with its icon and words, and never mark a chart's series (`06-color.md`). |
| L7 | **Direction-aware by construction.** | Every spatial rule is logical (inline-start or inline-end, block-start or block-end), so Arabic mirrors without special cases. |
| L8 | **Heard in proportion.** | Controls, movement and outcomes each have their cue; emphasis follows consequence; one sound per moment (`15-sound.md` §4–§5). |
| L9 | **Same job, same component, same tokens.** | Tokens are named by job (`motion.enter`, `cue.success`, `color.status.failure`), never by value `[D:WWDC26-250]`. |
| L10 | **Every state is designed.** | Empty, loading, partial, error, offline, over-limit and success are specified for every surface (`CLAUDE.md` §4.1). |

## 2. The shared state model

Async and status-bearing components use this vocabulary, as a typed `status` prop rendered as `data-status`.

| Status | Meaning | Visual | Text / announcement | Motion | Sound |
|---|---|---|---|---|---|
| `idle` | nothing in progress | default | — | — | — |
| `pending` | a short or unknown wait, over ~1 s (`CLAUDE.md` §4.2) | spinner in the status badge; shimmer on the status label | label in the progressive form ("Saving…"); polite announcement if the student started it | `motion.pending` | `loading`, subtle, when the student started it |
| `working` | a long, genuine job: over ~10 s, or a task type (deep research, Council, agent task, file processing) | on deep research and Council surfaces, the working light in single laps tied to real progress (D8); elsewhere a still working edge; progress exactly as the backend reports it, never invented; a cancel action | progress in user terms (`CLAUDE.md` §4.3), announced politely at start and end | `motion.working`, never two laps at once | `loading`, when the student started it |
| `success` | finished well | badge fills; the check draws | label in the past tense; polite announcement | `motion.outcome` | `success` |
| `failure` | did not finish; the student can act | badge fills; the cross draws; a next step is shown | plain-language message with a next step; the failing response's `X-Correlation-ID` as a copyable reference ID in a secondary position (D9); urgent announcement; failure toasts stay until dismissed or resolved (D9) | `motion.outcome`, no shake | `error` |
| `attention` *(reserved)* | Eulen needs an answer to continue | to design when first needed | — | — | `attention` |

Transitions: `idle → pending → success | failure`, with `pending → working` once the wait crosses the threshold or the job is a task type.

## 3. Feedback ladder (`CLAUDE.md` §4.2)

| Elapsed | Response |
|---|---|
| ≤ 100 ms | Press feedback on the control (`motion.feedback`). |
| > 1 s | `pending`, in place. |
| > 10 s, or a known long job | `working`: determinate progress where possible, the student can keep working, and a cancel action. |
| Settled | `success` or `failure`, in place, with the outcome motion and its outcome cue. |

## 4. Expressive budget

- One expressive treatment is allowed: the working light on deep research and Council surfaces. It moves only in single laps tied to real progress, and never two at once (D8, `09-motion.md` §4.6).
- Outcome effects stay within 450 ms, on the badge and label only.
- Effects not adopted are listed in `09-motion.md` §4.4, with reasons.

## 5. Channels

- **Visual:** state is carried by shape and words as well as color (passes the grayscale test).
- **Text:** one live region per surface family, polite by default and urgent for failures. Backend copy is used where it exists (`FRONTEND_TECH_STACK.md` §4.3).
- **Motion:** `09-motion.md`.
- **Sound:** `15-sound.md`.

## 6. Token architecture

| Tier | Example | Who may use it |
|---|---|---|
| Primitive | `--paper-50`, `--ms-320`, a cue file | the semantic tier only |
| Semantic (by job) | `--color-status-failure`, `motion.enter`, `cue.success` | components |
| Component | `--toast-badge-size`, `toast.outcome` | that component only |

**Families:** color (06), type (04), space, radius, elevation and targets (05), motion (09) and sound (15).

**Where they are written (D32).** Visual tokens are CSS custom properties, written once in `src/styles/tokens.css` and `tokens-color.css`; there is no generated token module and no Tailwind theme, because every component is plain CSS that reads them with `var()`, and a generator would only rewrite those references without changing a value. Script that needs a visual value reads it with `getComputedStyle`; a component's own Motion values (Motion takes seconds) sit beside it, naming their spec (`button/motion.ts`, `data-table/glide.ts`). Sound tokens are the cue manifest in `src/lib/sound/`, which only script uses.

**Theming axes**, each expressed in tokens only: appearance (light, dark), contrast (more), forced colors, direction (LTR, RTL), language (type by the text's own `lang`, not only the page's, `04-type.md` §3), motion (the device's reduced-motion setting, or the account's "Reduce motion" setting, D10) and sound (on or off).

**Rule:** components contain no raw colors, durations, easing curves or sound parameters; Stylelint refuses the first three in component styles (`stylelint.config.mjs`). CSS's easing keywords (`linear`, `ease-out`) may be named where a spec names them. Sizes follow `05-layout.md` §2: shared ones are tokens, and a component's own measured geometry lives in its stylesheet, named by its spec.

## 7. Component conventions

1. **Primitives:** Base UI only (`FRONTEND_TECH_STACK.md` §2.1). Toasts use Base UI Toast (D1).
2. **Status:** components that do work take `status` (the §2 union) or a promise, and render `data-status`.
3. **Motion:** only through tokens and the patterns in `09-motion.md` §4. Each spec lists every animation's job, pattern, tokens and reduced form.
4. **Sound:** only through `cue()` from the sound provider. Each spec lists its cues, or states "silent".
5. **Text:** every text slot sets `dir="auto"`. Labels are whole-message keys (`CLAUDE.md` §5). Text morphs split on spaces only.
6. **Layout:** logical properties only. Targets are at least 44 × 44 px; a small visible glyph gets an extended hit area, and a control that settles while pressed keeps that area for the whole press (09-motion.md §4.8).
7. **Accessibility:** each spec carries a contract covering role, name, live-region behavior, keyboard and focus, forced colors and large text (`CLAUDE.md` §4.4).
8. **Read only:** a read-only control shows its value and cannot be changed. It keeps its focus stop, so the value can be reached and read. It is drawn with a dashed edge and is silent. Assistive technology is always told it is read only:
   - **Text fields** (Input, Textarea) carry the native `readonly`, which browsers announce. They add nothing more.
   - **Every other control** (Select, Number field, Checkbox, Radio, Switch, Date Picker) keeps the state where the platform allows it (`aria-readonly`, or the native `readonly` on the Number field's input). It also adds `field.readOnly` ("Read only", "للقراءة فقط") to its description, after its own hint, through `ReadOnlyNote` (`src/components/field/Field.tsx`).
   - **Why:** Chrome's accessibility tree marks none of those controls read only, and a button cannot carry the state at all (measured 2026-12-02).
   - **Trade-off:** a browser that does expose `aria-readonly` may let a screen reader say it twice: as the state, then in the description. That is accepted, because without the note, Chrome's users hear nothing.
   - **Radios:** a radio that is read only on its own, or in a read-only group, carries the note itself, because each radio is the focus stop.
   - **Tests:** pinned for every control in both languages by `src/components/field/ReadOnly.test.tsx`.
9. **The sliding highlight (D31, mandatory):** wherever a highlight or the keyboard's focus moves among a set of sibling options, one surface slides beneath them, with the values and behavior of `09-motion.md` §4.10, through `src/components/highlight/`. Options in such a set paint no hover or focus fill of their own. A new component in scope uses it from its first version; one that does not names its reason here.
   - **Applied:** the Dropdown, the Select, the split button's menu, the Action Card's menu, the Composer's send mode and its `/` and `@` lists (`SlidingHighlight`, on `data-highlighted`); the Date Picker's days, the Radio's rows, an answer's source list, the rail's surfaces and the thread list's rows (`ItemHighlight`, on the pointer and keyboard focus).
   - **The Message list:** not applied. Its messages are records the reader reads, not options to choose among; Page Up and Page Down move focus between them, and a focused message shows the focus ring.
   - **Tabs:** not applied. What moves among tabs is the choice: the active tab's indicator travels on `motion.toggle`, and with the default activation it follows the arrow keys. Hover changes only the label's color. A second moving surface on the same row would compete with the indicator, as it would with the Dropdown's segmented indicator, which the highlight skips for the same reason.
   - **Button group, Chip, Card, Action Card (the cards themselves), the Checkbox's and the Radio's cards:** not applied. Each is a separate control with its own edge or ground and its own pressed and selected colors (D25, `motion.chip`), reached by Tab one at a time; there is no shared ground under them for a surface to slide on.
   - **Checkbox lists and the Radio's list:** not applied. They draw no fill for hover or focus: the box or circle and its focus ring are the feedback. A list drawn as rows is the Radio's rows variant, which applies it.
   - **Data Table rows:** not applied. Rows are records, not options to choose among: the hover tint helps the eye along a row across its columns, selection is each row's checkbox, the keyboard moves by Tab between controls rather than across rows, and the rows themselves glide on `motion.reorder`.
   - **Bar Chart:** not applied. Its bars are values, not options: the arrow keys move between them and the others step back (`motion.feedback`), so the value under the pointer or focus stands out without a surface.
   - **Not sets of options:** Switch, Slider, Number field (two step buttons), Avatar (a group lifts on `motion.avatar-lift`), Input, Textarea, Modal, Sheet, Toast, Announcement, Badge, Spinner, Tooltip, Disclosure, Placeholder, State message.

**Spec template:** anatomy · states (from §2) · behavior · motion table · sound mapping · accessibility contract · RTL notes · copy keys · open items.

## 8. Application map

| Component | States | Patterns | Sound |
|---|---|---|---|
| Toast | idle, pending, success, failure (long jobs are not shown in toasts while they run, D8) | enter/exit, change in place, text morph, outcome, pending, stack | the cue for what it reports, subtle; dismissing is `close` (`components/Toast.md`) |
| Button family (`components/Button.md`, D25), including the async button (Save, Export, Send) | pending, success, failure | press; change in place (spinner replaces the icon); text morph ("Export" → "Exporting…" → "Exported"); outcome on the icon | `tap`, `navigate`, `toggle`, `select`, `close` by job (`components/Button.md` §Sound) |
| Deep research run, Council session (`components/RunStatus.md`) | pending (queued), working, success, failure, stopped; cancelling | working light (D8): one lap at the start and per real progress, at most one every 15 s, never two on the page, none on arrival, reduced or in forced colors; the still working edge; progress as the backend reports it (research: rounds completed, with no total; Council: its stage, take, review or synthesis, as step n of 3); outcome; status-line text morph | `loading` on start; `success` / `error` on finish; `ready`, strong, when it finishes while the student is elsewhere in Eulen; Cancel `close` |
| Agent task (runs on its schedule) | working, success, failure | still working state while a run is in progress; outcome | `ready` when its result arrives while the student is in Eulen; it also arrives as a notification |
| Attachment chip (`components/Attachment.md`) | pending; working (uploading with its share when known, reading); success; failure with retry; removable | change in place: the badge's glyph (`motion.icon`), a determinate ring, the second line's text morph, the reading shimmer; the name cut in the middle, the extension kept | `loading` when the work starts; `success` / `error` when it ends; never for a chip that arrives settled; `close`, subtle, to remove |
| Writer autosave indicator | pending, success, failure | text morph only ("Saving…" → "Saved") | `success`, subtle |
| Chat status line ("Searching sources"; `components/Message.md`) | pending, working | shimmer (`loop`: the student started the turn); text morph between phrases | none: the run sounds once, when it ends |
| Chat answer completion (`components/Message.md`, `MessageList.md`) | success; a notice when it ended another way (failure, stopped, information) | the streamed text settling, nothing more; the list keeps the end in view while the reader is there | `ready`, subtle, only for a finish seen here; a notice's `error` or `warning`, subtle |
| Composer (`components/Composer.md`) | empty; with words; an answer running (Stop primary, or Send with Stop beside it); stopping; blocked; offline; files held over it | color only; the field grows without animating; the drop hint fades in (`motion.feedback`); the send mode on the Dropdown's surface and highlight | `type`; Send `tap`; Stop `close`; the menu's `select` / `close` |
| Usage Meter (`components/UsageMeter.md`), counters | within the allowance; a part or column pointed at; near; used up; over; a cap near, full or over; pending (before and over values) | number morph, only changed digits, in the interface's digits (`motion.number`); parts, hatch, marks, columns and fills slide (`motion.resize`); others soften (`motion.feedback`); one pulse when the allowance is crossed (`motion.outcome`); limits in warning, never red | `count`, subtle, for the figure, back when it falls; `warning`, subtle, when the status grows more urgent |
| Split Bar (`components/SplitBar.md`) | parts; a part highlighted; a part off; every part off; one part; many parts; pending (before and over values); failed; empty | parts slide to new shares and a highlighted part widens (`motion.resize`); words fade in once a part has room (`motion.feedback`); the total rolls (`motion.number`); the others pale (`motion.feedback`) | `toggle`, subtle, for a legend press, back when a part goes off; `count`, subtle, for the total when the page's values change |
| Dropdown (`components/Dropdown.md`), and the split button's menu on the same surface | idle (checked rows: selected / unselected) | enter/exit from the trigger; faster exit; the sliding highlight; the check appears in place; the segmented indicator travels (`motion.toggle`) | `select` / `close`, subtle; `select` for a choice; `toggle` for a checked row |
| Select (`components/Select.md`) | idle; invalid with its error | the Dropdown's surface and highlight; the chevron turns | `select` / `close`, subtle; `select` for a choice |
| Input, Textarea (`components/Input.md`, `Textarea.md`) | idle; invalid with its error; at the count's limit | color only; the Textarea grows without animating | `type` per keystroke; the form's `error`, subtle |
| Number field (`components/NumberField.md`) | idle; invalid with its error; moved into its range | color only; the buttons press | `type` per keystroke; `count`, subtle, per step, back when it goes down |
| Checkbox, Radio (`components/Checkbox.md`, `Radio.md`) | idle (checked / unchecked / mixed); invalid | press to 90%; fill (`motion.feedback`), then the mark draws or the dot lands (`motion.icon`); the Radio's rows, the sliding highlight (`09-motion.md` §4.10) | `toggle` (checkbox) or `select` (radio), with direction |
| Switch (`components/Switch.md`) | idle (on / off); invalid; read only | the thumb travels (`motion.toggle`) and lands with a small bounce (`--ease-toggle-land`), stretching while pressed; thumb icons fade (`motion.icon`) | `toggle`, back when turning off |
| Slider (`components/Slider.md`) | idle; hover; dragging; disabled | the Switch's capsule; the held thumb presses to 90%; edge and ink change color only (`motion.feedback`); no value roll | `count`, subtle, per step, back when it falls |
| Date Picker (`components/DatePicker.md`) | idle; open; choosing a range's last day; invalid; read only | the menu surface grows in; the sliding highlight moves between days (`09-motion.md` §4.10); a new month slides in from its side (`motion.enter`); days press to 90% | `select` to open and per day; `close`, subtle; `navigate`, subtle, per month |
| Badge (`components/Badge.md`) | static: a count, a status or a label | none: what it shows changes in place | none |
| Chip (`components/Chip.md`) | text; toggle (selected / unselected); action; link (current / not); removable; disabled | press to 97% with color (`motion.chip`); the pending shimmer on a label (`motion.pending`) | `toggle`, subtle, with direction; `tap` or `navigate`, subtle; `close`, subtle, when a tag is removed |
| Avatar (`components/Avatar.md`) | static: initials; pictures and presence wait on `eulen-backend` | a group lifts under the mouse (`motion.avatar-lift`) | none |
| Card (`components/Card.md`) | static; link or button (rest, hover, pressed, focus); disabled | color only (`motion.feedback`); no press scale | `navigate` or `tap`, subtle, for a link or button card; silent otherwise |
| Workspace frame, Rail, Thread list (`components/WorkspaceFrame.md`, `Rail.md`, `ThreadList.md`) | current; answering (the spinner glyph and words); renaming; loading (placeholders), empty, failed (reference), loading more, offline | the sliding highlight over the surfaces and rows; a source beside takes its width (`motion.resize`); no motion when a thread moves to the top | `navigate`, subtle, for a choice; `close`, subtle, to archive |
| Sheet (`components/Sheet.md`) | closed; open; following a swipe | enter from its edge (`motion.enter`), faster exit; the scrim fades; reduced, a fade | `open` / `close`, subtle |
| Tooltip, Disclosure, Placeholder, State message (`components/Tooltip.md`, `Disclosure.md`, `Placeholder.md`, `StateMessage.md`) | open after a wait or on focus; open or closed (pending shimmers); a held place; empty, unavailable, failure | a fade (`motion.feedback`); the panel's height (`motion.resize`) and the chevron; none; none | silent; `toggle`, subtle, with direction; silent; silent |
| Composer controls, usage hint (`components/ComposerControls.md`, `UsageHint.md`) | a level checked or locked; skills chosen; the confirmation pending; locked; near | the Dropdown's and the Modal's; the hint fades in | the Dropdown's and the Modal's; `warning`, subtle, once for the hint |
| Announcement (`components/Announcement.md`) | open; closing; closed; opening | exit (`motion.exit`), then its space closes (`motion.resize`); opening the other way (`motion.resize`, `motion.enter`); reduced, a fade | `close`, subtle, when closed; its action's own cue |
| Action Card (`components/ActionCard.md`) | action; filter (selected / unselected); link (current / not); menu (open / closed); disabled | press to 97% with color (`motion.chip`); the Dropdown's surface over the card; a video plays once, at most 5 s | `toggle`, subtle, with direction; `tap` or `navigate`, subtle; the menu's `select` / `close` |
| Modal (`components/Modal.md`): dialog, sheet, destructive confirmation | open; closing; confirmation pending | enter from where it sits, scaling from 0.98 (`motion.enter`); the sheet from its edge; faster exit (`motion.exit`); reduced, a fade | `open` / `close`; a confirmed destructive action `close`, strong |
| Data Table (`components/DataTable.md`) | idle (rows; sorted; selected); pending; failure; empty; no results | rows glide to a new order (`motion.reorder`); arriving rows appear in place; reduced, instant | `tap`, subtle, to sort; the Checkbox's `toggle`; `navigate`, subtle, with direction, to page |
| Tabs (`components/Tabs.md`) | idle (active / inactive); disabled; overflowing | the indicator travels (`motion.toggle`); labels change color (`motion.feedback`); the list scrolls the active tab into view | `select` with the direction of the move; `navigate`, subtle, for a scroll button |
| Bar Chart (`components/BarChart.md`) | values; below zero; no data; series side by side; a bar pointed at or focused; at the limit; pending; empty; failed | bars to new heights (`motion.resize`); the summary and the axis roll, only changed digits, in the interface's digits (`motion.number`); a reading cross-fades with the summary (`motion.text`); other bars step back (`motion.feedback`) | `count`, subtle, when the summary changes, back when it falls; the period tabs' `select` |
| Switch, segmented control, reasoning dial | idle (selected / unselected) | press, toggle (Gooey indicator candidate for the dial) | `toggle` (switch) or `select` (segments, dial), with direction |
| Inline citation / source chip, source list (`components/Source.md`) | idle; pointed at or focused; pressed | feedback highlight in the evidence accent (the chip); the sliding highlight between the list's rows (D31) | `open`, subtle, when it opens its source |
| Answer (`components/Answer.md`): model output as reading text | streaming (unfinished Markdown completed as it arrives), finished; a citation marker idle or open; a diagram block as code, then its picture; a code block copied | none: words arrive in place; a citation opens on the menu surface's own entrance | a citation `open` / `close`, subtle; a copy `success`, subtle; the answer itself is silent |
| Limits and connectivity banners (`components/Banner.md`) | none (`tone` null), warning, failure | enter in place (`motion.enter`); no shake; reduced, a fade | `warning` (a limit, a retrying connection); `error` (a refusal); on appearing or changing, never on arrival |

## 9. Decision log

### Decided

| # | Decision | Date | Detail |
|---|---|---|---|
| — | Design direction "Quiet Editorial" | 2026-11-21 | `02-direction.md` |
| — | Technology stack | 2026-11-21 | `FRONTEND_TECH_STACK.md` |
| — | Study and recreate; never buy or depend on reference libraries | 2026-11-21 | — |
| — | Sounds on by default, with a clear setting to turn them off | 2026-11-21 | `15-sound.md` §5 |
| D1 | Toasts use Base UI Toast, replacing Sonner | 2026-11-21 | `FRONTEND_TECH_STACK.md` §2, §3.10; `components/Toast.md` |
| D2 | Eulen's sound library is the complete Reference A sound library: Cuelume's fourteen cues, in all three emphases and all four materials, synthesized live (MIT) | 2026-11-30 | `15-sound.md` §2, §7 |
| D3 | Where, when and how often sound plays is one philosophy, by job and consequence: every control, movement and outcome has its cue; emphasis follows consequence; one sound per moment | 2026-11-30 | `15-sound.md` §4–§6 |
| D4 | Persist each account's sound preference in the backend | 2026-11-21 | `sounds_enabled` on `PATCH /v1/me/preferences`, default `true`, returned on `GET /v1/me`; built by a subagent on 2026-11-29 (eulen-backend PR #133, migration `0062`) |
| D5 | Eulen's material is `bubble`, for every cue in the product | 2026-11-30 | `15-sound.md` §3 |
| D6 | Subtle blur allowed in motion | 2026-11-21 | Limits in `09-motion.md` §2 |
| D7 | Motion effects selected by design judgment | 2026-11-21 | `09-motion.md` §4.4 |
| D8 | Where the working light appears, and how long it moves | 2026-11-21 | Deep research runs and Council sessions only, on the work's own surface. One lap when the run starts and one each time real progress arrives, at most one every 15 s; a still working edge between laps; never two laps at once. Never on toasts, agent tasks, uploads, exports or chat. Every bout of motion stays under WCAG 2.2.2's 5-second line. `09-motion.md` §4.6 |
| D9 | Failure toasts | 2026-11-21 | Every failure toast stays until the student dismisses it or the failure is resolved; a repeat of the same failure updates the existing toast. Failures show the failing response's `X-Correlation-ID` as a copyable reference ID; the backend already sends it on every response, streams included, and records it in every log line, so no backend change is needed (corrected 2026-11-21: an earlier draft wrongly said error responses carried no reference). `components/Toast.md` |
| D10 | In-app "Reduce motion" setting | 2026-11-21 | Yes: Settings → Preferences → "Reduce motion", stored per account (`reduce_motion`). It follows the device setting by default and can only reduce motion, never override a device that asks for less. `09-motion.md` §5 |
| D11 | Build a non-production playground (motion in Arabic and English, plus sound comparison) before values are final | 2026-11-21 | **Completed and reviewed** on 2026-11-21; replaced by the design playground (D26) |
| D12 | Typefaces: Inter for English and Rubik for Arabic (founder decision), each for the interface and for reading. Roles, scale and loading by design judgment, Regular and SemiBold only | 2026-11-30 | `04-type.md` |
| D13 | One color and one background, chosen by design judgment from the founders' options at their instruction: Royal Blue (the mascot, evidence, the working light) on Ivory. Text and borders are neutrals in Ivory's tone. Semantic colors for system states (success, warning, failure, information), separate from the brand, each with an icon and words | 2026-11-22 | `06-color.md` |
| D14 | Name: "Eulen" in Latin script in both languages; أويلن ("OY-len") where Arabic script is required. Trademark cleared by the founders | 2026-11-22 | `16-brand.md` §1 |
| D15 | Logo: the founders' mascot alone, with no wordmark, in Royal Blue with open eyes; the app icon is an Ivory mascot on a Royal Blue tile | 2026-11-22 | `16-brand.md` |
| D16 | Illustrations drawn in-house as SVG, in the mascot's flat style | 2026-11-22 | `17-illustration.md` |
| D17 | Chart and diagram colors, at the founders' instruction, values by design judgment: six chart series led by Royal Blue, in the blue, violet and rose arc clear of every state color; chart and diagram structure in the neutrals; charts and diagrams follow the device's appearance, and exports are drawn in the light palette | 2026-11-22 | `06-color.md` §5; built in `eulen-backend` `eulen/services/diagrams.py` |
| D18 | `color.brand` in dark is `#4F90F5`, and `#869EFC` in dark with more contrast; light stays `#0035D0` (founder decision). Clear of information in every appearance (0.164 and 0.177), so dark slot 1 of a chart is the brand itself, one value | 2026-11-23 | `06-color.md` §1.2, §5.1; `16-brand.md` §3 |
| D19 | Scope narrowed on 2026-12-03 by D30 to charts and diagrams inside answers (model output, Mermaid and `chart` fences). The server draws every such chart and diagram as two pictures, light and dark; a client shows the one for its color scheme, never draws a diagram, and keeps a picture on a plate of its own ground in forced colors. A specification's own colors (`style`, `classDef`, `linkStyle`, class assignments, directives, front matter `config`) are left out of what is drawn, at render time only, and never refused or stripped from what is stored (founder decisions, closing O1) | 2026-11-23 | `06-color.md` §5.4; `FRONTEND_TECH_STACK.md` §3.6, §8.2; built in `eulen-backend` `eulen/services/diagrams.py` |
| D20 | Account emails (sign-up confirmation, password reset and every other message the auth server can send) carry Eulen's design and words, go through the backend's own email service instead of the auth server's built-in templates, and follow each student's language (founder decision). Designed HTML with a plain-text part; no remote content or tracking | 2026-11-23 | `components/AuthEmail.md` |
| D21 | Sign-in by email link (magic link) stays enabled and supported, with its designed message (founder decision) | 2026-11-28 | `components/AuthEmail.md` §4.3 |
| D22 | Notification emails (usage, billing and others) adopt a unified design aligned with Eulen's identity: the account emails' layout, designed HTML with a plain-text part, in the student's saved language (founder decision). Implemented on 2026-12-03 by founder instruction, in the backend's one email layout shared with the account emails | 2026-11-28 | `components/AuthEmail.md` §7 |
| D23 | The language saved at sign-up decides the language of every email the backend sends until the student changes their preference; this formally adopts the implemented behavior (founder decision) | 2026-11-28 | `components/AuthEmail.md` §2, §6 |
| D24 | Account emails go live only in this order: deploy the backend with its four settings (hook secret, client origin, email API key, sender address); verify it is ready; update the auth server's configuration; remove the obsolete mail settings. Three acceptance tests are mandatory before real delivery is enabled (founder decision) | 2026-11-28 | `components/AuthEmail.md` §8; `eulen-backend` `OPERATIONS.md` |
| D25 | The button family (Button, IconButton, ButtonLink, ButtonGroup, SplitButton, Link Button) follows Reference A's buttons as closely as possible: flat pills with continuous corners, its sizes, states, press, timings, loading indicator and animated content: press 97% over 150 ms, control color over 300 ms, the Accent variant in Royal Blue, a 3 px focus offset and button label sizes, with Eulen's palette, typefaces, icons, focus color and 44 px targets; buttons sound by job (`15-sound.md` §4) (founder instruction) | 2026-11-30 | `components/Button.md`, `research/2026-11-30-button-study.md` |
| D26 | The design playground at `/preview` (`src/preview/`) is Eulen's one playground: every core component live, with the language, appearance, contrast, motion and sound settings the app will have. The static playground of D11 is retired (founder instruction) | 2026-11-30 | `README.md` §Design playground |
| D27 | The Slider has no read-only state: it is the one form control without one, and none is to be added (founder decision) | 2026-12-03 | `components/Slider.md` §Color and states |
| D28 | A student's dismissal of an Announcement is stored per account in `eulen-backend`'s database, so it is remembered on every device and in every session; never on the device alone. Built (founder instruction of 2026-12-03): the backend publishes announcements, decides which are open and stores each dismissal idempotently, keyed by account and the announcement's stable id, in the account export and deleted with the account (`eulen-backend` `eulen/retention/announcements.py`); the app shows them through `AnnouncementSlot` (`src/features/announcements/`) on the API client (`src/lib/api/`) and keeps no record on the device (founder decision) | 2026-12-03 | `components/Announcement.md` §Remembering a dismissal |
| D29 | Profile pictures and presence (founder instruction of 2026-12-03). A person's picture shows over their initials, which stay as the fallback with no layout shift; it is fetched through the API with the bearer token into a `blob:` address, so the content policy is unchanged. Presence (online, away, busy, offline) is the backend's, delivered live by the SSE client and resumed with `Last-Event-ID`; its mark tells the state by shape as well as color (a dot, a crescent, a barred dot, a ring) in the status foregrounds and the secondary text color, at the lower inline-end corner, and is read with the name. A group does not draw it. Students choose how they appear: automatic, busy or appear offline. The lead decided on 2026-12-03 (revisitable by the founders): presence on by default, shown only to co-members; busy in the failure red with its own shape; offline about 35 s after a tab closes; centre crop; the 16-megapixel cap for PNG and WebP; the name taken from the provider at sign-up. A picture an operator removes leaves every screen at once (`picture` on the presence stream) | 2026-12-03 | `components/Avatar.md` §Picture, §Presence; `06-color.md` §2; `eulen-backend` §16.6 |
| D30 | Not every interface relies on data or pictures the backend draws. Interface charts (the Bar Chart first) are general components drawn by the client with the chart series and structure tokens, from values a page passes in, in any context: usage limits on a settings page, daily, weekly or monthly study activity, and more; they are not tied to the chat. Their design and architecture make no assumption about what the backend sends. Charts and diagrams inside answers (model output, Mermaid and `chart` fences) stay the server's pictures (D19). The chart tokens now also follow the more-contrast and forced-colors appearances for interface charts (founder decision) | 2026-12-03 | `06-color.md` §5, §5.7; `04-type.md` §7; `FRONTEND_TECH_STACK.md` §3.6, §8.2, §9.1; `components/BarChart.md` |
| D31 | The Dropdown's sliding highlight is Eulen's mandatory interaction standard and part of its identity: wherever a highlight or the keyboard's focus moves among a set of sibling options (menus, list boxes, calendars and other grids, lists of choices), one surface slides beneath them with the Dropdown's values and behavior, now and in every future component. First applied beyond the menus to the Date Picker's days and the Radio's rows (founder instruction) | 2026-12-03 | `09-motion.md` §4.10; §7, item 9; `src/components/highlight/` |
| D33 | Every component specification that was built for founder review is approved: the 30 specs in `components/` not already approved (D1, D25, D20 covered Toast, the button family and the account emails), and the motion revisions made for them (`motion.number`, the shimmer of 2026-12-03). The Chat components are approved with them; the lead completes their functional gaps (founder instruction) | 2026-12-06 | `00-index.md`; each spec's status line |
| D34 | The Chat screen's design brief is approved as written, with its decisions C1–K1: the workspace's columns decided by the space (64 and 88 rem), the composer's controls, locked capabilities shown with See plans, no thread search in the Chat launch (the Library brief's), no "send now" on a waiting message, no "I'll wait", tooltips for icon-only controls, rename in place, a thread header, the usage hint as the backend's `near` (founder decision). Its components are built and specified (`00-index.md`); the screen waits for the founders' instruction | 2026-12-06 | `20-chat.md` |
| D32 | The component and token architecture is what was built, and is preserved (founder instruction). Eulen's components are its own: React components on Base UI wherever a component needs focus, keyboard, ARIA or positioning behavior, and plain elements where none is needed, styled with plain CSS over the tokens of `src/styles/`. shadcn/ui is not installed: its official registry is a source a component may be generated or ported from, and a generated component replaces a hand-built one only when it demonstrably matches its visual, sensory and experiential quality (in the playground, in both languages, every appearance and both motion settings, with its sounds). Tailwind CSS is not used. The tokens stay CSS custom properties, with no generated token module (§6). Stylelint enforces logical sides (shorthands and position keywords included) and refuses raw colors, durations and easing curves in component styles. Supersedes the shadcn/ui and Tailwind lines of `FRONTEND_TECH_STACK.md` and of `eulen-backend`'s `AIMWARE_CONCEPT.md` §4.12–§4.13 for the web | 2026-12-04 | `FRONTEND_TECH_STACK.md` §2, §2.1, §3.3, §3.14, §9.1; §6, §7 above; `05-layout.md` |
| — | Final specifications approved: principles L1–L10, the state model, the feedback ladder and the expressive budget (§1–§4); token architecture, component conventions and the application map (§6–§8); motion principles, values, patterns and reduced forms (`09-motion.md`); sound principles, library and philosophy (`15-sound.md`); the Toast spec (`components/Toast.md`) | 2026-11-21 | — |

### Open

| # | Question | Options | Detail |
|---|---|---|---|
| — | None. O1 (colors a diagram's specification writes itself) was closed on 2026-11-23 by D19: left out of what is drawn, at render time | — | `06-color.md` §5.4 |

The decisions production still depends on lie outside the design language, and are listed in §10.

## 10. Order of work

1. **Playground (D11): done.** The founders reviewed motion and sound and approved the specifications. The design playground at `/preview` replaced it (D26).
2. **D8–D10: decided** on 2026-11-21.
3. **Tooling, sign-in client, performance budgets and hosting: decided** on 2026-11-21. The first three were decided under the founders' delegation and approved by them, with token protection set as a mandatory requirement; hosting on Railway (EU West, Pro) is a founder decision (`FRONTEND_TECH_STACK.md` §2.2, §3.12–§3.17, §8.1–§8.3). The founders authorized the application's implementation on 2026-12-04 (step 10); deploying it waits for their separate instruction.
4. **Identity: decided** on 2026-11-22 (D12–D16): typefaces, one brand color and one background, semantic colors, name, logo and illustration.
5. **`04-type.md`, `06-color.md`, `16-brand.md` and `17-illustration.md`: approved** by the founders on 2026-11-22. First-paint fonts fit the budget: 48.1 KB English, 72.9 KB Arabic. This approval covered adopting and documenting the identity; implementation was authorized separately (step 10).
6. **Project scaffolding with the step 3 toolchain: done** on 2026-11-28 at the founders' instruction (`FRONTEND_TECH_STACK.md` §2.3, `README.md`). The token module and generated CSS it named next were replaced by D32 (2026-12-04): the tokens stay CSS custom properties, written once in `src/styles/`.
7. The sound module and the backend preferences, made by a subagent: `sounds_enabled` (D4), done (`src/lib/sound/`, `15-sound.md` §9); `reduce_motion` (D10), done (eulen-backend PR #137; `src/lib/motion/`, `09-motion.md` §5). Both are read from `GET /v1/me` and written through `PATCH /v1/me/preferences` by one feature module, `src/features/preferences/` (`09-motion.md` §5); the sign-in layer now mounts it for the signed-in account (`src/features/shell/SignedInScope.tsx`, 2026-12-04).
8. Toast, as the reference component, via the full workflow in `CLAUDE.md` §10: **done** (`src/components/toast/`).
9. The component library: **approved** on 2026-12-06 (D33), in the design playground (D26): the button family with the async button, the menus, the form controls, the surfaces, the Data Table, the Modal, Tabs, the interface charts and the chat's components (the Composer, attachments, messages, the Message list, sources, the run status card, the Banner).
10. **The application spine: done** on 2026-12-04 at the founders' instruction: sign-in, the session's lifecycle, the routes and frames of `03-ia-map.md`, the boot script, monitoring, the production image and its CSP (`FRONTEND_TECH_STACK.md` §2.3).
11. **The foundations completed** on 2026-12-04 at the founders' instruction: the component and token architecture as built (D32), `05-layout.md`, `08-interaction.md`, and lint for logical sides and raw values.
12. **Next:** the product's screens, each under its own brief. Their visual design waits until the component library is complete and mature (founder instruction, 2026-12-04); their functional architecture does not.
13. **The signed-in workspace's architecture, from Chat: approved** on 2026-12-05 (`19-workspace-architecture.md`), with the chat components (`components/Composer.md` and the others in `00-index.md`), the backend contract it relies on (eulen-backend #152) and the real-backend tests (`e2e/backend`). Then the Chat screen's design brief, **approved** on 2026-12-06 (`20-chat.md`, D34), and every component it names, built, specified and in the playground the same day: the workspace frame, the rail, the thread list, inline rename, the thread header, the sheet, the source panel, the tooltip, the disclosure, the placeholder, the state message, the composer's controls and lists, the usage hint, and the messages' editing, waiting, thinking, skills and authors (`00-index.md`).
14. **The Chat screen: built** on 2026-12-06 at the founders' instruction, from those components, with attachments end to end (`19-workspace-architecture.md` §14); its merge waits for the founders' approval.
