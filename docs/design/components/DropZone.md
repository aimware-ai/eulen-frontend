# Component spec: Drop Zone

status: built 2026-12-13, in `src/components/drop-zone/`, live in the design playground at `/preview#drop-zone`; approved by the founders 2026-12-14 (D37). No product screen uses it yet: the Composer and the Library keep their own whole-surface drop handling (below).
inputs: `research/2026-12-13-progress-drop-popover-study.md` (TUFFUI's Drop Zone); `components/Composer.md` (attach by picker or drop, dropping an accelerator), `Attachment.md` (the chip that says why a file was refused), `Button.md`; 26-library.md §4.4 (the EndNote import) and §5 (adding files); 06-color.md §1, §4 rules 1, 3 and 9; 09-motion.md §4.3 and §5; 15-sound.md §4; 08-interaction.md §3; CLAUDE.md §1.1, §4.2 (targets, input tolerance), §4.3 (accelerators), §5
unknowns: the first screen to place one, and so its words and rules, are that screen's
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.5.7, 2.5.8, 4.1.2, 4.1.3); the HTML drag-and-drop model (`dragenter`, `dragover`, `dragleave`, `drop`, `dropEffect`)

## Purpose and admission

**Used for:** a place on a page to add files: drag them onto it, or choose them with its button. It says what may be added before anything is chosen, and hands the files to its page, which turns them into attachments.
**Not for:** the Composer, whose whole frame takes files and shows its own drop hint (`Composer.md`); a page whose whole surface takes files, as the Library's list does (26-library.md §5); a single field in a form that already has a "Choose a file" button and needs no target to drag to.
**Primitive:** a plain element with the drag events, a hidden native `input type="file"`, and Eulen's `Button`. Dragging is an accelerator (CLAUDE.md §4.3); the button is the way the keyboard, touch, switch control, voice and every other input reach the same picker (WCAG 2.5.7: no task depends on dragging).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `onFiles` | `(files: File[]) => void` | required | the files dropped or chosen, as the browser gives them |
| `accept` | `string` | — | the picker's `accept`: the types and extensions the backend reads |
| `multiple` | `boolean` | `true` | several files at once; with `false`, a drop of several is refused in place |
| `hint` | `string` | — | what may be added, shown before anything is chosen ("PDF, Word or pictures, up to 25 MB each"); it describes the button |
| `disabled` | `boolean` | `false` | nothing can be added now: the button is disabled and drops are not taken; say why in `hint` |

**The zone screens nothing.** What may be added is the backend's rule, and the page applies it (CLAUDE.md §1.1): the accepted types and the caps come from the backend's capabilities (`GET /v1/capabilities/attachments`, `GET /v1/capabilities/library`), and a file over its cap, of a type not read, or empty becomes an attachment that says why (`Attachment.md`, `src/features/attachments/failures.ts`), as the backend's own refusals do. The `accept` and the `hint` come from the same capabilities, never from a list written in the client, so the zone cannot promise what the backend refuses. The playground's hints quote the backend's limits of the day (documents up to 25 MB each; one EndNote export, `.ris`, `.bib` or `.xml`, up to 20 MB; 10 files to a message); a screen reads them, it does not copy them.

## Behavior

**Reach: where the files are.**
- **Idle:** no files are being dragged.
- **Near:** files are held anywhere over the window. The zone's dashed edge turns to ink, so it shows it is the place for them before the pointer arrives. Only drags that carry files count; a dragged link or text does nothing.
- **Over:** files are held over the zone. The edge becomes solid and doubled in ink, the ground takes the fill, the mark inverts, and the title changes in place: "Drag files here" becomes "Drop to add them" ("Drag a file here" and "Drop to add it" with `multiple={false}`). Entering and leaving the zone's own children is counted, so the zone does not flicker as the pointer crosses its words.
- **Dropped:** the files go to `onFiles` and the zone returns to idle.

