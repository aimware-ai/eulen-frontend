# Interaction: states and patterns

- **Status:** written 2026-12-04 at the founders' instruction to complete the design foundations. It gathers into one standard the interaction rules the components and the application spine already follow, so a new surface starts from them rather than from a neighbouring component. It changes no behavior. Where a component spec says more, the spec governs that component; where this document and a spec disagree, that is a defect to fix in the same change.
- **Sources:** `CLAUDE.md` §4.2–§4.4, `12-design-system.md` §1–§5 and §7 (the state model, feedback ladder, channels and conventions), `09-motion.md`, `15-sound.md`, `03-ia-map.md`, and the component specs in `components/`.

## 1. Principles

1. **Every action answers.** Within about 100 ms something visible changes where the student acted; past about 1 s the control shows it is working, in place; past about 10 s the work shows real progress, lets the student carry on and can be cancelled (`12-design-system.md` §3).
2. **Change in place.** A control becomes its own outcome: a button shows its spinner and then its result; a field shows its error beneath it. Nothing is replaced by a new element somewhere else (L2).
3. **Three channels.** A state change is seen, announced in text and heard (L4, `15-sound.md`). Turning sound off, or motion down, loses no information.
4. **Forgive before interrupting.** Prefer an action that can be undone; confirm only what cannot be (`CLAUDE.md` §4.3).
5. **Every input works.** Pointer, touch, keyboard and voice reach every action; hover and gestures only ever add a shortcut.
6. **Like looks, like works.** Two controls that look alike behave alike, everywhere (`CLAUDE.md` §4.2, grouping).

## 2. Control states

Every interactive control draws these states, with the meaning below. Its spec gives the values.

| State | When | Drawn | Assistive technology |
|---|---|---|---|
| Rest | — | the control's own fill or edge | its role and name |
| Hover | a fine pointer over it, under `(hover: hover) and (pointer: fine)` only | color only, on `motion.feedback`; never reveals anything that is not otherwise there | — |
| Focus | reached by the keyboard (`:focus-visible`) | a control with no caret (a button, a link, a row, a choice): a 2 px ring in `color.focus` with an offset (0.1875 rem on buttons), for as long as it has focus. A field typed into (the Composer, the Input, the Textarea, the Number field): the focus trace, below. Never removed without a replacement | the platform's focus |
| Pressed | while held | press to 97% (controls) or 90% (choices) over 150 ms, keeping the whole 44 px target for the press (`09-motion.md` §4.8) | — |
| Selected or checked | a choice made | the fill and mark of its spec (the Checkbox draws, the Radio lands, the Switch travels) | `aria-checked`, `aria-selected` or `aria-pressed` |
| Loading | its own work is under way, over about 1 s | a spinner in place of its leading icon and its label in the progressive form ("Saving…") | `aria-busy`; its name becomes the loading label; focus stays; further presses are ignored |
| Invalid | the value was checked and refused | the failure color on its edge and ring, with the message beneath it | `aria-invalid`, the message as its description |
| Disabled | cannot be used now | the disabled colors and a `not-allowed` cursor | native `disabled`; where the reason must stay reachable, it stays focusable with `aria-disabled` (Base UI `focusableWhenDisabled`) and its description says why |
| Read only | shown, not changeable | a dashed edge; silent | kept as a focus stop, announced read only (`12-design-system.md` §7 item 8) |

A control is never disabled to say that a form is not yet valid: the student can always try, and is then told what to fix (§5).

### 2.1 The focus trace

Where the student types, taking focus is shown by a soft line, not a ring (`src/styles/focus-trace.css`, `09-motion.md` §4.11):

- **The field's edge turns to `color.focus` at once, 2 px, and stays so for as long as it has focus.** That edge, with the caret, is what says where the keyboard is (WCAG 2.4.7). An invalid field's edge and line are in the failure color.
- **The line only draws the eye there.** Just outside the edge, a soft line starts at the middle of the top, travels once around the whole field in the reading direction (clockwise in English, counter-clockwise in Arabic) and thins away as it goes: it is never cut off, and never repeats, flashes or loops. Typing does not start it again; moving between the controls inside the Composer does not either.
- **It belongs to fields typed into**: the Composer and the text field's shell (Input, Textarea, Number field). A control with no caret keeps the ring: once a line had passed, nothing else would say where the keyboard is. Editors with their own cursor (a spreadsheet's cell, a slide's fields, the reader's page number) keep their own.
- **Reduced motion:** no line; the ink edge alone. **Forced colors:** the system's own outline, in `Highlight`.

## 3. Moving through a set

- **The sliding highlight (D31, mandatory).** Wherever a highlight or the keyboard's focus moves among sibling options (menus, list boxes, calendars, lists of choices), one surface slides beneath them (`09-motion.md` §4.10, `src/components/highlight/`). The options themselves paint no hover or focus fill. `12-design-system.md` §7 item 9 lists where it applies and why it does not elsewhere.
- **Keys follow the platform's patterns.** Tab moves between controls; the arrow keys move within a composite (menu, list box, tabs, radio group, calendar, chart bars); Home and End go to the ends; Enter and Space act; Escape closes the innermost layer and returns focus to what opened it. In Arabic, the inline arrow keys follow the reading direction.
- **Typeahead** in menus and list boxes moves to the first matching option.

## 4. Layers: menus, popovers, dialogs, toasts

