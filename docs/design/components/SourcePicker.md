# Component spec: Sources

status: built 2026-12-14, in `src/components/source-picker/`, live in the design playground at `/preview#source-picker`; approved by the founders 2026-12-14 (D37). Used in the chat composer's bar (`src/features/chat/ComposerCapabilities.tsx`, fed by `ChatComposer.tsx`), after Skills.
inputs: `research/2026-12-14-sources-feedback-follow-ups-study.md` (TUFFUI's Context Picker); 20-chat.md §5.5, §18.1 (the founders' decision); `eulen-backend` `ScopeRequest`, `ScopeKind`, `MAX_SCOPE_IDS` (`eulen/knowledge/scope.py`); `components/Popover.md`, `Tabs.md`, `Checkbox.md`, `Input.md`, `ComposerControls.md`; 09-motion.md; 15-sound.md §4; CLAUDE.md §4.2, §5, §6
unknowns: none
grounding: WCAG 2.2 (1.3.1, 2.1.1, 2.4.3, 2.5.3, 3.3.1, 4.1.2, 4.1.3); WAI-ARIA tabs, checkbox group, non-modal dialog

## Purpose and admission

**Used for:** choosing what the next answer comes from: files in this chat, items in the Library, or what the student studies.
**Not for:**
- **attaching a file**: the composer's Attach;
- **a thread a question is about** (Council): since D40 Council is asked in the thread itself (`20-chat.md` §21);
- **anything the backend does not take as a scope**: its kinds are the component's kinds.

**Admission:** the founders' decision of 2026-12-14 (20-chat.md §18.1), extending the `@` narrowing that only reached one source.

## API