**The window guard.** While a zone is on the page, files let go anywhere else on it are refused (the pointer shows it cannot drop there), rather than the browser leaving the page to open the file and losing the student's place. A drop that another target on the page takes for itself (it marks the event handled) is left to it.

**One file at a time.** With `multiple={false}`, the picker allows one file, and a drop of several is refused in place: nothing is handed on; "Add one file at a time." appears in warning (a limit, not a failure: 06-color.md §4 rule 4) above the hint, which stays, since what may be added is what the student needs next; the same words are announced; and the button is described by both, the refusal first. The next file taken removes the refusal.

**Disabled.** The button is disabled and drops are not taken (the pointer shows it cannot drop). The title is not drawn: the zone does not invite a drag it would not take. The edge recedes to a hairline and the mark to half strength; the hint keeps its full contrast, because it says why nothing can be added ("You’ve attached 10 files, the most for one message.").

**Touch.** Where nothing can be dragged (`(hover: none) and (pointer: coarse)`, a touch screen without a pointer) the title, an invitation to drag, is left out; the mark, what may be added and the button remain.

**Choosing.** The button opens the browser's own file dialog with the zone's `accept` and `multiple`; the dialog is cleared after each choice, so choosing the same file again is taken again.

## States

| State | What shows |
|---|---|
| Idle | a dashed `color.border.control` edge on the background; the mark on a fill; "Drag files here"; the hint; Choose files |
| Near | the dashed edge in ink |
| Over | a solid 2 px ink edge; the fill as ground; the mark in background on ink; "Drop to add them" |
| Refused (`multiple={false}`) | "Add one file at a time." in warning, above the hint, which stays; announced; the button described by the refusal, then the hint |
| Disabled | no title; a hairline edge; the mark at half strength; the hint (the reason) at full contrast; the button disabled; drops refused |
| Touch, no pointer | no title; the mark, the hint and the button |

## Anatomy and measurements

| Part | Measure |
|---|---|
| Zone | a centered column, 0.5 rem apart, padding 1.5 × 1 rem, 0.875 rem corners (`--radius-card`, continuous), 1 px dashed edge |
| Mark | 2.5 rem round on `color.fill`, `file-up` 1.25 rem in `color.text.secondary`, 0.25 rem more below it |
| Title | `headline`, SemiBold, `color.text.primary`; not drawn while disabled, or on a touch screen without a pointer |
| Refusal | the hint's measure, in `color.status.warning`, directly above the hint |
| Hint | `subhead`, `color.text.secondary`, at most 32 rem wide, wrapping |
| Button | an outline `sm` Eulen Button, 0.5 rem more above it, 44 × 44 px hit area |

## Color

| Draws | Token |
|---|---|
| Edge, idle | `color.border.control`, dashed |
| Edge, near / over | `color.text.primary`; over, solid, doubled by a 1 px inset ring |
| Ground, over | `color.fill` |
| Mark | `color.text.secondary` on `color.fill`; over, `color.background` on `color.text.primary` |
| Refusal | `color.status.warning` |
| Edge, disabled | `color.border.hairline` |

Measured from the token values (06-color.md tables): the control edge on the background 3.75, 4.22, 7.41 and 9.28:1 in the four appearances (WCAG 1.4.11); the hint, secondary on the background, 6.52, 9.05, 9.95 and 14.26:1; the refusal, warning on the background, 5.82, 10.64, 8.24 and 13.80:1; the title on the fill while over, 14.16, 14.94, 15.63 and 16.84:1. The disabled edge is an inactive control's and needs no contrast; its words keep theirs. Every state carries words as well as an edge (WCAG 1.4.1).

**Ink, not Royal Blue.** Files held over the zone are the student's own files coming to a place on the page; nothing about that is Eulen's evidence, its mascot or its work, so the brand stays where 06-color.md §4 rule 1 puts it, and the zone answers in the neutral ink, as the primary button and the focus ring do. The Composer's frame still takes `color.brand` while files are held over it (`Composer.md`, `composer.css`). Decided 2026-12-13: the Composer's drag edge moves to ink (06-color.md rule 1), in its own change after this one, so both drop targets look alike.

