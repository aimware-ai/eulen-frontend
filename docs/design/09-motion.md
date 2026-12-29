status: approved 2026-11-21 (founder approval of the final specifications; values confirmed in the playground review, D11; D6–D8 and D10 decided). `motion.number` added 2026-12-03 for the Bar Chart and the shimmer revised the same day (§4.5); both approved by the founders on 2026-12-06 with the components that use them (D33). Implemented in `src/styles/tokens.css` and `src/styles/shimmer.css`.
inputs: 01-brief.md, 02-direction.md, FRONTEND_TECH_STACK.md, CLAUDE.md §4.4
unknowns: the performance cost of subtle blur on low-end Android; how calming or distracting students find the motion (needs testing)
grounding: HIG-MOTION, HIG-PRINCIPLES, WWDC18-803*, WCAG 2.2.2, WCAG 2.3.1

# Eulen motion language

Motion in Eulen confirms; it does not perform (`02-direction.md`). This document sets the rules every component follows, the tokens they use, and the shared choreography, so a button, a toast and a research card that do the same thing move the same way.

## 1. Principles

| # | Principle | Test |
|---|---|---|
| M1 | **Every animation has a job:** orientation, causality, feedback or status `[D:HIG-MOTION]`. An animation with no job is deleted. | Each entry in a component spec names its job. |
| M2 | **Change in place.** Something that changes state transforms where it is. | No outcome is shown by removing one element and adding another elsewhere. |
| M3 | **Only what changed moves.** Words, icons and layout that stay the same do not animate. | Shared words in a label swap have no transition. |
| M4 | **Effort is visible; outcomes are brief.** The expressive budget goes to waiting on real work, never to celebrating routine results. | No outcome effect runs longer than 450 ms. Effects that span the whole surface play only while work is in progress. |
| M5 | **Calm physics.** Ease out to enter, ease in to leave, and leave faster than you arrive. Springs are critically damped, except one small "landing" on an outcome badge. No shakes. | Exit ≤ 70% of enter. Overshoot ≤ 4%, only on outcome badges. |
| M6 | **Direction follows the document.** All spatial motion is written in logical terms (inline-start, inline-end), so it mirrors in Arabic. | Every animation mirrors in RTL with no code change. |
| M7 | **Never wait on motion.** Input is accepted during every animation, and any animation can be interrupted and retargeted from its current value. | Clicking mid-animation acts at once; nothing jumps. |
| M8 | **Every animation has a reduced form** that keeps the information but removes the travel (§5). | The reduced-motion pass shows the same states, with opacity changes or instant swaps. |

## 2. Budgets

| Budget | Rule |
|---|---|
| Frequency | Interactions that repeat often (typing, list navigation, each streamed token) get no decorative motion `[D:HIG-MOTION]`. |
| Concurrency | At most one expressive effect on screen: two working-light laps (§4.6) never run at once. On a run's card, Eulen's motion is paced by the lap (§4.6): the two are one moment of real progress, never two effects. |
| Duration | Feedback ≤ 200 ms. Surface enter ≤ 350 ms. Outcome ≤ 450 ms. Loops run only while their work runs. Motion that starts on its own and keeps moving for more than 5 s beside content the student can still use needs a way to pause, stop or hide it `[S:WCAG 2.2.2]`; the system reduced-motion setting is not a listed technique for that criterion, and cancelling the work is not a mechanism. So nothing that starts on its own moves for more than 5 s at a time:<br>• the working light moves only in single laps of about 3 s (§4.6, D8);<br>• a spinner or shimmer started by the student's own action (pressing Export, sending a message) may run until the work settles, since that motion does not start on its own;<br>• a spinner or shimmer that starts on its own (for example, on a page the student reopens while work is still running) settles into its reduced form after 5 s, while the status text keeps updating. |
| Flashing | Nothing flashes more than 3 times per second `[S:WCAG 2.3.1]`. |
| Blur (D6) | Subtle only: ≤ 2 px, on text spans and on surfaces entering or leaving, on elements under about 25 × 10 rem. Never on large surfaces, backgrounds or while scrolling. Each blurred pattern must pass a performance trace on a low-end Android device. |

## 3. Tokens (named by job)

Values were derived from the measured references, moved toward calm, and confirmed in the playground review (2026-11-21). They live as CSS custom properties in `src/styles/tokens.css`; a component whose motion runs in Motion keeps its values beside it, naming this document (`12-design-system.md` §6, D32).

