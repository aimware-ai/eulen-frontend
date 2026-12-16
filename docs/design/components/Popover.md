# Component spec: Popover

status: built 2026-12-13, in `src/components/popover/`, on Base UI Popover and the shared menu surface, live in the design playground at `/preview#popover`; approved by the founders 2026-12-14 (D37). Used by the Writer's locked New spreadsheet and New slides buttons (`src/features/writer/WriterScreen.tsx`, `LockedNewButton`) and by the Composer's locked Deep research (`src/components/composer-controls/ComposerControls.tsx`, `DeepResearchControl`), replacing the two popovers each had built by hand on Base UI and their CSS (`.eulen-writer-locked-pop*`, `.eulen-composer-locked*`).
inputs: `research/2026-12-13-progress-drop-popover-study.md` (TUFFUI's Popover Panel); `components/Dropdown.md` (the menu surface, its motion, its forced-colors form), `Tooltip.md`, `Modal.md`, `DatePicker.md` (the other Base UI Popover), `ComposerControls.md`, `Button.md`; 20-chat.md C9 (locked capabilities explained in place); 32-writer.md §14.1 (the locked kinds); 08-interaction.md §4 (layers); 09-motion.md §4.1; 15-sound.md §4; FRONTEND_TECH_STACK.md §2.1; Base UI 1.9 Popover; CLAUDE.md §4.2, §4.3, §5
unknowns: none
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.11, 1.4.13, 2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.5.8, 4.1.2), WAI-ARIA 1.2 `dialog` (non-modal) with a named `aria-haspopup="dialog"` trigger

## Purpose and admission

**Used for:** a short explanation in place, or one small task, beside the control that opened it: why a control the plan does not include is locked, with the one way forward (C9); renaming one thing; a short note about what a control does where the student reached for it.
**Not for:**
- **an icon-only control's name or a cut title:** the Tooltip, which opens on a pointer's hover and holds nothing interactive (`Tooltip.md`);
- **a list of actions or choices:** the Dropdown, whose rows, keyboard model and sliding highlight are made for choosing (`Dropdown.md`);
- **a task that needs the student's whole attention, several fields, or a confirmation of something that cannot be undone:** the Modal (`Modal.md`);
- **help that patches a flawed design:** fix the design (CLAUDE.md §4.3, self-explanatory design vs help).

**Primitive:** Base UI Popover (FRONTEND_TECH_STACK.md §2.1). The `dialog` role, focus moving in and back to the trigger, Escape, a press outside and collision handling are the primitive's; Eulen adds the menu surface it shares with the Dropdown, its layout for words and one action, its required name, and its sounds.

## Members

