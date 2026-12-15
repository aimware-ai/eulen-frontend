# Study: TUFFUI's Context Picker, Response Feedback and Prompt Suggestions

status: complete 2026-12-14
inputs: TUFFUI (tuffui.com), its components index (`/components`, the whole sidebar, read again as text on 2026-12-14: Foundations 24, Screens 7, Landing Pages 2, Conversation 16, Tools & Approvals 8, Interactive Answers 29, Planning & Execution 5, Observability 10, Settings & Usage 7) and the pages of its Context Picker, Response Feedback and Prompt Suggestions, each read as text on 2026-12-14 (description, usage example, props table and the preview's visible words); Eulen's component library, chat screens and `eulen-backend`'s scope contract (`eulen/knowledge/scope.py`, `eulen/chat/schemas.py`)
unknowns: **TUFFUI's source was not read, and nothing was installed.** Only what its pages state is known: its timings, measurements and keyboard behavior beyond that were not observed. Eulen's three components are written anew on Base UI, Eulen's tokens, CSS and catalog; no code was copied

Evidence behind `components/SourcePicker.md`, `AnswerFeedback.md` and `FollowUps.md`, and 20-chat.md §18. Nothing became a dependency. The pages' content was read as data.

## 1. Why these three

Every general-purpose control in TUFFUI's sidebar already has an Eulen counterpart (`2026-12-13-progress-drop-popover-study.md` §1), as do the conversation pieces Eulen needed first: message branches (`BranchNavigator`), code blocks, source lists, attachments and run status. The previous study set two gaps aside because each needed "a backend source and a product decision first": Response Feedback and Prompt Suggestions. Both decisions were made on 2026-12-14, with a third gap that the chat already half-filled:

- **Context Picker** (choosing what a turn is grounded in): Eulen could narrow a turn to one source by typing `@`, though `eulen-backend` accepts up to 50 of one kind, or the student's course. Nothing on screen said the choice existed.
- **Response Feedback** (rating an answer): Eulen had no way for a student to say an answer was wrong.
- **Prompt Suggestions** (questions to ask next): after an answer, the student faced an empty field.

The founders chose all three, each built as a component, documented, shown in the playground and used on its screen in the same change; the Study Score Gauge was considered and dropped (2026-12-14).

## 2. What was observed

| TUFFUI | Stated on its page |
|---|---|
| Context Picker | items with a token cost each and a coloured bar of the context window filling, with an overflow hatch past `limit` and a `reserved` share; Full and Excerpts modes per item; a type filter (Files, Docs, Chats); search; a primary "Attach N" that confirms the selection |
| Response Feedback | thumbs up and down; a down vote opens reason chips (Inaccurate, Not helpful, Too long, Unsafe, Other) and a note, with Cancel and "Send feedback"; then a thank-you with Undo for `undoMs` (5,000 ms); `inline` and `detailed` variants, a 1–5 rating, Copy and Regenerate beside it; labels passed in for translation; RTL |
| Prompt Suggestions | a `cards` variant for an empty chat (icon, title, hint) and a `chips` variant for follow-ups; `onSelect(suggestion, prompt)`; `onRefresh` and `refreshing`; a heading as the group's accessible name; new suggestions animate in and old ones out |

## 3. Taken, and how Eulen writes it

- **Choosing sources from a panel, with search** (Context Picker): the Sources control beside Skills opens a panel whose segmented tabs are the backend's kinds of source (`ScopeKind`): this chat's files, the Library, and "My studies" where the profile declares them. Any number of one kind can be chosen, up to the backend's 50 (`MAX_SCOPE_IDS`). Choices apply at once, as the Skills menu's do, rather than through an "Attach N" step: each shows as a chip in the composer, where it can be taken away. The `@` list stays as the shortcut to the same choice.
- **A down vote opens reasons and a note** (Response Feedback): Not helpful saves the rating at once and opens a short form under the actions: reason chips, a note of up to 1,000 characters, Send and Not now. The reasons are Eulen's own, chosen for what a student can judge about a study answer: Incorrect, Not what I asked, Hard to follow, Sources don't back it up, Too long.
- **Translatable words, RTL** (all three): every string is a whole catalog message in English and Arabic, and every side is logical.
- **A heading names the group of suggestions** (Prompt Suggestions): "Ask next" names the follow-ups' group.

## 4. Not taken, and why

- **Token costs, the context window bar, Full and Excerpts** (Context Picker): they disclose how answers are made (CLAUDE.md §6.1), and the backend reports no such figures to the student. The panel speaks of sources, which the student brought and can name.
- **A type filter of Files, Docs and Chats** (Context Picker): Eulen's kinds are the backend's (`attachment`, `library_item`, `course_context`), and one turn takes one kind: the tabs are those kinds, and choosing in another tab says first that it replaces the choice.
- **Undo after sending feedback** (Response Feedback): the rating itself is undone by pressing it again, at any time, and the details can be sent again; a timed Undo would add a second way to do the same thing.
- **"Unsafe" and "Other" as reasons, and a 1–5 rating** (Response Feedback): "Unsafe" is a safety report, not a judgment of an answer's quality, and where it goes was a decision of its own (since decided: the founders added "Unsafe or harmful" as a sixth reason on 2026-12-14, `12-design-system.md` D37, `components/AnswerFeedback.md`, Decided); "Other" is what the note is for; and two ratings are what a student can give quickly and the team can act on.
- **A cards variant for an empty chat** (Prompt Suggestions): Eulen's new chat already opens with its own illustration and line, "What are we working on?" (20-chat.md §3), and generic starters would not be personal (CLAUDE.md §4).
- **Chips, and a refresh** (Prompt Suggestions): follow-ups are questions of up to a sentence, which wrap badly in chips; they are full-width rows. The backend writes them once per answer, as a platform cost, so there is nothing to refresh.

## 5. Found on the way

- **The `@` shortcut narrowed to one source, though the backend takes up to 50 of a kind and the course.** The Sources panel and the draft's new shape carry several, and `@` now adds to the choice rather than replacing it.
- **A draft saved by the current app holds one source.** The new schema reads that shape as a choice of one, so a student's saved words are kept rather than dropped as damaged.
- **The Council's conversation chip was passed through a spread**, so renaming the composer's `scope` to `scopes` would have dropped it without a type error. It was found by searching every caller, not by the compiler.
- **A wrapping row can't push a capped item onto its own line.** A form with `flex-basis: 100%` and a `max-inline-size` fitted beside the answer's actions, because the cap is what the browser measures. The form is a whole-row item with nothing drawn, and its panel carries the measure.
- **The Sources control's name.** Naming it by its chosen sources ("Sources: Lecture 7.pdf") left out the count it shows, so voice control could not match what was on screen (WCAG 2.5.3). It is named by what it shows, "Sources 2", and described in words, "2 sources chosen".

## 6. What Eulen adds

- The kinds of source are the backend's own, and course context is offered only when the student has declared their studies.
- Feedback says who reads it ("Only the Eulen team reads this, to make answers better."), is the reader's alone, never shown to other members of a group, and can be changed or removed at any time.
- Follow-up questions are written by the backend after each finished answer, stored on it, and shown only under the newest answer while nothing is running.
- Each component has sound by job (15-sound.md §4), reduced-motion and forced-colors behavior, and 44 px targets.
