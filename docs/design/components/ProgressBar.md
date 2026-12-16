# Component spec: Progress Bar

status: built 2026-12-13, in `src/components/progress-bar/`, live in the design playground at `/preview#progress-bar`; approved by the founders 2026-12-14 (D37). First used by the reader while a file arrives (`src/features/reader/ReaderFrame.tsx`, `Arriving`), where it replaces a native `<progress>` and the CSS written for it alone.
inputs: `research/2026-12-13-progress-drop-popover-study.md` (TUFFUI's Progress Bar); 12-design-system.md §2 (the state model), §3 (the feedback ladder) and §8; 06-color.md §1, §2, §4 rules 1 to 3 and 8, §5.7 (the pale track); 09-motion.md §4.2, §4.3, §4.4, §4.5 and §6; 15-sound.md §4 and §5; `components/Attachment.md` (sounds for changes only), `RunStatus.md` (progress exactly as the backend reports it), `Toast.md` (the outcome drawn in place); 35-reader.md §5.1; CLAUDE.md §4.2 (goal gradient, response time), §5, §6 item 3
unknowns: which screens other than the reader adopt it (an upload's own page, an export) is each screen's decision
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 4.1.2, 4.1.3), WAI-ARIA 1.2 `progressbar` (`aria-valuenow` left out while the value is not known), HIG-RTL (progress runs in the reading direction; digits keep their order)

## Purpose and admission

**Used for:** one piece of work the student is waiting on, filled by exactly what the work reports: a file arriving (the reader), a file leaving, an export being made. It says what is happening, how much is done, and how it ended, all in one place.
**Not for:** an allowance and what is left of it (`UsageMeter.md`), parts of a whole (`SplitBar.md`), a value read against a scale (`BarChart.md`), Deep research and Council, whose progress is rounds and steps with no total and whose surface carries the working light (`RunStatus.md`, D8), a file in the composer's row (the Attachment chip's ring, `Attachment.md`), or a short wait with nothing to measure (the ring spinner, `09-motion.md` §4.5).
**Primitive:** plain elements. The track carries `role="progressbar"`: a native `<progress>` cannot hold the ink drawn inside it or slide it in place (its content is a fallback, never rendered), which is why the reader's own `<progress>` and its vendor pseudo-elements were removed. The label is the shared `MorphText`; the pending glyph is the shared `Spinner`; the check and cross are Lucide's.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` | `string` | required | what is happening, in the student's terms ("Uploading notes.pdf"), then how it ended ("Uploaded notes.pdf"); it names the bar and changes in place |
| `value` | `number`, `null` | — | how much is done, from 0 to `max`, exactly as the work reports it; `null` or absent while that is not known. Never estimated |
| `max` | `number` | `1` | what `value` counts up to (bytes, for a file) |
| `status` | `working`, `success`, `failure` | `working` | where the work stands (12-design-system.md §2); `working` without a value is drawn as `pending` |
| `valueText` | `string` | — | how much is done in words where a share is not the clearest ("3.1 of 7.4 MB"), in the interface's digits; shown in place of the share and spoken as the bar's value. Never round the done figure up: 7.37 of 7.4 MB is "7.3 of 7.4 MB" |
| `detail` | `string` | — | one line under the bar: why it stopped and what to do next, or a fact about the work; it describes the bar |
| `action` | `ReactNode` | — | one control at the end of the label's line: Cancel while it works, Try again once it failed |
| `silent` | `boolean` | `false` | plays nothing, for work whose start and end the control that began it already sounds |

The words are the caller's (the label, `valueText`, `detail`, the action), whole catalog messages in both languages. The bar owns one message, `progressBar.announce.failed` ("{label}. {detail}", the same shape in Arabic), the failure announcement when a detail is given.

## Behavior

**Only what is known (CLAUDE.md §4.2, goal gradient; §6 item 3).**
- A value that is not a finite number, or a `max` that is not finite or not above zero, is "not known": the bar is pending. Nothing is drawn on the track, and there is no indeterminate stripe sliding back and forth, because motion that looks like progress where none is reported would fabricate it. The pending bar is a still track, the ring spinner turning in the reading slot, and the label in the pending shimmer (`09-motion.md` §4.5), all three of which say "waiting", not "this far".
- A known value is held to the track: below zero is none, past `max` is all.
- **A failure before any report claims no share:** the track stays empty in the failure state, and the bar has no value for assistive technology; the cross, the label and the detail say what happened.
- **The share is floored:** 99.6% done reads "99%", so the bar says 100% only when every byte is done. Rounding up would announce completion that has not happened. The share is settled to a millionth before it is floored, because binary fractions put 0.58 × 100 at 57.99999999999999: 58% done reads "58%", never "57%". `aria-valuenow` is the value as reported, held to the track, never a share multiplied back.
- Once a value arrives, the ink moves to it from where it is; a new value mid-move retargets from there.

**One reading slot.** At the end of the label's line, one slot says where the work stands: the ring while how much is done is not known, then the share (or `valueText`), then a drawn check or a drawn cross. It is at least as wide as the widest share ("100%") with tabular figures, so the label never shifts as the figures change. The slot is hidden from assistive technology; the bar's own value says the same.

**Ending in place (12-design-system.md L2).**
- **Success** fills the track in `color.status.success` and draws a check in the slot; the label changes to its past tense ("Uploaded notes.pdf") by the text morph.
- **Failure** holds the ink where the work stopped, in `color.status.failure`, and draws a cross; the detail line, in the failure color, says why and what to do next ("The connection was lost. Check it, then try again."), and the action offers Try again.
- **Starting again** after an end (Try again) is a status change back to `working`, so the same bar runs again, heard (`loading`) and said (its label, politely); it does not become a second bar.

**Focus, for callers.** The bar takes no focus of its own. When a bar takes the place of the control the student pressed (an Upload button becomes the bar), move focus to the bar's action (Cancel), and when the control comes back (Cancel, Start over), move focus to it, so focus never falls to the page (WCAG 2.4.3). The playground's upload does this.

**Large text and narrow columns.** The track is 0.25 rem tall, so it thickens with the reader's text size. The label wraps rather than being cut (it is the bar's name); when the label would be squeezed below 10 rem, the reading slot and the action wrap under it, at its end.

## States

| State | What shows |
|---|---|
| Pending (`working`, no value) | the still empty track; the ring spinner in the slot; the label in `color.text.secondary`, shimmering up to the primary ink; the bar has no value for assistive technology |
| Working | the ink at the floored share; the share (or `valueText`) in the slot; the label in the primary ink |
| Success | the full track in success; a drawn check; the label in its past tense; said politely |
| Failure | the ink held where it stopped, in failure; a drawn cross; the detail in failure; Try again; said at once |
| Failure before any report | the empty track; a drawn cross; the detail in failure; Try again; no value for assistive technology; said at once |
| Working again | back to pending or working, in place; `loading` is heard and the label said politely |

## Anatomy and measurements

| Part | Measure |
|---|---|
| Whole | a grid, 0.5 rem between the head, the track and the detail; it shrinks to its column |
| Head | a wrapping row, 0.25 rem between rows and 0.5 rem between items, in `subhead`: the label (growing, at least 10 rem before the slot wraps), the reading slot pushed to the inline end, then the action |
| Reading slot | at least 3.5 ch, tabular figures, `color.text.secondary`; glyphs 1 em square, stroke 2.5 |
| Track | 0.25 rem, a capsule on `color.fill`, clipping the ink; with more contrast it takes a 1 px `color.border.control` edge |
| Ink | the track's full width in `color.text.primary`, slid back from the inline end by what is not done, so its rounded end is the leading edge |
| Detail | `footnote`, `color.text.secondary` (`color.status.failure` on failure), wrapping |

## Color

| Draws | Token |
|---|---|
| Ink | `color.text.primary`; `color.status.success` on success; `color.status.failure` on failure |
| Track | `color.fill`, as a chart's track (`color.chart.track`, 06-color.md §5.7) |
| Label | `color.text.primary`; `color.text.secondary` while pending, under the shimmer |
| Reading slot | `color.text.secondary`; the check in success, the cross in failure |
| Detail | `color.text.secondary`; failure on failure |

**Ink, not Royal Blue.** 06-color.md gives Royal Blue to Eulen itself (§1, §4 rule 1). Working is blue "because it is Eulen's own work in progress" (§2), and the Working row's "progress indicators" are indicators of that work: deep research and Council, whose surface carries the working light (D8). A file the browser is moving, or a file arriving from storage, is not Eulen's work, so the bar is drawn in the neutral ink, as the primary button is (§4 rule 3) and as the reader's bar already was. If the bar is ever used for Eulen's own long work, a brand tone is added then; none is built now.

Measured from the token values (06-color.md tables): the ink on its track is the code-text pairing, 14.16, 14.94, 15.63 and 16.84:1 in the four appearances; success on a fill 4.85, 8.28, 7.69 and 12.08:1; failure on a fill 5.15, 6.40, 7.77 and 10.54:1; all above the 3:1 a graphical part needs (WCAG 1.4.11). The track against the page is 1.12 to 1.16:1, a recessive aid like a chart's track; with more contrast it gains a control edge (7.41 and 9.28:1). The state is never color alone: each end has its glyph and its words.

**Forced colors:** the track keeps a `CanvasText` edge, the ink is `Highlight` in every state, and the slot and the detail are `CanvasText`; the glyph and the words carry the outcome.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The ink moves to a new share | `translate` on `motion.resize` (240 ms, `--ease-out-strong`); retargets from where it is; under `:dir(rtl)` the slide is mirrored, so it fills from the right | at once |
| The ink's color at an end | `motion.feedback` | at once |
| The slot changes what it shows (ring, share, check, cross) | the new glyph fades in from 80% on `motion.icon`; only a change of state replays it, never a new share | at once |
| The check or cross | draws itself (stroke) over `motion.draw` (280 ms) after `motion.feedback`; the cross's second stroke `motion.draw-stagger` (140 ms) after the first (09-motion.md §4.4) | drawn at once |
| The label changes | the text morph, only the changed words (09-motion.md §4.3); while pending it shimmers, and words that change under the shimmer change at once | at once; the shimmer still, in the secondary ink |
| Pending | the ring spinner (`motion.spinner`) and the shimmer (`motion.pending`, `loop`: the student started the work) | the ring held still; no band |

Nothing moves for its own sake: the ink moves only when the work reports, and there is no indeterminate animation. Only `translate` moves the ink (09-motion.md §6).

## Sound

Only changes are heard (15-sound.md §4, as the Attachment chip): `success`, subtle, when the work ends well; `error` when it fails; `loading`, subtle, when work starts again after it had ended. A bar that appears already working, finished or failed is silent, because the control that began the work already sounded its press. Each cue has its words on the same change (§Accessibility contract, Live). `silent` turns every cue off, for a caller whose own control sounds the work's start and end.

## Accessibility contract

- **Role and name:** the track is a `progressbar` named by the label (its plain, unanimated copy), with `aria-valuemin` 0, `aria-valuemax` `max`, `aria-valuenow` the held value (`max` on success) and `aria-valuetext` the floored share in the interface's digits, or `valueText`. While pending, and after a failure before any report, it has no `aria-valuenow` and no value text, which is how a bar with no known value is read. The detail describes it (`aria-describedby`).
- **Live:** an `output` (polite) and a `role="alert"` region, both visually hidden and mounted from the first render, filled on the same changes the sounds mark (12-design-system.md §2 and L4: seen, said and heard together). Work starting again after it had ended says the label politely ("Uploading notes.pdf"); success says the label politely ("Uploaded notes.pdf"); failure says the label and the detail at once ("Couldn’t upload notes.pdf. The connection was lost. Check it, then try again.", `progressBar.announce.failed`), or the label alone without a detail. The share is never announced as it moves.
- **A bar that appears is not announced,** working or settled: it stands where the control the student pressed was, a live region filled as it mounts is not reliably heard, and the press on the caller's control is the acknowledgement. The bar itself, reachable and named, says where the work stands.
- **Hidden:** the reading slot and the drawn words of the label; the bar's value and name say the same.
- **Direction (HIG-RTL):** in Arabic the ink fills from the right and the slot sits at the left end of the label's line; the share is in Arabic-Indic digits ("٤٢٪", with the direction mark Intl writes to keep the sign by its number); the check and the cross do not mirror. The label, the value text and the detail resolve their own direction (`dir="auto"`), so a file name in Latin letters reads correctly inside an Arabic label.
- **Large text:** sizes are in rem; the head wraps; the label wraps rather than clips.
- **Targets:** the bar is not an action; the caller's action is an Eulen Button, whose hit area is 44 × 44 px at every size (`Button.md`).

## Copy keys

`progressBar.announce.failed` (`src/lib/i18n/messages.ts`, English and Arabic). Everything else is the caller's: the reader passes `reader.loading` ("Getting your file", "جارٍ جلب ملفك"); the reader's former `reader.loading.progress` ("Getting your file · {percent}") was removed, because the share now has its own slot.

## Tests

`src/components/progress-bar/ProgressBar.test.tsx` (13): the role, name and value in words; the floored share (99.6% reads 99%, all of it 100%); the true share floored, not a binary fraction's error (0.58 reads 58%, 29 of 100 reads 29%, the reported value as `aria-valuenow`); values held to the track; pending with no value spoken, the spinner and the shimmer; `valueText` shown and spoken; the detail as its description, and the action; Arabic-Indic digits; success said politely and heard once; failure held where it stopped, said at once and heard; no share claimed for a failure before anything was reported; `loading` heard and the label said when work starts again; silent and unsaid for a bar that arrives settled, and with `silent`. `e2e/progress-drop-popover.spec.ts` (Chromium, Firefox, WebKit): only what is known, the floored share, then the end; an upload from unknown to its share, announced only when it finished; a lost connection holding the ink, said at once, and Try again; Arabic digits and the ink filling from the right; a shimmering label's changed words painted (the MorphText fix below).

## Shared fix shipped with it

The text morph's changed words used to keep their finished animation (`animation-fill-mode: both`). A finished animation held that way keeps the word on a compositing layer of its own, and a shimmer, drawn through the label's clipped background (`background-clip: text`), cannot paint a word on another layer: the words that changed in a shimmering label stayed invisible. Found with this bar's pending label, whose words all change when the interface's language does. Inside a shimmer the morph could never be seen, only its result: missing words. `src/components/morph-text/morph-text.css` now plays a changed word `backwards` only, so nothing stays on it once it has resolved, and inside a `[data-shimmer]` label changed words appear at once instead of animating. This fixes invisible words; it takes away no motion anyone could see. `09-motion.md` §4.3 records the rule.

## Owner and version introduced

Introduced on 2026-12-13; owned by the frontend design system.