| Token | Job | Value | Reference measurement |
|---|---|---|---|
| `motion.feedback` | hover, focus, small color and opacity changes (buttons: see `motion.control`) | 120 ms, ease-out | 120 ms in / 120 ms out |
| `motion.control` | a button's background, border and label color (D25) | 300 ms, ease-out | 300 ms (Reference A's buttons) |
| `motion.press` | a button settling while pressed (D25) | scale 0.97 over 150 ms, ease-out, both ways | 150 ms, 0.97 |
| `motion.button.content` | a button's label or icon changing in place (D25, §4.9) | text 150 ms, 4 px, 2 px blur (180 ms with a resize); icon 250 ms from 0.25 with a 2 px blur; width 240 ms | the same |
| `motion.text` | a label or status line changing words; a chart's reading taking its summary's place, and back (`components/BarChart.md`; out `--motion-text-out`, in `--motion-text-in` after `--motion-text-delay`) | out 150 ms (fade, blur to 2 px); in 200 ms starting 60 ms later (from a 2 px blur); 40 ms between words; at most 4 words staggered | out 340 ms, in 440 ms, 80 ms between words, 3 px blur |
| `motion.icon` | an icon or glyph swapping | 200 ms cross-fade, scale 0.8 → 1 | 250 ms |
| `motion.resize` | a surface changing height or width | 240 ms, strong ease-out | 240 ms |
| `motion.dock` | the composer settling from the new chat's middle to the conversation's foot, and back (§4.12) | 320 ms, ease-out (the rail's curve) | the rail's own motion: `motion.menu-in` on ease-out over its 17.5 rem |
| `motion.thinking-dots` | the character's thinking: three dots bouncing one after another (§4.13) | one loop of 1,800 ms on `ease.sweep`: each dot rises and falls in the first 44% of it, 220 ms after the last (`--motion-thinking-dots-stagger`), then all rest; it loops until the thinking ends; the figure gives way to them and comes back on `motion.enter` | the familiar three-dot wait, kept slow and low |
| `motion.enter` | a surface appearing (toast, menu, sheet, dialog) | 320 ms, strong ease-out; travel 0.75 rem; scale 0.98 → 1; blur 2 → 0 px | 350 ms, 48 px, 0.97, 2 px |
| `motion.exit` | a surface leaving | 200 ms, ease-in; travel 0.5 rem; opacity to 0; blur 0 → 2 px | 250 ms, 16 px, 2 px |
| `motion.outcome` | pending resolving to success or failure (§4.4) | 450 ms in total | 150–200 ms swap (A); ~950 ms badge plus ~2.6 s card effects (A+) |
| `motion.line` | the admin's plan line drawing itself, once, when an account opens (`--motion-line`; `56-admin.md` §5) | 700 ms on `ease.standard`; drawn whole at once with reduced motion | none: Eulen's own |
| `motion.pending` | the pending shimmer: a soft light across a status label while waiting (§4.5) | 2,400 ms loop: a 1,600 ms sweep on `ease.sweep`, then 800 ms of rest; band 5em; a label that starts on its own sweeps twice (4.8 s) | 2,000 ms, linear, no rest |
| `motion.spinner` | the ring spinner turning (`src/components/spinner/`) | one turn every 800 ms, linear | — |
| `motion.working` | the long-work border light (§4.6) | one lap of about 3 s, linear, fading in and out; at the start and on each real progress step, at most one lap every 15 s; a still working edge between laps; the edge fades out over 300 ms on settle | the `border-beam` package, circling continuously; fades on settle |
| `motion.stack` | stacked surfaces dimming and stepping back | 320 ms; each depth −8% opacity, scale −3% | 350 ms |
| `motion.toggle` | a thumb or indicator travelling | 300 ms; overshoot ≤ 1 px, then land | 350 ms, 1 px overshoot |
| `motion.chip` | a chip's color and press (`components/Chip.md`) | 150 ms, `cubic-bezier(0.2, 0, 0, 1)`; press to 0.97 | 150 ms, the same curve, 0.97 (Reference A's chips) |
| `motion.reorder` | rows of a table gliding to a new order (`components/DataTable.md`) | 320 ms, ease-out cubic `(0.33, 1, 0.68, 1)`, no overshoot; a row from far away starts just past the visible edge | Morphin's Data Table: 450 ms on the same curve; a strong ease-out lands a long move in a tenth of the time and reads as a jump |
| `motion.avatar-lift` | a group of avatars lifting under the mouse, and settling | 320 ms, strong ease-out, no overshoot; the pointed avatar rises 4 px and grows to 105%, each step away keeps 45% | 320 ms with a strong overshoot (not adopted, M5) |
| `motion.number` | a number rolling to a new value: each changed digit turns on its own strip, in the interface's digits (`components/BarChart.md`, `components/UsageMeter.md`; `src/components/rolling-number/`) | 320 ms per digit, `cubic-bezier(0.2, 0, 0, 1)`; the last digit first, 30 ms apart, at most 120 ms of stagger, so a roll ends within 440 ms; no roll on first draw or for a value that follows the pointer | 550 ms per digit, 30 ms apart, at most 150 ms (Morphin's Bar Chart, not adopted: past the outcome budget) |