| Component | Base UI part | Job |
|---|---|---|
| `Popover` | `Popover.Root` | owns the open state (`open`, `defaultOpen`, `onOpenChange` and the rest of Base UI's root props); non-modal by default |
| `PopoverTrigger` | `Popover.Trigger` | the control that opens it: an Eulen Button through `render`; it keeps its own name and is told it opens a dialog and whether it is open |
| `PopoverContent` | `Popover.Portal`, `Positioner`, `Popup`, `Title`, `Description` | the panel: `title` or `aria-label` (one of them, required), `description`, `children`, `side`, `align`, `width`, `className`, and Base UI's popup props (such as `initialFocus`) |
| `PopoverClose` | `Popover.Close` | an Eulen Button (`outline`, `sm` by default) that closes the panel and returns focus to its trigger: Cancel, Done |

**A dialog is named.** `PopoverContent` takes either `title`, a short heading that names it ("Not in your plan"), or, where a heading would only repeat the control that opened it, `aria-label` (that control's name: "Deep research, not in your plan"). The type allows exactly one of the two, so an unnamed popover does not compile. The type admits no empty title: `undefined`, `null` or `false` names nothing and does not compile.

## Anatomy and measurements

| Part | Values |
|---|---|
| Surface | the menu surface (`src/components/menu/menu.css`): the one background, a 1 px hairline, 0.875 rem corners (continuous), `elevation.float`; 18 rem wide by default (`width` takes a CSS length or px), never more than the viewport less 1.5 rem, and it scrolls inside the height the viewport leaves; 0.75 rem padding |
| Placement | below the trigger (`side`, default `bottom`), lined up with its start edge (`align`, default `start`), 8 px away, kept 12 px from the viewport's edges; it flips or shifts when there is no room. The inline sides follow the reading direction |
| Title | `callout`, SemiBold, primary |
| Description | `callout`, primary; 0.25 rem under the title (the words sit together), 0.25 rem more before what follows it |
| Content | a column 0.5 rem apart, aligned to the start: at most one primary action, or a small form with its own Cancel and Save |

## Color

The menu surface's: `color.text.primary` on `color.background`, the `color.border.hairline` edge and `elevation.float` (06-color.md §4 rule 7: one background). The panel adds no color of its own; its buttons and fields are their components'. Every pairing is the Dropdown's, which passes axe in all four appearances (`Dropdown.md` §Color).

**Forced colors:** the surface keeps a `CanvasText` edge; the words and controls take the system's colors.

## States

| State | Visual | Behavior |
|---|---|---|
| Closed | the trigger at rest | `aria-expanded="false"` |
| Open | the panel beside the trigger | `aria-expanded="true"`; focus inside the panel |
| A task refused | the field's own error under it, the panel open | nothing typed is lost (08-interaction.md §5); the page decides when to close |
| Disabled trigger | the button's disabled colors | does not open |

## Behavior

- **Opening:** a press, Enter or Space on the trigger. It never opens on hover or on its own.
- **Focus:** moves into the panel when it opens (to the first field of a small form); it returns to the trigger when the panel closes by Escape, a `PopoverClose` or the trigger.
- **Closing:** Escape, a press outside, the trigger again, a `PopoverClose`, or the page setting `open` to false once its task is done (the playground's Rename closes on Save).
- **Non-modal:** the page keeps scrolling and stays usable; focus is not trapped, and a press outside closes the panel rather than being blocked (`modal` changes this, which Eulen's uses do not).
- **No close button in the corner:** Escape, a press outside and the trigger close it, and a task carries its own Cancel (`PopoverClose`); a corner ✕ would be a fourth way and a second control competing with the one action (CLAUDE.md §4.2, choices).
- **Start alignment:** the panel lines up with the trigger's start edge, so its words begin where the student's eye already is; the Dropdown lines up with the trigger's end, as the split button's menu does, because its rows are read from a button's end.

## Motion

The menu surface's (`Dropdown.md` §Motion, 09-motion.md §4.1):

| Moment | Values | Reduced form |
|---|---|---|
| Panel in | from 95% scale, 2 px blur and transparent, over 150 ms (`--motion-menu-in`, `--ease-standard`: `cubic-bezier(0.2, 0, 0, 1)`), growing from the trigger (`--transform-origin`) | the surface fades in on opacity alone (`motion.reduced-fade`, 150 ms, 09-motion.md §5); nothing travels, scales or blurs; an open or close Base UI marks instant (`data-instant`: from the keyboard, or dismissed) stays instant |
| Panel out, faster | down 0.25 rem with a 1 px blur, fading, over 100 ms (`--motion-menu-out`) | the surface fades out on opacity alone (`motion.reduced-fade`, 150 ms); nothing travels, scales or blurs |

## Sound

`open`, subtle, when it opens and `close`, subtle, when it closes (15-sound.md §4: a popover is a surface opening and closing, quietly), played from `onOpenChange` whatever closed it (Escape, a press outside, the trigger, a `PopoverClose`). Nothing plays when the page's own handler cancels the change, and nothing when the page closes it by setting `open` (the page's action already sounded, as a dialog the app closes is silent). The trigger's own `tap` is outranked by `open` (15-sound.md §5).

## Accessibility contract

- **Roles and names:** the trigger is a `button` with `aria-haspopup="dialog"` and `aria-expanded`, and keeps its own name. The panel is a non-modal `dialog` named by its title or its `aria-label`, and described by its description (`aria-describedby`), so "Not in your plan. Spreadsheets and slides aren’t part of your plan. …" is heard on arrival.
- **Keys:** Tab and Shift+Tab move through its controls; Escape closes it and returns focus to the trigger (WCAG 2.1.2: nothing traps the keyboard).
- **Focus:** always visible on the control that holds it (each control's own ring).
- **Language and direction:** it renders at the end of the page, so it sets the interface's `lang` and `dir` itself; the title and description also resolve their own direction (`dir="auto"`). In Arabic `align="start"` lines it up with the trigger's right edge, and `inline-start` and `inline-end` sides swap.
- **Large text:** sizes are in rem; the words wrap within the panel's width, and the panel scrolls inside the height the viewport leaves.
- **Targets:** its buttons are Eulen Buttons with 44 × 44 px hit areas.

## Copy

None of its own: the title, the description and the actions are the caller's, whole catalog messages in both languages. A title names the situation ("Not in your plan"); the description says why and what can be done ("Spreadsheets and slides aren’t part of your plan. You can write documents on any plan."); the one action is a verb ("See plans").

## Tests

`src/components/popover/Popover.test.tsx` (6): a dialog named by its title and described by its words, the trigger's `aria-expanded`, `open`; Escape closing it, focus back on the trigger, `close`; named by `aria-label`; focus into a small form and `PopoverClose` closing it with focus back; the interface's language and direction where it renders. `e2e/progress-drop-popover.spec.ts` (Chromium, Firefox, WebKit): explaining in place, named and described, focus in, Escape back to the control; one small task with an empty name refused under the field and a new one kept; Arabic with its start side on the right; axe (WCAG 2.2 AA) while open. `e2e/workspace.spec.ts` finds the Composer's locked Deep research explanation by its dialog's name.

## Owner and version introduced

Introduced on 2026-12-13; owned by the frontend design system.
