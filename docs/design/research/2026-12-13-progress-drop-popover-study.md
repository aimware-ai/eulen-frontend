# Study: TUFFUI's Progress Bar, Drop Zone and Popover Panel

status: complete 2026-12-13
inputs: TUFFUI (tuffui.com, "the UI layer for agent products", MIT per its pages, installed through the shadcn registry); its components index (`/components`) with the whole sidebar, and the pages of its Progress Bar (`/components/progress-bar`), Drop Zone (`/components/drop-zone`) and Popover Panel (`/components/popover-panel`), each read as text on 2026-12-13 (description, usage example, props table and the preview's visible words), with neighbouring Foundations pages read for context (Segmented Control, Loading Skeleton, Empty State); Eulen's component library (`src/components/`, `docs/design/components/`) and the places in the product that had built each of the three by hand
unknowns: **TUFFUI's source was not read, and nothing was installed.** Only what its pages state is known: its timings, measurements, keyboard behavior beyond the stated props, and how its rejection reasons are worded in Arabic were not observed. Everything in Eulen's three components is written anew on Base UI, Eulen's tokens, CSS and catalog; no code was copied

Evidence behind `components/ProgressBar.md`, `DropZone.md` and `Popover.md`. Nothing became a dependency. The pages' content was read as data.

## 1. The survey

TUFFUI lists 108 components in nine groups. Each was set against Eulen's library to find what Eulen does not yet have as a component of its own.

**Foundations (24): general-purpose controls and surfaces.** All but three already have an Eulen counterpart:

| TUFFUI | Eulen |
|---|---|
| Surface | the one background and its floating layer (06-color.md §4 rule 7); `Card.md` |
| Action Button | the button family (`Button.md`) |
| Choice Controls | `Checkbox.md`, `Radio.md`, `Switch.md` |
| Status Pill | `Badge.md`, `Chip.md` |
| Segmented Control | the Tabs' segmented variant (`Tabs.md`), the Dropdown's segmented row, the button group |
| **Progress Bar** | **none**: the reader drew a native `<progress>` with its own CSS |
| Rolling Number | `src/components/rolling-number/` (the Bar Chart, the Usage Meter, the Split Bar) |
| Text Field | `Input.md`, `Textarea.md` |
| Tooltip | `Tooltip.md` |
| Action Menu | `Dropdown.md` |
| **Popover Panel** | **none**: the Writer and the Composer's controls each built one by hand on Base UI |
| Modal Sheet | `Modal.md`, `Sheet.md` |
| Toast Stack | `Toast.md` |
| Select Field | `Select.md` |
| Tab Panels | `Tabs.md` |
| Disclosure | `Disclosure.md` |
| Agent Avatar | `Avatar.md` |
| Loading Skeleton | `Placeholder.md` |
| Range Slider | `Slider.md` |
| Key Hint | `Kbd.md` |
| Loader | the ring spinner (`src/components/spinner/`, 09-motion.md §4.5) |
| Empty State | `StateMessage.md` |
| Date Field | `DatePicker.md` |
| **Drop Zone** | **none**: the Composer and the Library each count drag depth for their own drop hint |

**The other groups.** Screens (7) and Landing Pages (2) are whole screens for other products; Eulen's screens are designed under their own briefs (`20-chat.md` and on). Conversation (16) is largely met by Eulen's chat components (`Composer.md`, `Message.md`, `MessageList.md`, `ThreadList.md`, `Attachment.md`, `Source.md`, `Answer.md`). Tools & Approvals (8), Planning & Execution (5) and Observability (10) are for people building and running agents (tool calls, terminals, traces, evaluations, deploys); a student is not shown how Eulen works (CLAUDE.md §6 item 1). Interactive Answers (29) are answer-shaped widgets; Eulen's answers carry charts and diagrams the server draws as pictures (D19), and its interface charts are the Bar Chart, the Usage Meter and the Split Bar (D30). Settings & Usage (7) is met by the Usage Meter, the usage hint, Plan and usage, and Settings' Memory (`23-settings-account.md`). None of these was taken in this round: none is a Foundation, and each would first need a product decision.

## 2. Why these three

- **All three are Foundations:** general parts the rest of the product is built from, with no product decision in them.
- **Each already existed in Eulen, built by hand:** the reader's native `<progress>` and its vendor pseudo-elements (`reader-frame.css`); two popovers on Base UI with their own CSS, in the Writer (`.eulen-writer-locked-pop*`) and the Composer's Deep research (`.eulen-composer-locked*`); and drag-depth counting in the Composer and the Library. A shared component replaces duplicates and gives every future use the same states, words, sounds and accessibility.
- **None needs a new backend contract:** the bar shows progress the client already reads (the reader's file and its `Content-Length`, `34-reader-architecture.md`); the zone hands files to the attachment flow that exists; the popover is presentation over entitlements the backend already reports.

## 3. What was observed

From each page's description, usage example, props table and preview:

- **Progress Bar:** "Progress and meter bars in five tones with optional stripes, plus a stacked SegmentedBar." `value` (required) and `max` (100); `tone` `brand`, `positive`, `negative`, `warning` or `neutral` (default `brand`), or `color` as any CSS color; `size` 6, 8 or 12 px; `striped`, diagonal stripes revealed with `clip-path`; `kind` `progress` (the `progressbar` role, work toward done) or `meter` (a level); `label` (required, the accessible name); `valueText`, spoken, defaulting to a percentage; `locale`, `en-US` by default; under `dir="rtl"` the bar fills from the right. `SegmentedBar` stacks segments, each with its own color. Its own example is a meter of requests left, switching to `warning` under 20%, striped.
- **Drop Zone:** "Drag-and-drop file target for a chat — accepts types and size limits, shows why a file was rejected." `onFiles` receives the files that passed the rules; `onReject` the ones turned away, each with a readable reason, which the zone also lists ("screen-recording.mov · Type not supported", "dataset.csv · Larger than 10.0 MB"); `accept`, `maxSize` in bytes, `multiple` (default true), `maxFiles`; `title` and `hint`, the hint defaulting to the rules ("PDF, images, CSV · up to 10.0 MB"); a "Browse files" button; `labels` for translation; an exported `checkFiles(files, rules)`. A second variant, `DropOverlay`, covers a whole chat while files are dragged in.
- **Popover Panel:** "A panel anchored to its trigger — grows from it, closes on outside click or Esc, keeps focus inside." `trigger`, a button-like element passed as a prop; `title`, which names the panel when it is a string; `showClose` (default false) adds a close button to the header; `side` and `align`, `bottom` and `center` by default, flipping when there is no room; `open` and `onOpenChange`; `labels` for the close button's name; right to left through Radix's direction provider. Its variants: a panel of details and a form ("Rename chat", Save inside `PopoverClose`).

## 4. Taken, and how Eulen writes it

| From TUFFUI | In Eulen |
|---|---|
| A determinate bar named by a required label, with its value spoken in words, a percentage by default | `label` required; `aria-valuetext` is the floored share in the interface's digits, or the caller's `valueText` ("3.1 of 7.4 MB") |
| Under right to left, the bar fills from the right | the ink slides on `translate`, mirrored under `:dir(rtl)` |
| A drop target with a title, a hint that says what may be added before anything is chosen, and a button to browse | the same parts; the button, "Choose files", is the way every input reaches the files, and the hint describes it |
| `accept`, `multiple` (default true), `onFiles` | the same props |
| A panel that grows from its trigger, flips when there is no room, and closes on Escape or a press outside | Base UI Popover on the menu surface, with the Dropdown's entrance from the trigger and faster exit |
| A title that names the panel; a close part that wraps a button; open state held by the page or the panel | `title`; `PopoverClose` wrapping an Eulen Button; `open`, `defaultOpen`, `onOpenChange` |
| Side `bottom` by default | the same |

## 5. Not taken, and why

**Progress Bar**

| TUFFUI | Eulen | Reason |
|---|---|---|
| Five tones, `brand` by default, or any CSS `color` | the ink (`color.text.primary`); success or failure only at the end, with a drawn check or cross and words | Royal Blue is Eulen itself, and Working is blue because it is Eulen's own work in progress (06-color.md §2, §4 rule 1; its "progress indicators" are that work's, D8); a file arriving or leaving is not Eulen's work, so the bar is ink, and a brand tone would be added only if the bar is ever used for Eulen's own long work; a state color is a state, never decoration; no raw colors (CLAUDE.md §4.1) |
| Diagonal stripes | none | stripes read as activity; a bar moves only when the work reports, never to look busy (CLAUDE.md §4.2, goal gradient) |
| `kind="meter"` for a level | the Usage Meter | a level against an allowance is the Usage Meter's job, with its pace and its limits in warning (`UsageMeter.md`) |
| `SegmentedBar` | the Split Bar | parts of a whole are the Split Bar's job (`SplitBar.md`) |
| Three sizes in px | one 0.25 rem track | one weight for one job; rem so it grows with the text |
| `value` required: always a number | `value` may be unknown: a still track, the ring spinner and the shimmering label | a bar must not invent a share it does not have, nor slide an indeterminate stripe that looks like progress |
| A percentage, rounding unstated | floored: 99.6% reads 99% | 100% only when everything is done |
| No end state | success and failure in place, a detail line, one action, an announcement for the outcome only, sounds for changes only | every state is designed (12-design-system.md L10); the end is the moment that matters (CLAUDE.md §4.2, peak and end) |
| `locale` `en-US` by default | the interface's locale, Arabic-Indic digits in Arabic | FRONTEND_TECH_STACK.md §5.4 |

**Drop Zone**

| TUFFUI | Eulen | Reason |
|---|---|---|
| Files checked in the client against `accept`, `maxSize` and `maxFiles`, rejected with reasons (`onReject`, `checkFiles`) | the zone checks nothing; the page applies the rules the backend reports (`GET /v1/capabilities/attachments`, `/library`), and a refused file becomes an attachment that says why | what may be added is the backend's rule, owned by its attachment registry and caps; the client never writes a second copy (CLAUDE.md §1.1) |
| A hint that defaults to the rules | the caller's hint, from the same capabilities | the words come from what the backend says, never from a client list |
| — (its colors were not observed) | the zone answers files in the ink; decided 2026-12-13: the Composer's drag edge moves to ink (06-color.md rule 1), in its own change after this one, so both drop targets look alike | Royal Blue is Eulen itself and its own work (06-color.md §4 rule 1); a student's files coming to a page are neither |
| `DropOverlay` over a whole chat | none | the Composer and the Library already show their own drop hints over their whole surface; this zone is a bounded place on a page |
| `labels` for translation | catalog keys in both languages, whole messages (`dropZone.*`) | CLAUDE.md §5 |
| — | Eulen adds: the edge in ink while files are anywhere over the window; a guard so a file let go beside the zone does not take the browser off the page; a drop of several refused in place where one is asked for, with a warning above the hint (which stays) and an announcement; a disabled state that drops its invitation to drag and keeps the words that say why; no invitation to drag on a touch screen; silent, since the attachments sound | the student's experience in every state, and dropping kept an accelerator (CLAUDE.md §4.3) |

**Popover Panel**

| TUFFUI | Eulen | Reason |
|---|---|---|
| `trigger` passed as a prop | a separate `PopoverTrigger` that renders an Eulen Button | Base UI's composition; the trigger stays the product's button, with its own name, tooltip and sounds |
| `showClose`: a close button in the header | none; Escape, a press outside, the trigger and a task's own Cancel close it | a fourth way to close competes with the one action (CLAUDE.md §4.2, choices) |
| `align="center"` by default | `start` | its words begin where the student's eye already is, at the trigger's start edge |
| Its own panel | the menu surface shared with the Dropdown and the Select | one floating layer, one motion, one forced-colors form (06-color.md §4 rule 7) |
| A title that names the panel only when it is a string | a name required by the type: `title` or `aria-label` | an unnamed dialog is not shippable (WCAG 4.1.2) |
| "Keeps focus inside" | non-modal: focus moves in and returns on close, but is not trapped | a light layer beside its control; trapping focus is the Modal's (08-interaction.md §4) |
| Radix | Base UI | one primitive layer (FRONTEND_TECH_STACK.md §2.1) |
| — | Eulen adds: `open` and `close`, subtle, and none when the page closes it or cancels the change; the interface's `lang` and `dir` set on the panel, which renders at the end of the page | the sound language (15-sound.md §4); direction where it renders |

## 6. Found on the way

**The text morph under the shimmer.** Found with the Progress Bar's pending label: when its words changed while it shimmered (switching the playground's language changes every one of them), the changed words were not painted. The text morph held its finished animation (`animation-fill-mode: both`), which keeps a word on its own compositing layer, and the shimmer's light, drawn through the label's clipped background (`background-clip: text`), cannot paint a word on another layer. `src/components/morph-text/morph-text.css` now plays a changed word `backwards` only, and inside a `[data-shimmer]` label changed words appear at once. Under a shimmer the morph had never been visible, only missing words, so this is a fix and takes away no motion anyone saw. It fixes every shimmering label: the chat's status line, a pending toast's title, an attachment's reading line (`09-motion.md` §4.3).

## 7. What Eulen adds

- **Components:** `src/components/progress-bar/`, `src/components/drop-zone/` and `src/components/popover/`, each with its unit tests (13, 9 and 6), and `e2e/progress-drop-popover.spec.ts` in Chromium, Firefox and WebKit.
- **Adopted:** the reader's file arriving (`ReaderFrame.tsx`, `Arriving`); the Writer's locked New spreadsheet and New slides (`WriterScreen.tsx`, `LockedNewButton`); the Composer's locked Deep research (`ComposerControls.tsx`, `DeepResearchControl`). Removed with them: the reader's `<progress>` CSS and its `reader.loading.progress` message, and the two hand-built popovers' CSS.
- **Playground:** `src/preview/PopoverSection.tsx` (explaining in place, one small task, the four sides), `ProgressBarSection.tsx` (an upload that finishes, one that loses its connection, and the four states), `DropZoneSection.tsx` (several files, one file, nothing more can be added).
- **Documents:** the three specs; 12-design-system.md §7 and §8; 06-color.md §4.1; 09-motion.md §4.3; 15-sound.md §4 and §9; 35-reader.md; `Message.md`; the index and the README.
- **No new token values:** every color, space, radius and duration is an existing token.