| Layer | Opens on | Focus | Closes on |
|---|---|---|---|
| Menu, list box, date picker | a press, Enter or Space on its trigger (a menu also on the arrow keys) | moves into it; the highlight starts on the current choice, or on the first option | Escape, a choice or a press outside; focus returns to the trigger |
| Dialog (`components/Modal.md`) | an explicit action | moves in (the first control, or a form's first field), stays inside, returns on close | Escape, its close button, Cancel, the backdrop |
| Destructive confirmation | an action that cannot be undone | starts on Cancel | Cancel or Escape only; a press outside does not close it |
| Toast (`components/Toast.md`) | the app, never the student's focus | never taken; F6 reaches the stack | its timer, paused while hovered or focused; a failure stays until dismissed or resolved (D9) |

A layer never opens another of the same kind on top of itself. Nothing opens on its own at page load except a toast or an announcement the backend reports.

## 5. Forms

- **Check on submit.** No field is marked invalid while it is being filled in. On submit, every missing or refused field shows its message beneath it, focus moves to the first one, and the next submit checks them again (`src/features/auth/SignInForm.tsx`, `fields.ts`). The client checks only that required fields are filled; what makes a value acceptable is the server's rule, shown as it gives it (`CLAUDE.md` §1.1).
- **Keep what was typed.** A refusal, a lost connection or a server error never clears the form.
- **Say how to fix it,** in the field's own words, from the backend's message where it has one (`FRONTEND_TECH_STACK.md` §4.3). A refusal that belongs to the whole form (a wrong password, too many attempts) sits above its primary button, with the next step ("Send a new link").
- **Accept varied input, show what was understood.** Numbers in either digit system are accepted and shown in the interface's digits (`components/NumberField.md`); email addresses are trimmed. Consequential input is never guessed.
- **One primary action per form,** the last in reading order. Submitting with Enter works from any single-line field.
- **A field the student writes to Eulen in has a 2 px edge.** The Composer, and any field that takes a request for Eulen in the student's own words (what should change in a document, what a task should do), are drawn with a 2 px edge in `color.border.control`; every other field keeps 1 px. The second pixel is taken from the field's inside, so its size is its spec's. A new field of that kind takes the same edge (`Textarea prompt`), and one that is not does not.
- **Native semantics first:** a real `<form>` with `noValidate` (the app writes the messages, in both languages), labels tied to their fields, `autocomplete` on every field the browser can help with.

## 6. Waiting, failing, recovering

- **Pending** appears only after a short wait, and once shown stays long enough not to flicker (`FRONTEND_TECH_STACK.md` §7.2). Streamed answers render as they arrive and are never hidden behind a skeleton.
- **Working** (long jobs) shows only the progress the backend reports, never invented (`CLAUDE.md` §4.2, goal gradient), and offers cancel.
- **Failure** says what happened in plain words, with a next step, and the reference ID in a secondary position. Failure toasts stay until dismissed or resolved, and a repeat updates the existing toast (D9).
- **Offline:** each action says it cannot connect, in place, and keeps the student's work; background writes retry when the connection returns (`03-ia-map.md` §4).
- **A background write that fails** (a preference saved optimistically) returns the control to the saved value and says why in a toast with "Try again" (`src/features/preferences/`).

## 7. Undo and confirmation

| The action | Pattern |
|---|---|
| Reversible (a setting, a toggle, a filter, closing a notice) | act at once; it is reversed by acting again; no confirmation |
| Removes something, but can be restored | act at once, then a toast with the one action "Undo" (`Toast.md`: one action per toast), reachable by keyboard and announced; the removal is final only when the toast closes. No built surface removes anything yet; the first one follows this |
| Cannot be undone (deleting an account, discarding unsaved work) | the destructive confirmation (§4): it names the object and the consequence; its confirm button is the destructive variant and says the action ("Delete set"), never "OK"; pending while the work runs |

A destructive action looks and reads differently from the default action next to it, and is never the default.

## 8. Input modalities

- **Pointer:** hover refinements only under `(hover: hover) and (pointer: fine)`; nothing is hover-only.
- **Touch:** every target is at least 44 × 44 px (`05-layout.md` §7); a press that slides off the control cancels; drag and swipe are shortcuts with a visible control beside them (WCAG 2.5.1, 2.5.7).
- **Keyboard:** every action is reachable, in reading order; "Skip to content" starts every frame; accelerators are additive and discoverable, never required (`CLAUDE.md` §4.3).
- **Voice and switch access:** every control has a visible label that is also its accessible name, or begins it (WCAG 2.5.3).
- **Sound** follows the input: a cue carries how the press was made, so touch sounds softer and the keyboard shorter (`15-sound.md`).

## 9. Asking the student for something

- Data and permissions are asked for at the moment they are needed, with the reason first, never at launch (`CLAUDE.md` §4.2, narrative surfaces).
- Only what the feature needs. The security check at sign-in appears only when the sign-in server asks for it, and says so when it cannot load (`03-ia-map.md` §4).

## 10. Checking it

- Unit and component tests hold each component's states, keys, names and announcements (`src/components/**/*.test.tsx`).
- End-to-end tests run every component and screen by keyboard and by pointer, in both languages, with axe (`e2e/`, `e2e/app/`).
- A surface is not finished until a keyboard-only run and a touch-only run both complete its primary task (`visual-qa`).