| Prop | Type | Default | Job |
|---|---|---|---|
| `value` | `SourceSelection \| null` | required | what the next message is narrowed to: `{ kind, items }`, items in the order chosen, none for `course_context`; `null` is automatic |
| `onValueChange` | `(next: SourceSelection \| null) => void` | required | a choice, applied at once |
| `files` | `readonly SourceOption[]` | required | the student's ready files in this conversation and the draft |
| `library` | `LibrarySearch` | required | the Library as the screen searches it: `query`, `onQueryChange`, `results`, `waiting` (files that would be listed are still being read), `pending`, `failed`, `onRetry` |
| `courses` | `CourseSearch \| null` | required | the catalogue as the screen searches it (`46-courses.md` §4.4): `query`, `onQueryChange`, `results` (the student's plan while nothing is typed, any course once something is), `pending`, `failed`, `onRetry`; null for someone Courses are not for (a researcher), which leaves the tab out |
| `course` | `string \| null` | required | what the profile declares the student studies ("Biology · King Saud University"), or `null`, which leaves the choice out |
| `max` | `number` | required | the most sources one message takes (the backend's `MAX_SCOPE_IDS`, 50) |
| `onOpenChange` | `(open: boolean) => void` | none | the Library is searched only while the panel is open |

`SourceOption` is `{ id, label, description? }`; the description names a Library item's kind (File, Passage, Reference).

## Anatomy and measurements

| Part | Element | Drawn as |
|---|---|---|
| Control | a ghost, sm `Button` with the Library icon, "Sources" and, once any are chosen, the count | the composer controls' size; the icon alone, with a tooltip, where the bar's words would wrap it and under 30 rem |
| Count | a pill after the words | caption, SemiBold, tabular digits, the inverse colors (the text color as fill), 1.25 rem tall |
| Panel | `PopoverContent`, titled "Answer only from", described | above the composer, 24 rem wide, on the menu surface |
| Kinds | segmented `Tabs`, sm: Chat files, Library, Writer, Courses, My studies | My studies only with a `course` |
| A replacing note | `output` | footnote, secondary: "Choosing here replaces what you chose in {kind}." |
| Files, Library items | a `CheckboxGroup`, sm, named by its kind | scrolls within `min(16rem, 40vh)`; chosen ones first |
| Library search | `Input` type search, sm, labeled | above its rows |
| Writer | a `CheckboxGroup`, sm, named Writer: the student's documents, most recently edited first, with "Show more" for the next page | no search: the `@` list finds one by name (added 2026-12-22, `32-writer.md` §4.7) |
| Courses | `Input` type search, sm, labeled "Search courses", above a `RadioGroup` named Courses: one course, each with its university where searched | the chosen course first, kept while the search no longer finds it (added 2026-12-21, `46-courses.md` §4.4) |
| My studies | one `Checkbox`: "Answer from what I study", described by the course | |
| Limit note | `output` | "You can choose up to {max} sources." |
| Actions | Clear (ghost, sm, only with a choice), Done (`PopoverClose`) | at the end |

## States

| State | Shown as |
|---|---|
| Nothing chosen | "Sources"; automatic |
| Some chosen | "Sources" and the count; the chips above the field |
| No files in this chat | the panel opens on the Library; Chat files says: "Files you add to this chat show up here once they’re ready." |
| Library empty / no match | "Your Library is empty. Save sources there to answer from them." / "Nothing in your Library matches that." |
| Library items still being read, none to list | "Files you saved are still being read. They show up here once they’re ready." (never "empty" while they are there) |
| Library searching | a spinner and "Searching your Library"; the last results stay |
| Library search failed | an alert, "Couldn’t search your Library.", with Try again |
| At the limit | in the chosen kind: the note, unchosen rows disabled, chosen ones still changeable; another kind's rows stay free, since choosing there starts anew |
| Another kind's tab | the replacing note before anything is chosen there |

## Behavior

- One kind per message, as the backend takes it: choosing in another kind starts a new choice, after the note has said so.
- Choices apply at once, as the Skills menu's do; there is no confirm step. Taking the last one away, or Clear, returns to automatic.
- A chosen Library item stays listed when a search no longer finds it.
- The panel opens on the tab of what is chosen, else on Chat files, else on the Library. A tab that goes away (the course cleared in Settings) falls back.
- **The screen** keeps the choice in the draft (`Draft.scope`, several sources, kept across a reload; a draft saved with one source reads as that one), sends it as `scope { kind, ids }`, and shows each source as a chip in the composer. Typing `@` adds to the same choice; removing an attached file takes it out of the choice.

## Words

| Key | English | Arabic |
|---|---|---|
| `sourcePicker.trigger` | Sources | المصادر |
| `sourcePicker.triggerChosen` | {count} sources chosen (plural) | all six Arabic forms: مصدران مختاران… |
| `composer.scope` (the panel's title) | Answer only from | الإجابة فقط من |
| `sourcePicker.description` | Choose what this answer comes from. With nothing chosen, Eulen decides. | اختر ما تُبنى عليه هذه الإجابة. إن لم تختر شيئًا، يختار Eulen. |
| `sourcePicker.files` / `.library` / `.course` | Chat files / Library / My studies | ملفات المحادثة / المكتبة / دراستي |
| `sourcePicker.courses` / `.courses.search` | Courses / Search courses | المقررات / ابحث في المقررات |
| `sourcePicker.courses.empty` / `.none` / `.failed` | Search for a course by its name or code. / No course matches that. / Couldn’t find courses. | ابحث عن مقرر باسمه أو رمزه. / لا يوجد مقرر يطابق ذلك. / تعذّر العثور على المقررات. |
| `sourcePicker.course.choice` | Answer from what I study | أجب مما أدرسه |
| `sourcePicker.course.both` | {major} · {university} | {major} · {university} |
| `sourcePicker.replaces` | Choosing here replaces what you chose in {kind}. | ما تختاره هنا يحلّ محلّ ما اخترته في {kind}. |
| `sourcePicker.full` | You can choose up to {max} sources. (plural) | all six Arabic forms |
| `sourcePicker.clear` / `.done` | Clear / Done | مسح / تم |

The rest (search, empty, failed, Try again) are in `src/lib/i18n/messages.ts` under `sourcePicker.*`. Nothing names how sources are used (CLAUDE.md §6.1).

## Motion

The Popover's own entrance and exit; the Tabs' sliding highlight; nothing else moves.

## Sound

| Moment | Cue |
|---|---|
| The panel opens / closes | `open` / `close`, subtle (the Popover's) |
| A tab chosen | `select`, with its direction (the Tabs') |
| A source chosen or taken away | `toggle`, subtle (the Checkbox's) |

## Accessibility contract

- The control is named by what it shows, "Sources 2" (WCAG 2.5.3), and described in words, "2 sources chosen"; icon-only, it is named "Sources" with a tooltip.
- The panel is a non-modal dialog with a title and description; focus returns to the control on Done or Escape.
- Tabs are a named tab list; each list of sources is a named checkbox group; the search has a label.
- Notes are `output`s, read politely; the search failure is an alert.

## RTL

The panel takes the interface's direction; the tabs run from the right in Arabic. Source names are isolated (`bdi`) and resolve their own direction.

## Forced colors

The count keeps its pill in `ButtonText` and `ButtonFace`; everything else is the Popover's, Tabs' and Checkbox's.

## Tests

- Unit: `SourcePicker.test.tsx` (tabs, choosing several, Clear, the replacing note, search, a chosen item kept, empty, loading and failed, Courses (one choice, search, the chosen course kept, empty, no match, failed), My studies, the limit, Done's focus, Arabic plurals); `store.test.ts` (several sources and the course across a reload; a one-source draft read); `Composer.test.tsx` (a chip per source).
- End to end, in Chromium, Firefox and WebKit: `e2e/answer-tools.spec.ts` (choosing, the name, the note, search, WCAG scans with the panel open, Arabic order).

## Open items

None.