**Easing tokens:**

| Token | Curve | Used for |
|---|---|---|
| `ease.out-strong` | cubic-bezier(0.22, 1, 0.36, 1) | enter, resize |
| `ease.out` | standard ease-out | feedback |
| `ease.in` | cubic-bezier(0.4, 0, 1, 1) | exit |
| `ease.linear` | linear | progress and loops only |
| `ease.sweep` | cubic-bezier(0.45, 0, 0.55, 1) | the pending shimmer's sweep (§4.5) and the focus trace's lap (§4.11): it gathers speed and slows again, as a light passing by does |

## 4. Choreography patterns

Each pattern is reused by every component that does the same job (`12-design-system.md` §8).

### 4.1 Enter and exit
A surface enters from where it belongs (a toast from below in its corner, a menu from its trigger, a sheet from its edge) and leaves the same way, faster. Only opacity, transform and a subtle blur (D6) are animated, never layout.

### 4.2 Change in place
A pending element keeps its box. Its badge and label change, and if its height changes it eases to the new height on `motion.resize`.

### 4.3 Text morph (only the changed words)
1. Split the old and new text into words, **by spaces only**: Arabic letters are never split, because splitting breaks letter joining.
2. Shared words stay put. Changed words cross-fade on `motion.text` with the subtle blur: outgoing words fade and blur out and are hidden from assistive technology; incoming words resolve from blur, staggered in reading order (right to left in Arabic).
3. At rest, the label is one plain string, and screen readers announce only the new text.
4. **Nothing stays on a word once it has resolved** (2026-12-13). A changed word's animation fills `backwards` only, never `both`: a finished animation held on the word keeps it on a compositing layer of its own, and the pending shimmer (§4.5), drawn through the label's clipped background, cannot paint a word on another layer, so the changed words of a shimmering label were left invisible (found with the Progress Bar's pending label, `components/ProgressBar.md`; `src/components/morph-text/morph-text.css`).
5. **Under the shimmer, changed words appear at once** (a fix, 2026-12-13). Inside a `[data-shimmer]` label the morph could never be seen: a changed word on its own layer went unpainted while it resolved, and with `both` stayed unpainted after, so the student saw words missing, never a morph. Changed words there now appear at once instead, and the light still says the label is changing. This holds for every shimmering label: the chat's status line (each new phrase appears at once, `components/Message.md`), a pending toast's title while it is still pending, an attachment's reading line and a pending Progress Bar's label. A label that stops shimmering in the same change, such as a toast or a bar reaching its outcome, morphs as usual.

### 4.4 Outcome (pending → success or failure), D7
Selected by design judgment: Reference A's restraint, plus two details from Reference A+.

| Time (ms) | Success | Failure |
|---|---|---|
| 0–120 | The spinner fades out. | Same. |
| 0–200 | The badge fills with the status color and swells to 108%. | Same, in the failure color. |
| 200–450 | The badge lands at 100%, with at most 3% undershoot. | Same. |
| 120–400 | The check draws itself (stroke). | The cross draws itself, one stroke after the other. |
| 0–360 | The label morphs (§4.3). | Same. |

**Not adopted, with reasons:**

| Effect | Why not |
|---|---|
| Card-wide color wash | A second expressive moment on a routine event (M4); color at that scale competes with content. |
| Expanding ripple and word nudge | Decorative; the 1 px nudge is below perception yet costs a layout-wide animation. |
| Slow outline glow (~1.6 s) | Lingers after the outcome is understood, against brevity. |
| Shake on failure | Reads as blame, against Eulen's voice for errors (`EULEN_VOICE.md` §4.4: plain, never blaming). |

### 4.5 Pending (short waits)
The ring spinner, Eulen's one loading indicator (a faint full ring with a rounded arc a quarter of the ring long, turning on `motion.spinner`), in the badge or in place of a button's icon, and a `motion.pending` shimmer across the status label. Reduced form: the ring held still, and the label "…".

**The shimmer (the standard; revised 2026-12-03, replacing the linear 2 s glint approved on 2026-11-21, and approved by the founders on 2026-12-06, D33).** One implementation, `src/styles/shimmer.css`, used by every component that shimmers (the Chip's label, the pending Toast's title, the chat's status line, an attachment's reading line, a pending Progress Bar's label). Words that change while a label shimmers change at once (§4.3, item 5). A component marks the element that holds the words with `data-shimmer` and, if its label is not already its resting color, names the two colors.

| Part | Specification |
|---|---|
| Colors | Two text tokens on the label's ground: the **base**, the label's resting color (`--shimmer-base`, by default the label's own color), and the **highlight**, the strongest ink on that ground (`--shimmer-highlight`, by default `color.text.primary`). The band carries the words from the base toward the highlight and never toward the ground, so contrast only rises as it passes: the lowest contrast at any moment is the resting label's, which clears 4.5:1 (5.82:1 on a chip's fill in light, the lowest case; 06-color.md §4, rule 11). The previous glint, toward the ground, fell to 1.7–2.4:1. |
| Band | 5em wide, so it keeps its size relative to the words at every text size and in both scripts. A raised-cosine profile (0, 15, 50, 85, 100, 85, 50, 15, 0% of the highlight, mixed in Oklab): no edge, no flat top, no visible steps. Drawn through the clipped background of the words (`background-clip: text`), with room around the box (0.5em above and below, 0.25em at each side, returned by margins) so descenders, Arabic marks and overhanging letters are painted whole. |
| Timing | A 2,400 ms loop: the band crosses from just before the start edge to just past the end edge in 1,600 ms on `ease.sweep`, then rests out of sight for 800 ms. It starts at once, so the label answers within 100 ms. |
| Direction | The band travels in the reading direction of the words themselves (`:dir()`), left to right for English and right to left for Arabic, also when an Arabic label sits in the English interface. |
| How long | `data-shimmer="loop"` runs until the work settles, only for work the student started (a toast answering their own action). `data-shimmer="brief"` sweeps twice (4.8 s) and rests, for a label that starts on its own (the Chip): under WCAG 2.2.2's 5 s (§2). |
| Reduced motion | No band: the words hold still in the base color, which still reads as "not finished" beside the held spinner or the word itself ("Reading your file"). Under both the device setting and Eulen's own (§5). |
| Forced colors | No band and no motion: the system's text color. |
| Performance | Only `background-position` animates: no layout (measured: 0 layouts over a loop in Chromium); a repaint of the label's own box per frame. A trivial paint-only animation costs the same main-thread time in the measurement, so the cost is that of any non-composited animation, not of the gradient. A composited version would need a second, hidden copy of every word (including the toast's morphing words) and was not adopted. The brief run also means a chip's shimmer costs nothing after 4.8 s. |
| Meaning | Decoration of words that already say the state; never the only signal. The words that are announced are never the ones drawn with the shimmer (the toast's title keeps a plain, visually hidden copy). |

### 4.6 Working (long, genuine work)
The one expressive moment the direction allows: a slow light travelling around the border of the surface doing the work. It is a CSS port of the `border-beam` technique (MIT, notice kept; `FRONTEND_TECH_STACK.md` §6.2): a conic gradient masked to the border and animated through a registered custom property, in Eulen's palette (never rainbow).

**Where (D8).** Only on deep research runs and Council sessions, on the work's own surface: the research card or trail in its thread and, since D40, the Council trail or card in its thread. Anyone viewing that surface sees it, including the other participants of a shared thread, because the backend broadcasts research and Council progress to all of them. It never appears on toasts, agent tasks (which run on a schedule and are read, not watched: a task's page shows Eulen in the task's state, still on arrival, `17-character.md` §9), uploads, exports, chat or navigation.

**When it moves (D8).**
1. One lap when the run starts.
2. One lap each time real progress arrives: a research round completes (`research_progress` reports a higher `batches_completed`), or a Council stage advances (`council_progress` for a member watching, the trail's steps for its student since D40; `council_stage` before).
3. At most one lap every 15 s. Progress that arrives inside that gap updates the status text only.
4. Never two laps at once on screen. The backend lets a student run up to three jobs at once; a lap due while another is running is skipped.
5. Between laps, the surface keeps a still edge in the working color (Royal Blue, `color.brand`, `06-color.md` §1), and Eulen holds still.
6. **Eulen and the light are one moment.** Eulen's character sits at the card's header start, in the state the work is in (`17-character.md` §9), and is paced by the lap (§5.5 there): its state's motion plays with a lap and with a change of state seen on the card, briefly, and never on its own. So a step of real progress is seen once, as the light going round while Eulen thinks (its dots, held still on the card) or reads, and the card is otherwise still.

Each bout of motion lasts about 3 s and then stops, so the light stays under WCAG 2.2.2's 5-second line, and every movement means something real happened. The edge shows only while the work runs, fades out on settle, and is hidden in forced-colors mode, where the status text carries the state.

**As built (2026-12-05, `src/components/run-status/`, `components/RunStatus.md`).** `run-status.css` draws a lap with `@property --eulen-working-angle` turned once over `motion.working` (`--motion-working`, 3 s; the edge settles over `--motion-working-settle`, 300 ms). `working-light.ts` holds the rules: a lap at the start and per progress step, at most one every 15 s per surface, one lap on the page at a time, none for a surface that appears with its work already running, none when motion is reduced. A lap is ended by its length, read from the token in either unit (a built stylesheet writes 3000ms as 3s), never by `animationend`, which does not fire where the light is not drawn.

**The Research trail (2026-12-15, D39; `components/ResearchTrail.md`).** On a Deep research run's trail, "real progress" is the plan, each part of the question whose look ends, and the writing; a search, which arrives several times a minute, changes one line and never laps. A part a later plan adds comes in on `motion.enter` (0.25 rem, opacity), and a part's line fades in on `motion.text` when it changes; neither moves on first draw. The report, which the backend sends whole, is revealed in place at word ends over 1.2–4 s (0.35 ms a character), the pace of reading its first lines, then handed to the stored answer in the same layout; it never makes the student wait for words that are there, and it is instant under reduced motion and in a hidden tab.

### 4.7 Stack
Newer surfaces sit in front. Each step back dims and shrinks per `motion.stack`, and hover or keyboard focus spreads the stack. Swipe-to-dismiss follows the pointer 1:1, carries its release velocity, and goes toward inline-end or down.

### 4.8 Press and toggle
Press: `motion.press`, the scale settles to 97% over 150 ms and returns the same way when the pointer lifts; the color changes on `motion.control` (D25). **A press keeps its whole target.** Only the drawing settles: the control's hit area (its `::after`, the 44 px reach, or the control's own area for a Date Picker day and an Action Card) counter-scales by `1 / press-scale` on the same `:active` rule, with the same duration and easing as the press, so the two move in step and the target stays at its resting size throughout (at most 0.06 px larger mid-press at 0.9, never smaller). Without it the target shrank with the control (44 px to 39.6 px at the choice controls' 0.9) and a press that began near its edge was lost when the pointer lifted. Reduced motion, which removes the press, removes the counter-scale with it. Every control that settles on press does this: Button, Chip, the Checkbox and Radio without a visible label, the Number Field's steps, the Date Picker's days, the Time Picker's rows and the Action Card (the Slider's thumb is dragged, so where it is let go does not matter); `e2e/press-target.spec.ts` holds a press at the edge of each target in every browser. Toggle: the thumb or indicator travels on `motion.toggle` (the Dropdown's segmented row is the first, `components/Dropdown.md` §Motion). The Gooey indicator for the reasoning dial (`02-direction.md` §8) is the one candidate for a richer toggle: the `liquid-gooey` SVG blur-and-threshold technique, driven by Motion (`FRONTEND_TECH_STACK.md` §6.2).

### 4.9 Button content
A button whose label or icon changes keeps the previous content as an inert copy that fades out while the new content fades in: text slides 4 px with a 2 px cross-blur, icons scale from a quarter with a 2 px cross-blur, and the button eases to its new width, carrying an unchanged icon with its edge. A change during a change continues from what is on screen. Its menu enters from 95% scale and a 2 px blur over 150 ms, leaves 0.25 rem down over 100 ms, and a highlight slides between its rows over 240 ms (`components/Button.md` §Motion); that menu is the Dropdown's surface, shared with the Select (`components/Dropdown.md` §Motion). Reduced form: an instant swap.

### 4.10 The sliding highlight (mandatory standard)

When a student moves across a set of sibling options, by pointer or by keyboard, one highlight slides from option to option beneath them. It is part of Eulen's identity, first drawn on the Dropdown's menu (`components/Dropdown.md` §Motion), and it is **mandatory** (D31): every component, now and future, in which a highlight or the keyboard's focus moves among a set of sibling options (menus, list boxes, calendars and other grids, lists of choices and the like) uses this behavior, with these values, through the shared implementation below. In such a set, a hover or focus fill that each option paints for itself does not meet the standard. Where it applies and where it does not, with reasons: `12-design-system.md` §7, item 9.

**Job:** orientation (where the pointer or focus is) and causality (it came from there). It is feedback on a frequent interaction, so it is brief and calm, and it never delays input (M7).

**Values.** One surface per set, the same everywhere:

| Part | Value | Token (`src/styles/tokens.css`) |
|---|---|---|
| Glide (position and size) | 240 ms, `cubic-bezier(0.165, 0.84, 0.44, 1)` (quartic out: quick to leave, a long soft landing, no overshoot) | `--motion-highlight`, `--ease-highlight` |
| Fade, while gliding | 120 ms, on the same curve | `--motion-highlight-fade`, `--ease-highlight` |
| Fade, appearing in place | 120 ms, ease-out, with no travel | `--motion-highlight-fade`, `--ease-out` |
| Color | `color.fill`; a tint of its own where an option asks for one (`data-variant`): a destructive menu row's 10% failure tint; on a range's band, the fill with 8% of the text color | `--color-fill` |
| Shape | the option's own box, measured (its position, width and height), with the option's own corners: `--radius-menu-item` (0.625 rem) for rows, `--radius-pill` for a calendar's round days, both with `--corner-shape` | — |
| Layer | under the option's content, its chosen ink and its focus ring; over any band the options sit on | set by each component |

**Behavior.**

1. **Where it goes.** To the option the student moved to last: the one under the pointer, or the one holding keyboard focus (focus the browser shows, `:focus-visible`, or that a key among the options moved), so a press with the mouse does not move it by itself. In a Base UI menu or list box, it goes to the row Base UI marks `data-highlighted`, and a submenu's trigger stays lit while its submenu is open.
2. **Arriving.** With nothing lit, it fades in where it lands, without travelling: opening a menu, or reaching a set's first option, never slides it in from nowhere. Every later move glides from where it is.
3. **Holding.** While the pointer crosses a gap, a label, a separator or an option it cannot take, it stays on its option, so it does not flicker.
4. **Leaving.** When the pointer leaves the set, it goes back to the option holding keyboard focus, or to the chosen option where the set rests there (item 5); otherwise it fades out where it is, and the next option is reached by gliding from that place.
5. **Resting.** A popup may rest it on the chosen option while nothing else is lit (the Dropdown's radio rows and the Select, `restOnChecked`), so the list opens with the current choice lit. A set that stays on the page (a group of radio rows) does not rest: its own mark shows the choice, and a lasting fill would read as a second selection.
6. **Unavailable options.** The pointer passes over a disabled or unavailable option. The keyboard can still land on one, and then it is lit, so the reader sees where focus is while it is announced as unavailable.
7. **Interruption.** A new target in mid-glide retargets from where the surface is now; nothing jumps or restarts (M7).
8. **Layout changes.** When the set changes size (a width that follows its trigger, a font loading), the surface follows its option at once, without gliding.
9. **Other states.** It lies under the option's own drawing, so a chosen option's ink, today's ring, a disabled option's dimming and the focus ring stay as they are.

**Reduced form (§5).** Nothing travels: the highlight is on the new option at once. The menus do not draw the surface, and each row paints its own highlight; other sets place the surface without a transition.

**Forced colors.** The surface is not drawn. The options' own `Highlight` outlines (menu rows) and focus rings show where the pointer or focus is.

**Right to left.** Options are measured from the set's physical left and the surface is placed from there, so it tracks its option in a mirrored layout with no special case.

**Implementation.** `src/components/highlight/slide-highlight.ts` places the surface. It measures the option with `offsetLeft` and `offsetTop` (unaffected by a popup's opening scale), moves the surface with `translate`, `width` and `height`, follows attribute changes through a `MutationObserver` and size changes through a `ResizeObserver`, and copies the option's `data-variant`. The motion is in `highlight.css` (`.eulen-highlight`). What the surface follows is the caller's:

- `SlidingHighlight` (`src/components/menu/`) follows Base UI's `data-highlighted`: the Dropdown, the Select and the split button's menu.
- `ItemHighlight` (`src/components/highlight/`) follows the pointer and keyboard focus, for options that take focus themselves: the Date Picker's days, the Time Picker's rows, the Timeline's points, the Radio's rows, the chapters' names in Settings' contents (`23-settings-account.md` §3.1) and the Dashboard's conversations, deadlines and findings (`33-dashboard.md` §7).

A new component in scope renders one of the two inside the element that holds its options, gives the surface its layer and shape, and paints no hover or focus fill on the options themselves.

### 4.11 The focus trace

A field typed into shows that it took focus by one lap of a soft line around its edge (`08-interaction.md` §2.1). The technique is the working light's (§4.6), a conic gradient masked to the edge and turned once through a registered angle, in ink where the working light is Royal Blue, and with a different job: the working light says Eulen is working and may lap again; the trace says "here" once.

| Part | Value |
|---|---|
| Lap | `motion.focus-trace`, 1,400 ms, on `ease.sweep`, once |
| Line | 2 px, 2 px clear of the field's edge (both hairlines, in px at every text size), `color.focus` at no more than 60%, thinning to nothing over the trailing 160° of the turn |
| Presence | in by 14% of the lap, whole until 40%, then fading steadily to nothing at the lap's end: no cut-off |
| Start | the middle of the top edge; clockwise, counter-clockwise in Arabic |
| The edge | in `color.focus` from the moment focus arrives until it leaves, on the control's own color time |
| Reduced | no line; the ink edge alone |

### 4.12 The composer's place

On a new chat the composer rests in the middle of the column together with Eulen and the new chat's line above it, centred as one group; once the first message is sent it rests at the conversation's foot for the rest of the thread (`20-chat.md` §4.2). It is one composer throughout, so it travels between the two places rather than appearing in the other, and it moves as the rail does when it collapses and comes back (`components/WorkspaceFrame.md`): on the same ease-out curve, with what is beside it following in step, so nothing jumps.

| Part | Value |
|---|---|
| What moves | the column's free height, shared between the space above the conversation and the space below the composer: half each on a new chat, where the conversation keeps the new chat's own height, all to the conversation in a thread. The shares always sum to one and the new chat's height eases out with its share, so the composer's place follows the curve exactly |
| When the new chat's height changes | (the ways to start arriving or leaving) the layout takes the new height at once, and Eulen with its line and the composer glide from where they were drawn, by half the change each, apart or together: the same 320 ms ease-out, interruptible from where they are; nothing moves under a press: from a pointer going down in the chat until it is let go, a glide holds and a change waits, so what was pressed gets its click |
| Time and curve | `motion.dock`, 320 ms on `ease.out`: longer than the rail's 150 ms because its way is longer (about half the column), within the 350 ms a surface may take |
| Both ways | the same motion settles it and raises it again; a move interrupted by the other turns back from where it is (M7) |
| Content | the new chat's line leaves with the new chat; the thread's first message and its answer arrive in place above the moving composer, which never covers them |
| Reduced | the composer is in its new place at once |

### 4.13 The character

Eulen's character moves on critically damped springs between still poses, one per state; a state's own motion is very small and brief (under 5 s) unless it stands beside work the student started; on the surfaces of long work it is paced by the working light instead, still between laps (§4.6, item 6); the eyes follow the pointer, softly bounded; arrival gestures stay inside the 450 ms outcome budget. Thinking is three bouncing dots the figure gathers into and comes back out of (`motion.thinking-dots`, `17-character.md` §4); reduced, the dots appear at once and hold still. It runs on Motion's frame loop only while something moves. The full specification is `17-character.md` §5–§6.

## 5. Reduced motion

Every pattern switches to its reduced form when **either** the device asks for reduced motion (`prefers-reduced-motion: reduce`) **or** the student turns on "Reduce motion" in Eulen (D10).

**The setting (D10).**

| Element | Specification |
|---|---|
| Place | Settings → Preferences → "Reduce motion", a switch with one line of explanation, next to "Sounds". Copy is written in both languages with `ux-writing` at implementation time. |
| Default | Off, which means "follow the device". |
| Behavior | It can only add reduction. With it off, a device that asks for reduced motion still gets reduced motion; there is no way to force full motion. |
| Effect | Immediate, with no reload. Animations already running settle to their end state. |
| Storage | `reduce_motion` on `PATCH /v1/me/preferences` and `GET /v1/me`, default `false`, so it follows the student across devices. Added to the backend on 2026-12-03 (eulen-backend PR #137, migration 0063) under `CLAUDE.md` §1.3. Before sign-in, a device-level value is used, defaulting to off. |
| Mechanism | The token build emits each reduced form under both the media query and a root attribute set from the preference, and Motion is configured to treat motion as reduced when either applies. Components do not check the preference themselves. |

| Pattern | Reduced form |
|---|---|
| Enter / exit | Opacity only, 150 ms; no travel, scale or blur. |
| Change in place / resize | Instant height change. |
| Text morph | Instant swap. |
| Outcome | Instant badge and glyph change; the color still changes and the text still announces. |
| Pending shimmer | No band: the words hold still in their resting color; the ring spinner held still. |
| Working light | No laps; the still working edge, plus progress text. |
| A research report's reveal (D39) | Instant: the whole report at once. |
| A research trail's row or line arriving | Instant. |
| Stack, toggle | Instant. |
| The composer's place (§4.12) | Instant. |
| Number roll, chart bars | Instant: the new value and heights at once. |
| The character (`17-character.md` §10) | Its state's still pose, at once; no pointer following, blinks or gestures. |

No information depends on motion: every state also has text, a shape (check or cross) and an announcement.

**Implementation.**
- `src/lib/motion/preference.ts`: the setting. Before sign-in, the device value applies (`localStorage` key `eulen.reduce-motion.device`), and tabs follow each other's changes. Once the account's `reduce_motion` is known from `GET /v1/me`, `setAccountReduceMotion()` lets it decide. On sign-out, the device value applies again. This mirrors the Sounds setting (`15-sound.md` §9).
- `src/lib/motion/reduced-motion.ts`: `applyReducedMotion()` runs once in `src/main.tsx`, before the first render. It does three things:
  - It keeps `<html data-reduce-motion>` equal to the setting.
  - It sets Motion's `MotionGlobalConfig.skipAnimations` whenever the setting or `prefers-reduced-motion: reduce` applies. Every pattern driven by Motion (button content, table reorder) has an instant reduced form. A reduced form that fades is written in CSS.
  - When motion becomes reduced, by either source, it finishes every running animation with an end state (`document.getAnimations()`). Loops have no end state; their reduced form in CSS stops them.
- Each component's stylesheet writes its reduced form under both `@media (prefers-reduced-motion: reduce)` and `:root[data-reduce-motion]`, or under `[data-reduced-motion]`, which the component sets from `useReducedMotion()`. That hook combines the two sources. No component reads the setting itself. A new stylesheet does the same; the tokens stay CSS custom properties in `src/styles/tokens.css` (`12-design-system.md` §6, D32), so nothing generates the selectors for it.
- The design playground's Motion setting ("Follow device" or "Reduced") and the "Reduce motion" switch in its Switch section drive the device value.
- The data table's row glide, the one Motion animation driven from JavaScript, is stopped and its rows placed at once.
- **The account's value:** `src/features/preferences/`: `useAccountPreferences()` reads `GET /v1/me` for as long as an account is signed in and hands its `sounds_enabled` and `reduce_motion` to `setAccountSoundsEnabled()` and `setAccountReduceMotion()`; unmounting it, at sign-out, gives control back to the device values and closes the feature's failure toasts; after it, nothing more is written and a write that settles late changes nothing. The sign-in layer mounts it; until that exists, the playground's "Saved to your account" switch specimen does, against a real backend. `PreferenceSwitches` is Settings → Preferences' pair of switches, "Sounds" and "Reduce motion", written through `PATCH /v1/me/preferences` (`useSetPreference`):
  - **States.** Until `GET /v1/me` answers, a status line says the settings are loading, and no switch is drawn from the device's values. If it fails, a message, a next step and "Try again" take their place.
  - **Optimistic.** The change applies at once and is saved in the background. Writes go one at a time, in the order they were made, so the backend keeps the last choice; an older write that settles late never undoes a newer one, and a read of the account that crosses a write never overrides it. A successful write's answer becomes the cached account.
  - **Retried, then undone.** Each write is retried by the API client's rules. The body carries the value itself, so a repeat sets the same value, and the write is sent with an `Idempotency-Key`. Writes run whether or not the device reports a connection, so a write made offline fails and is undone rather than waiting unseen. If it still fails, the switch goes back to the value the backend last confirmed, or to the device's value if none is known yet. A failure toast (D9) names the setting and gives a next step: the backend's own message when it sent one (in the language the backend names in `Content-Language`, the account's, which can differ from the interface's; it keeps that language and its direction, isolated), otherwise by cause (check the connection, try again in a moment, sign in again, or that something went wrong on Eulen's side). It offers "Try again", which repeats the choice, only where repeating can help, and shows the `X-Correlation-ID` as the reference. A repeat updates that toast, and a later save turns it into a success in place.

## 6. Performance

- Animate `transform` and `opacity`. Subtle blur follows the D6 limits (§2).
- Add `will-change` only while animating.
- Use one animation engine: Motion (`FRONTEND_TECH_STACK.md` §2.1 rule 2). GSAP, which Reference A uses, is not used.

## 7. Verification

The playground (D11) runs every pattern in English and Arabic, light and dark, and normal and reduced motion. It was reviewed on 2026-11-21, and the values in §3–§4 are final.

At implementation:
- Performance traces are recorded for every pattern, including blur on a low-end Android device (§2).
- The working light is checked for its lap rules (§4.6), with two runs visible at once.
- The "Reduce motion" setting is checked: it takes effect at once, persists across devices, cannot override a device that asks for reduced motion, and works by keyboard and screen reader in both languages.