**Forced colors:** the edge is `CanvasText` (idle and near), `Highlight` doubled while over; the mark has a `CanvasText` ring, and over it is `HighlightText` on `Highlight`; the refusal is `CanvasText`, its words carrying it.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Near, over, back | the edge, ground and ring color on `motion.feedback` (120 ms); nothing travels | at once |
| The mark inverts | its color and ground on `motion.feedback` | at once |
| The title changes | the text morph, only the changed words (`motion.text`, 09-motion.md §4.3) | at once |

## Sound

Silent by design. The zone is a place, not an action: the button's own press is heard (`tap`, subtle, an outline Button), and the attachments the files become sound for themselves (`loading` when their upload starts, `success` or `error` when it ends, `Attachment.md`). A cue for the drop as well would be two sounds for one moment (15-sound.md §5). The refusal of several files is said and shown, not heard.

## Accessibility contract

- **Roles:** the zone is a plain region with no role and no tab stop: it is a target for the pointer only, and the button is the control every input reaches (its drag handlers are an accelerator; the lint's static-element rule is waived on that line with that reason). The button's name is its words ("Choose files", "Choose a file"); the refusal, when there is one, and the hint describe it, in that order, so why a drop was refused and what may be added are heard where they are needed. The hidden file input is out of the tab order.
- **Live:** one visually hidden `output`, mounted from the first render, which says "Add one file at a time." when a drop of several is refused and is emptied by the next file taken. A second refusal in a row empties it and says it again on the next frame, so each refusal is heard, not only the first. Nothing else is announced: the attachments that follow announce themselves.
- **Hidden:** the mark; the title's animated words (its plain copy is read).
- **Direction:** the column is centered, so nothing mirrors; the hint resolves its own direction (`dir="auto"`). The title and the button speak the interface's language from the catalog.
- **Large text:** sizes are in rem; the hint wraps at 32 rem; the zone shrinks to its column.
- **Targets:** the button answers to 44 × 44 px; the zone itself, a drop target, is as large as its column.

## Copy keys

`dropZone.title.many`, `dropZone.title.one`, `dropZone.over.many`, `dropZone.over.one`, `dropZone.choose.many`, `dropZone.choose.one`, `dropZone.oneAtATime` (`src/lib/i18n/messages.ts`, English and Arabic: "Drag files here" / "اسحب الملفات إلى هنا", "Drop to add them" / "أفلِتها لإضافتها", "Choose files" / "اختر ملفات", "Add one file at a time." / "أضِف ملفًا واحدًا في كل مرة."). The hint is the caller's, from the backend's capabilities.

## Tests

`src/components/drop-zone/DropZone.test.tsx` (9): the button reached by every input, described by the hint; the picker's files handed on, with its `accept` and `multiple`; near, over with the changed words, and a drop handed on; the edge let go when the files leave; a drag without files ignored; several refused where one is asked for, said and describing the button, then one taken; nothing taken while disabled; the window guard refusing a drop beside the zone; Arabic. `e2e/progress-drop-popover.spec.ts` (Chromium, Firefox, WebKit): Choose files as the way every input reaches the picker; the edge near, the words over, the files added; several refused in place and said, one taken; a disabled zone that takes nothing and keeps saying why; files let go beside the zone not opened by the browser; axe (WCAG 2.2 AA) with the zone held over and with the refusal.

## Decided and open

- **The Composer's drag edge:** decided 2026-12-13: the Composer's drag edge moves to ink (06-color.md rule 1), in its own change after this one, so both drop targets look alike.
- **Adoption:** the Composer and the Library count drag depth for their own whole-surface drop targets (`Composer.tsx`, `LibraryScreen.tsx`); they keep it, since an overlay over a field or a list is a different shape from a place on the page. A screen that needs a bounded place for files (an import, a picture) uses this zone.

## Owner and version introduced

Introduced on 2026-12-13; owned by the frontend design system.
