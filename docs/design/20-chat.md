# Chat: design brief

- **Status:** **approved by the founders on 2026-12-06** (§12). Written the same day under their instruction to complete the component library and the Chat screen's design brief before the screen is built (`CLAUDE.md` §4.1). **Extended on 2026-12-09** with finding a conversation again (§15), the studies nudge (§16) and memory under an answer (§17), founder-authorized in advance (2026-12-09 delivery assignment). N5–N11 (§16, added 2026-12-13) were approved by the founders 2026-12-14 (D37); the founders chose to keep the context line under the composer (N8).
- **Within:** the accepted direction "Quiet Editorial" (`02-direction.md`), the approved identity (`04-type.md`, `06-color.md`, `16-brand.md`, `17-character.md`), the foundations (`05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`, `12-design-system.md`) and the approved workspace architecture (`19-workspace-architecture.md`), whose addresses, state ownership and backend contract this brief does not change except where §11 says so.
- **Sources, read for this brief:** `eulen-backend` at `79494b01`: `EULEN_UX_BLUEPRINT.md` §4, §4.6, §6.1–§6.7, §7.5, §7.7, §9.8, §10.3–§10.5, §13.1; `eulen/chat/schemas.py` (`MessageResponse`: `author_user_id`, `reasoning_content`, `skills`; `ThreadResponse`; `TurnRequestPatch`), `eulen/chat/turn.py` and `streaming.py` (`deep_research_suggested`, `skills`), `eulen/agent/schemas.py` (`DeepResearchRequest`, `DeepResearchResponse`, `SkillLibraryResponse`), `eulen/accounts/capabilities.py` (`ReasoningResponse`, `BudgetResponse`, `UsageResponse`), `eulen/accounts/reasoning.py`, `config/base.py` (`inference_reasoning_levels`).
- **Builds nothing itself.** The screen is assembled later from the components this brief names (§6), each specified in `components/` and live in the design playground.

## 1. Why, how, what

- **Why.** Chat is where a student spends most of their time in Eulen (blueprint §4.1), usually with a deadline close and material they only half understand. The screen has to feel like the calm study desk the direction describes: one obvious place to start, the student's words and Eulen's evidence in front, everything else quiet until it is needed. Nothing on it may make the student wonder whether something happened, cost them their words, or hide what they are allowed to do.
- **How.** A workspace in three columns that the space decides, not the device: the rail (surfaces, then threads) at the inline start; the conversation in one reading column; a source opened beside the answer at the inline end. The composer floats over the foot of the conversation, the one primary action of the screen. Every capability the student has sits by the composer, visible, and the ones their plan does not include are shown locked with the reason, never as a surprise refusal.
- **What.** The workspace frame, the rail and the thread list, the thread header, the conversation with every kind of message, the composer with its controls, the source panel, and every state of each, in both languages and both directions (§9). The Library, the Writer, the Dashboard, Council and study groups get their own briefs; this brief only reserves their place in the rail.

## 2. People and moments

| Moment | Where | What the design must make easy |
|---|---|---|
| A quick question between classes | a phone, one hand, a variable connection | open, type, read; the composer reachable by the thumb; nothing lost if the connection drops |
| A study session | a laptop, keyboard and trackpad, an hour or more | long answers comfortable to read; sources checked beside the answer without losing the place; going back to yesterday's thread in one step |
| Studying together | a shared thread in a study group | knowing who said what and who is waiting; never moving another member's view |
| A limit is near or reached | any | knowing before a costly action, keeping the words, knowing when it is back |

The full range of abilities and assistive technology of `01-brief.md` applies to every moment.

## 3. Emotion, applied

- **Calm:** one primary action (Send), one emphasized element per view (the student's draft, or the answer while it streams). The rail and the header are quiet: neutrals only, no badges or counts competing with the conversation.
- **Trustworthy:** Royal Blue appears in the conversation only where Eulen shows evidence (citation markers, source chips, the source panel's rule) and on the mark. Reasoning, skills and who-did-what are stated plainly in words; nothing is styled to look more certain than it is.
- **Approachable:** the new chat opens with Eulen's character and a line for the time of day (§4.4), the blueprint's "What are we working on?" (§9.8) when the time cannot be read; the character looks out, follows the pointer, and waits on the student while they write (`17-character.md` §4). Errors are text with a next step, the character calm beside them.

## 4. Composition

### 4.1 Columns and thresholds

Thresholds are where the content stops working, in `rem`, read by the frame only (`05-layout.md` §5):

| Space (viewport) | Layout |
|---|---|
| 64 rem and wider | the rail is beside the content (17.5 rem), or collapsed and gone, shown while the pointer is at the starting edge (`components/WorkspaceFrame.md`, "The rail, collapsed"); its button is in the top starting corner |
| under 64 rem | a bar (3.5 rem, the same height as the spine's bar and the boot skeleton) with the rail's button in the top starting corner, then the thread's title, and New chat at its end; the rail opens as a sheet from the inline start |
| 88 rem and wider, a source open | the source panel (26 rem) beside the conversation, which narrows; the reading column keeps its measure where it can |
| under 88 rem, a source open | the source panel opens as a sheet from the inline end |

```
 64 rem and wider                                   88 rem and wider, a source open
┌──────────┬──────────────────────────────┐        ┌──────────┬──────────────────────┬──────────┐
│ [mark]   │  Title              [ ⋯ ]    │        │ rail     │ header               │ source ✕ │
│ + New    │                              │        │          │                      │ title    │
│ Chat     │     ┌──────────────────┐     │        │          │   conversation       │ p. 14    │
│ Library  │     │ conversation     │     │        │          │                      │ [page]   │
│ …        │     │  (40 rem)        │     │        │          │                      │ “quote”  │
│ ─ Today  │     │                  │     │        │          │  ┌────────────────┐  │          │
│ thread ● │     ├──────────────────┤     │        │          │  │ composer       │  │          │
│ thread   │     │ composer (float) │     │        │          │  └────────────────┘  │          │
│ [avatar] │     └──────────────────┘     │        └──────────┴──────────────────────┴──────────┘
└──────────┴──────────────────────────────┘
 under 64 rem: [☰]  Title  [+]   — the rail is a sheet; a source is a sheet from the inline end
```

In Arabic the whole composition mirrors: the rail at the right, the source panel at the left (blueprint §12.6).

### 4.2 Layers

- **Content** (the messages) lies flat on Ivory, grouped by space; the student's message is the quiet bubble at the inline end, Eulen's answer is reading text at full measure (`components/Message.md`).
- **The functional layer:** on a new chat the composer rests in the middle of the column together with Eulen and the new chat's line just above it, the three centred as one group, so the first thing the student meets is the one place to start; whatever opens there (the studies nudge's steps, §16) makes its room above and below at once, Eulen rising and the composer settling by half of it each on `motion.dock`, so nothing is pushed under the bar or behind the composer (when the column is too short for all of it, the new chat scrolls within its place); from the first message it floats at the foot of the conversation and stays there for the thread, and a new chat raises it again. It travels between the two places rather than appearing in the other (`09-motion.md` §4.12). It floats on `--elevation-float`, opaque (no blur; `materials-and-depth`: a translucent field over moving text costs legibility); the conversation scrolls in the space above it, so its last message is never covered (`WorkspaceFrame.md`, the dock). Sheets, menus, tooltips and the popovers float on the same one elevation (`05-layout.md` §4).
- **The rail** lies flat, separated from the content by one hairline at its inline end, not by a different ground: structure from hairlines and space, not boxes (`02-direction.md` §6 item 3).
- **The source panel** lies flat beside the conversation with a hairline at its inline start; as a sheet it floats.

### 4.3 Type, color and space

- **Type roles** (`04-type.md`): thread rows and rail items in `body`; the rail's group labels in `footnote`, secondary; the thread title in `headline`; message text and answers in the reading roles; the composer in `body`; tooltips in `footnote`.
- **Color:** neutrals everywhere except evidence and the mark (`02-direction.md` §6 item 1). The current thread and the current surface are shown with the fill (`--color-fill`) and SemiBold text, and `aria-current`; the shape and weight carry it, not color alone. A thread that is answering shows the spinner glyph, not a colored dot.
- **Space:** the rail's rows are 44 px tall at least (`--target-min`), 0.625 rem corners (`--radius-menu-item`), `--space-2` inline padding; groups are separated by `--space-4`; the conversation's column is `--reading-measure` (40 rem) with `--space-4` (narrow) to `--space-6` margins.

### 4.4 The new chat's opening line

The line under Eulen on a new chat follows the time of day on the student's own clock (founder instruction, 2026-12-16): a short greeting or a nudge to begin, in the mood of the hour, so the empty page feels like someone is there rather than a form. Each part of the day has three lines; one is chosen as the new chat opens and kept while it stays, and if the page is still open when the next part begins, a line for that part takes its place. When the time cannot be read, the standing line "What are we working on?" (`EULEN_VOICE.md` §7) is shown. It is set as the display line under the character (`components/StateMessage.md`), on one line.

| Part (local clock) | English | Arabic |
|---|---|---|
| Before sunrise, 04:00 to 05:29 | Early start. What's first? · A quiet hour. Where do we start? · Ahead of the day. What first? | بداية مبكرة. ما الأول؟ · ساعة هادئة. من أين نبدأ؟ · قبل أن يبدأ اليوم. بماذا نبدأ؟ |
| Sunrise, 05:30 to 06:59 | Good morning · A fresh start. What's on your mind? · Morning's just begun. Where to? | صباح الخير · بداية جديدة. ما الذي يشغل بالك؟ · الصباح في أوله. إلى أين؟ |
| Morning, 07:00 to 11:59 | Good morning · Coffee ready? Let's begin. · What's on today's list? | صباح الخير · القهوة جاهزة؟ لنبدأ. · ماذا على قائمة اليوم؟ |
| Midday, 12:00 to 14:29 | Good afternoon · Midday. What's next? · Lunch break, or one more thing? | نهارك سعيد · منتصف النهار. ما التالي؟ · استراحة غداء، أم مسألة أخرى؟ |
| Late afternoon, 14:30 to 17:29 | Good afternoon · Tea and a fresh question? · One more push before evening? | نهارك سعيد · شاي وسؤال جديد؟ · جولة أخرى قبل المساء؟ |
| Sunset, 17:30 to 18:59 | Good evening · The day's winding down. One more? · Wrapping up the day? | مساء الخير · اليوم يوشك أن ينتهي. سؤال أخير؟ · نختم اليوم معًا؟ |
| Evening, 19:00 to 22:59 | Good evening · A calm evening. What's on your mind? · Evening study session? | مساء الخير · مساء هادئ. ما الذي يشغل بالك؟ · جلسة مذاكرة مسائية؟ |
| Late night, 23:00 to 03:59 | Still up? I'm here. · Late one tonight. What's up? · The quiet hours. Where do we start? | سهرة الليلة؟ أنا هنا. · ليلة طويلة؟ ما الأمر؟ · ساعات الليل الهادئة. من أين نبدأ؟ |

- **Honest about what it knows.** The parts are bands of the local clock, not the sun's real hours, which would need where the student is; so no line says the sun is up or down, and the sunrise and sunset lines carry the hour's mood instead (§6 of `CLAUDE.md`, honesty). Midday begins at noon, since "Good afternoon" is one of its lines (2026-12-18; it began at 11:30). The line changes only when the part of the day does: a clock set back or a device waking from sleep reads the clock again, and keeps the line if the part is the same.
- **Eulen's voice** (`EULEN_VOICE.md` §1, §5): short, first person, contractions, no exclamation marks or emoji; warm by attentiveness, never cheerleading.
- **Arabic** is written in its own terms, not translated word for word, and never addresses the student by gender: no second-person verbs or adjectives, which Arabic marks for gender; "we" and noun phrases instead (`CLAUDE.md` §6.2).
- **The student's clock is their account's time zone** (`users.timezone`, founder instruction, 2026-12-22): the zone the Dashboard's day and the streak are counted in, so the greeting and the Dashboard never disagree about the part of the day. Where the account has no zone, or names one this browser cannot read, the device's clock is used. A change to or from summer time before the next part begins moves that edge with the clock (`greeting.ts` `untilNextPart`).
- **A salutation names the student** (founder instruction, 2026-12-22). Where the account has a name (`display_name`), the six plain salutations take it: "Good morning, {name}" / «صباح الخير يا {name}», "Good afternoon, {name}" / «نهارك سعيد يا {name}», "Good evening, {name}" / «مساء الخير يا {name}». The Arabic vocative «يا» marks no gender. A question or a remark ("Still up? I'm here.", "Evening study session?") never takes a name: it reads unnaturally with one. The name is the student's own text, isolated in its own direction (`lib/i18n/isolate.ts`); without a name every line stays as written.
- **Short enough for one line** at the display size on a wide column; on a narrow one the line scales to fit (`components/StateMessage.md`).

## 5. Behavior, by area

### 5.1 The rail

- **Order** (serial position and grouping by proximity, `CLAUDE.md` §4.2; regrouped 2026-12-14 at the founders' instruction, R3): New chat first, with **Search** right under it, the two ways into a conversation; then the surfaces in groups set apart by space alone: **Chat and the Dashboard**; **the student's material** (Library, Writer, Flashcards); **working with Eulen and with others** (Tasks, Study groups); **what has happened** (Notifications, and Institution for its admin). Surfaces the plan does not have are absent, never greyed (blueprint §4.6). Then the threads; the account last, at the foot.
- **Moving among its rows** uses the sliding highlight (D31): the surfaces and the threads are each a set of sibling options, so one surface slides beneath the pointer or the keyboard's focus. The current row keeps its fill under the highlight.
- **New chat** is a ghost button with a plus; when a new chat is already open it moves focus to its composer instead of navigating.
- **As a sheet** (under 64 rem): opened by the bar's button, which names it ("Conversations"); it closes on a choice, Escape, its close button, or a swipe toward its edge (a shortcut beside the visible close, WCAG 2.5.7); focus returns to the button.

### 5.2 The thread list

- **Order:** most recent activity first (W3), in groups by when the thread was last active, in the student's time zone and calendar: Today, Yesterday, Previous 7 days, Previous 30 days, then by month. The groups are labels the list reads from `last_activity_at`; nothing is invented.
- **A row:** the title, cut at one line with an ellipsis (its full title in a tooltip on a fine pointer and in its accessible name); "Untitled" in the secondary color when the backend has not named it yet (`ThreadResponse.title` null); a group icon for a thread shared through a study group; the spinner glyph while one of its turns is answering, read as "answering"; the current thread with `aria-current="page"`.
- **Its actions:** a More button on the row opens Rename and Archive (only for the thread's creator, `creator_user_id`; a member sees no More). The button is always visible under a coarse pointer, and on hover or focus within the row under a fine one: never hover only, since the row's keyboard focus reveals it, and the open thread's header holds the same menu.
- **Rename** happens in place (§11, C15): the title becomes a field holding the current title, selected; Enter or leaving the field saves, Escape restores. An empty title is refused in place. Saving is optimistic; a failure restores the old title and says why in a toast with "Try again" (`08-interaction.md` §6).
- **Archive** is immediate, with a toast that offers "Undo" (W6; `08-interaction.md` §7). Archiving the open thread goes to the new chat.
- **Length:** the list is virtualized (`FRONTEND_TECH_STACK.md` §3.7) and loads the next page as its end comes into view, on the backend's opaque cursor.
- **States:** loading (placeholder rows, §6), empty ("Your conversations will appear here." in the secondary color; New chat above is the action), failed (in place, "Couldn't load your conversations", "Try again" and a copyable reference), loading more (a spinner row), offline (what is loaded stays; loading more says it can't connect).

### 5.3 The thread header

- The thread's title as the page's one `h1`, at `headline`, cut at one line; "New chat" on `/`. For a shared thread, the group's members as an overlapping avatar group with the group's name in its accessible name.
- A More button with Rename and Archive for the thread's creator (Rename edits the title in place in the header). No other actions: sharing, export and moving belong to the study groups and Writer briefs.
- Under 64 rem, the header is the bar (§4.1), with the title between the corner's button and New chat.

### 5.4 The conversation

- **The Message list** as built (`components/MessageList.md`): opens at the latest, follows a growing answer unless the reader scrolled up, keeps the reader's place as earlier messages load, Jump to latest.
- **Who wrote it:** in a shared thread, each run of messages by one member starts with their avatar and name ("You" for the reader), and an answer names whose turn it answered; in a private thread nothing is shown, since everything is the reader's (`author_user_id`).
- **Editing** happens in place: Edit turns the student's bubble into a growing field with Cancel and Send; Send forks (the new branch becomes the shown one); while an answer runs it offers the same After-this-answer or Now choice as the composer. Escape cancels; focus returns to Edit.
- **Versions:** "2 / 3" with arrows on any message with visible siblings; the arrows show the other branch for this reader only (W5).
- **Waiting messages:** a message waiting in the queue shows in place at the end of the conversation, quieter (secondary text), with "Waiting" and its place ("2nd in line") in the interface's digits, or, when it waits for its author's allowance because they keep auto-resume on (`resume_at`, 23-settings-account.md), when it sends: "Waiting for your allowance · Sends after {time}" to its author, "Waiting · Sends after {time}" to another member ("after", because the backend starts it within about a minute of that instant; the time is in the device's zone, as "You can continue after {time}" is); its author can Reword it in place (`PATCH /v1/turn-requests/{id}`) or Withdraw it; another member's waiting message is read-only (§11).
- **Reasoning:** when an answer carries its thinking (`reasoning_content`, sent to the turn's author only), a disclosure above the answer: "Thinking" with the pending shimmer while it streams, then "Show thinking", closed by default; opened, the reasoning in the secondary color at the reading body size, each paragraph in its own direction. Its state is the reader's and is not stored.
- **Skills:** a line under a message when skills applied (`MessageResponse.skills`, named by `GET /v1/skills`): on the student's message, the chips they chose; on an answer, "Skills: APA 7" (the names joined in the interface's list format). The line is plain text with the skill's icon; it is information, not a control.
- **Deep research suggested:** when a turn's stream reports `deep_research_suggested`, a quiet suggestion under the answer: "This looks like it needs more than a quick answer: a few minutes of deeper research across more sources." with "Go deeper" and "Not now". The answer continues regardless (the backend keeps answering); "Go deeper" opens the confirmation (§5.5); "Not now" removes the suggestion. It never fires on Idle (the backend's rule).
- **Deep research runs** show in the thread as their work happens: to their student, the Research trail, then the report revealed in its place; to a member watching, the Run status card (§20, which revises this line). The report is then an answer (`DeepResearchResponse.message_id`), drawn by the Answer.
- **Deleting** (D35): Delete under a student's message hides it with Eulen's answers to it, at once, for everyone in the thread, and a toast offers Undo ("Message deleted", `POST /v1/messages/{id}/restore`). It is offered to the message's author and to whoever moderates the thread (its creator, a study group's owner), and not while an answer of the thread runs. What follows the exchange takes its place (W8).
- **Exporting a report** (C16, amended 2026-12-07): a report (`MessageResponse.report`: a deep research write-up, or a task's result posted to the thread) carries Export in its actions, a menu of "Word document (.docx)" and "PDF (.pdf)". While the file is made the button shows its spinner and keeps focus; the workspace follows the file even if the student scrolls or opens another thread, then hands it to the browser's downloads (`success`, subtle). A file that could not be made, or has expired, says so in a failure toast with Try again. An ordinary answer has no Export.

### 5.5 The composer and its controls

The Composer as built (`components/Composer.md`), with the controls the blueprint puts beside it in its bar. Since 2026-12-14 (founder instruction, §19) the bar has two ends: after Attach, **how the answer is made** (Thinking, Deep research, Council); at the other end, beside Send, **what goes with the message** (Skills, Sources), the last choices made before sending, where the eye already is.

- **Thinking** (reasoning): a ghost button naming the current level, opening a menu "How much should Eulen think first?" with the levels the backend publishes (`ReasoningResponse.levels`, in its order). A level outside `capabilities.reasoning_levels` is shown locked: a lock icon and "Not in your plan" on the row, not choosable, its reason in its description, and the menu ends with "See plans". The words for the configured levels (`none`, `low`, `high`, `max`) are in §10; a level with no words yet shows the backend's identifier rather than a guessed name.
- **Deep research:** a ghost toggle with the telescope icon and its name (§19). Turned on, before the question is written or after, the next message is sent as deep research: Send is named "Start deep research", the field asks "What should Eulen research?", and sending opens the confirmation that names the cost: "Deep research pulls from more sources and takes a few minutes. It uses your deep research allowance for this window." with "Start" and "Never mind" (blueprint §6.3). On a plan without it (the backend's `deep_research` entitlement, never a client list of plans) it is shown locked; pressing it opens a small popover: "Deep research isn’t part of your plan. See which plans include it." with "See plans".
- **Council** (2026-12-14, §19): a toggle after Deep research, with the people icon. Turned on, Send is named "Ask Council" and convenes Council on the question in this conversation, where its deliberation and answer appear (§21, D40); while it is on, Thinking shows and sets Council's own level. Locked where the plan has no Council, explaining itself with "See plans" as Deep research does.
- **Skills** (at the bar's end, beside Sources and Send): a ghost button "Skills" opening a menu with one group per category (`SkillLibraryResponse`), each skill with its description, and "None" first in each group: one per category, as the backend requires. Chosen skills show as removable chips above the field, beside the scope chip. The slash command (`/apa`) opens the same choice as a list under the field while typing; and when `POST /v1/skills/match` suggests one for what is typed, a quiet suggestion line above the field offers it ("Use APA 7 for this message?" with "Use" and a close button).
- **Sources** (2026-12-14, §18): a ghost button "Sources", after Skills and just before Send, opening a panel that chooses what the next answer comes from: this chat's ready files, the Library, or "My studies" where the profile declares them. Any number of one kind, up to the backend's limit; each choice shows as a removable chip above the field. Nothing chosen is automatic, the default.
- **Narrowing to a source by typing:** typing `@` opens a list of what the turn can be narrowed to (this thread's ready files, then the student's Library items matching what is typed, since the Library was built on 2026-12-08: `26-library.md` §4.6), and choosing one **adds** it to the sources chosen, as the panel does (revised 2026-12-14, §18; it had replaced the one source) (blueprint §6.7). The paperclip's menu is not overloaded with it.
- **The two lists** (`/` and `@`) are one component: a list box under the field, the field keeping focus (`aria-activedescendant`), the sliding highlight on its rows, Enter or Tab to choose, Escape to close, nothing chosen on its own.
- **Usage:** within the allowance nothing is shown. Near (the backend's `near` on a window, §11): a quiet line under the composer, "You've used most of your messages for now." or "…of your web searches for now." Out: the Composer's block with the reset and the backend's offer (§5.6). Never a countdown or a pressure line (`CLAUDE.md` §6 item 3).
- **The bar stays one row.** The controls show their words while the bar holds them on one row; where the words would wrap it (an answer running adds the send mode and Stop), and always under 30 rem, they keep their icons and lose their visible words (their names stay as accessible names and tooltips), so the bar fits one line down to 320 px; nothing is moved behind a menu (`05-layout.md` §1 item 5). The choice is made before paint and tried again when the bar widens or its contents change (`components/Composer.md`).

### 5.6 Limits and blocks

- `window_exhausted`: the Composer's block, "You're out of messages for now. You can go on at 4:20 PM." in the student's time zone and digits, naming the date too when the reset is not today ("…at Dec 10, 2026, 9:05 AM.", `limits.ts` `resetTime`, 22-plans-brief.md §9): the five-day window refills over days, so a time alone would promise this afternoon; its one action is "Add credits" when the backend offers overage, otherwise "See plans". The words stay in the field (`19-workspace-architecture.md` §7).
- Idle's free turn used (`free_allowance_exhausted`): the block says the free chat is used and offers "See plans".
- Unconfirmed email: the Banner above the composer, with "Send a new link"; Send refused with that reason.
- Offline: the Composer's offline state; the Banner only for a lost connection that affects the whole screen.

### 5.7 The source panel

- Opened by a citation marker's "Open" or a source row (`?source=`); one source at a time; Back closes it.
- Its content, top to bottom: a header with the source's number, its title (`headline`, may wrap) and Close; "Page 14"; the page picture where the backend has one (`GET /v1/citations/{id}/page`, fetched into a `blob:` address), at the panel's width, with its loading placeholder and a failed state in words; then the cited passage beside the Royal Blue rule (`SourcePassage`).
- A `complementary` landmark named by the source's title when beside the conversation; a dialog when it is a sheet. Focus moves to its heading on open and returns to what opened it on close.

## 6. The components this needs

Every component below is specified in `components/` and live in the design playground before the screen is built. **New** components are created by this work; **extended** ones gain what the screen needs.

| Component | Spec | New or extended | Used for |
|---|---|---|---|
| Workspace frame | `WorkspaceFrame.md` | new | the columns, the bar under 64 rem, the panel's place |
| Rail | `Rail.md` | new | New chat, surfaces, the thread list's place, the account |
| Thread list | `ThreadList.md` | new | grouped, virtualized threads with their states |
| Inline rename | `InlineRename.md` | new | renaming a thread in the rail and in the header |
| Thread header | `ThreadHeader.md` | new | the title, the members, the thread's menu |
| Sheet | `Sheet.md` | new | the rail and the source panel in narrow space |
| Source panel | `SourcePanel.md` | new | a source beside the answer |
| Tooltip | `Tooltip.md` | new | the names of icon-only buttons and cut titles, on a fine pointer and focus |
| Disclosure | `Disclosure.md` | new | showing and hiding a part in place (reasoning) |
| Placeholder | `Placeholder.md` | new | holding a list's or a page's place while it loads |
| State message | `StateMessage.md` | new | an empty, unavailable or failed view, in place |
| Composer controls (Thinking, Deep research, Skills, the plan lock) | `ComposerControls.md` | new | the capabilities beside the composer |
| Sources | `SourcePicker.md` | new (2026-12-14) | choosing what the next answer comes from (§18) |
| Answer feedback | `AnswerFeedback.md` | new (2026-12-14) | Helpful and Not helpful, with what went wrong (§18) |
| Follow-up questions | `FollowUps.md` | new (2026-12-14) | the questions to ask next under the newest answer (§18) |
| Composer suggestions (`/`, `@`, a skill suggestion) | `Composer.md` | extended | choosing skills and scope while typing |
| Usage hint | `UsageHint.md` | new | near a limit, under the composer |
| Research suggestion | `RunStatus.md` | extended | the in-thread "Go deeper" suggestion |
| Messages: editing, author, reasoning, skills, waiting | `Message.md` | extended | the conversation's full set of messages |

Unchanged and used as built: Button family, Toast, Dropdown, Select, Modal (the deep research confirmation), Textarea, Chip, Badge, Avatar, Attachment, Message list, Answer, Source, Run status card, Banner.

## 7. Motion

| Moment | Pattern and tokens | Reduced |
|---|---|---|
| The rail or source sheet opens and closes | enter from its edge (`motion.enter`, `motion.enter-travel`), faster exit (`motion.exit`); the scrim fades | a fade |
| The source panel opens beside the conversation | it takes its width on `motion.resize`; the conversation narrows with it | instant |
| The first message is sent, or a new chat opens | the composer settles from the column's middle to its foot, or rises back, on `motion.dock` (`09-motion.md` §4.12) | at once |
| Something opens or closes on the new chat (the studies nudge's steps) | Eulen and the composer each move by half the change, apart or together, on `motion.dock`, from where they are drawn | at once |
| The rail's and lists' highlight | the sliding highlight (`09-motion.md` §4.10) | as specified there |
| A disclosure opens | its height on `motion.resize`, its content fades in (`motion.feedback`) | instant |
| A row's title becomes a field (rename) | change in place, no motion | — |
| The status line, the thinking label | the pending shimmer and the text morph, as `Message.md`; the character at the line's start, `thinking` or `working` (`17-character.md` §4), moving as long as the turn the student started | still words; the character in its still pose |
| A thread moves to the top of the list | none: the list re-renders in its new order; a moving row in a virtualized list would carry the eye away from the conversation | — |
| The composer's suggestion line, the usage hint | fade in (`motion.feedback`) | instant |
| The feedback form, the follow-up questions (§18) | fade in (`motion.feedback`) | instant |
| Tooltips | appear after the platform delay with a fade (`motion.feedback`); none on touch | instant |

The working light stays on the Run status card only (D8).

## 8. Sound

| Moment | Cue |
|---|---|
| New chat; a thread or a surface chosen | `navigate`, subtle |
| A sheet opens / closes | `open`, subtle / `close`, subtle |
| A menu opens, a choice, closes | as the Dropdown (`select`, `close`) |
| Rename saved / refused | silent / `error`, subtle, with the toast |
| Archive | `close`, subtle; Undo `navigate`, subtle, back |
| A disclosure opens / closes | `toggle`, subtle / back |
| A suggestion (`/`, `@`, skill) chosen | `select`, subtle |
| The Sources panel opens / closes; a source chosen or taken away | `open` / `close`, subtle; the checkbox's `toggle`, subtle (§18) |
| Helpful or Not helpful pressed / pressed again | `toggle`, subtle / back; the feedback sent `success`, subtle; Not now and Escape `close`, subtle (§18) |
| A follow-up question sent | `tap`, subtle, as Send (§18) |
| A waiting message withdrawn | `close`, subtle |
| A message deleted / Undo | `close`, subtle / the toast action's own |
| A report's file handed to the downloads | `success`, subtle; a failure's toast its own `error` |
| Deep research started | `loading` (the Run status card's own) |
| The usage hint appears | `warning`, subtle, once per window reaching near |
| Tooltips, placeholders, state messages | silent |

## 9. States

`19-workspace-architecture.md` §10 is the inventory, unchanged. This brief adds how each looks:

| State | Shown as |
|---|---|
| New chat, idle | Eulen's character (large, decorative; `idle`, `waiting` while the student writes) and the line for the time of day (§4.4; `display`, in Newsreader in Latin) above the composer, centered in the column; gone once the first message is sent |
| Thread, loading | header and composer at once; three placeholder messages in the column; the draft typeable |
| Thread, not available | a state message: "This conversation isn't available" and why, in the backend's terms, with "New chat"; the character, `failed` |
| Thread, failed to load | a state message: "Couldn't open this conversation", "Try again", the reference; the character, `failed` |
| A shared copy (`snapshot_of_thread_id`) | a Banner (information) above the conversation: "You no longer have access to the shared conversation. This is your copy, as it was on 3 December." |
| Answer grounded in nothing | the answer's own plain sentence (the backend's), no sources list |
| Large text and narrow space | 320 px at 200% and 390 px at 300% without horizontal scroll (`05-layout.md` §8); controls lose words, never places |

## 10. Words

Every string exists in English and Arabic, whole messages with named placeholders (`CLAUDE.md` §5), in the voice of `ux-writing` and `EULEN_VOICE.md`. The main ones:

| Key purpose | English | Arabic |
|---|---|---|
| New chat's line | the line for the time of day (§4.4); when the time cannot be read: What are we working on? | الجملة بحسب وقت اليوم (§4.4)؛ وحين يتعذّر قراءة الوقت: على ماذا نعمل؟ |
| Rail button | Open sidebar; Close sidebar | فتح الشريط الجانبي؛ إغلاق الشريط الجانبي |
| Rail sheet's name | Conversations | المحادثات |
| New chat | New chat | محادثة جديدة |
| Untitled thread | Untitled | بلا عنوان |
| Empty list | Your conversations will appear here. | ستظهر محادثاتك هنا. |
| List failed | Couldn't load your conversations. | تعذّر تحميل محادثاتك. |
| Thinking menu title | How much should Eulen think first? | كم يفكّر Eulen قبل أن يجيب؟ |
| `none` / `low` / `high` / `max` | Quick / Light / Deep / Deepest | سريع / خفيف / عميق / الأعمق |
| Locked level | Not in your plan | ليس ضمن خطتك |
| Deep research locked | Deep research isn’t part of your plan. See which plans include it. | البحث المعمّق ليس ضمن خطتك. اطّلع على الخطط التي تشمله. |
| Deep research confirmation | Deep research pulls from more sources and takes a few minutes. It uses your deep research allowance for this window. | يعتمد البحث المعمّق على مصادر أكثر ويستغرق بضع دقائق، ويُحتسب من رصيد البحث المعمّق لهذه الفترة. |
| Suggestion | This looks like it needs more than a quick answer: a few minutes of deeper research across more sources. | يبدو أن هذا يحتاج أكثر من إجابة سريعة: بضع دقائق من البحث المعمّق في مصادر أكثر. |
| Waiting | Waiting · 2nd in line | في الانتظار · الترتيب ٢ |
| Waiting for the allowance (author) | Waiting for your allowance · Sends after {time} | بانتظار تجدّد رصيدك · تُرسَل بعد {time} |
| Waiting for the allowance (another member) | Waiting · Sends after {time} | في الانتظار · تُرسَل بعد {time} |
| Show thinking | Show thinking / Hide thinking | عرض التفكير / إخفاء التفكير |
| Skills on a message | Skills: {skills} | المهارات: {skills} |
| Near a limit | You've used most of your messages for now. | استخدمتَ معظم رسائلك المتاحة حاليًا. |
| Sources control (§18) | Sources | المصادر |
| Rating an answer (§18) | Helpful / Not helpful | مفيدة / غير مفيدة |
| Follow-ups' heading (§18) | Ask next | أسئلة للمتابعة |

Plan names (Idle, Plus, Pro, Max) are never translated (`CLAUDE.md` §1), and no copy lists which plans include a capability: that is the backend's to say (`CLAUDE.md` §1.1), on the plans surface. Each component's spec lists its full set of keys.

## 11. Decisions

Made by the lead on 2026-12-06 under the founders' instruction of that day to resolve every decision this work needs; approved by the founders on 2026-12-06 (§12).

| # | Question | Decision | Why |
|---|---|---|---|
| C1 | The frame's thresholds | rail beside the content from 64 rem; the source panel beside it from 88 rem; sheets below | 64 rem holds a 17.5 rem rail, a 40 rem reading column and its margins; 88 rem adds a 26 rem panel without cutting the column below its measure. Space, not device (`05-layout.md` §5). |
| C3 | Side sheets | a new Sheet on Base UI Drawer, from the inline start or end; the Modal keeps its centered, top and bottom placements | A navigation sheet is not a dialog's size variant: it is full height, swipe-dismissable as a shortcut and edge-anchored. Base UI Drawer is in the installed primitive layer (`FRONTEND_TECH_STACK.md` §2.1), so nothing is added. |
| C8 | `/` and `@` | one suggestion list under the field, keeping focus in the field (`aria-activedescendant`), on the sliding highlight | One pattern for both lists; a combobox that takes focus away from the text would break typing (`08-interaction.md` §3). |
| C9 | Locked capabilities | shown with a lock and "Not in your plan" (amended 2026-12-06 in review, §12); explained in place (a menu row's description, or a popover for a button) with "See plans" | The blueprint's rule (§6.3, §6.5): disclose limits, don't hide them; the explanation sits where the student reached for it. |
| C11 | Tooltips | a Tooltip for every icon-only button and every cut title, on a fine pointer's hover and on keyboard focus, never on touch; the accessible name is always the button's own label | Icon-only actions need a discoverable name for sighted pointer users; the name never depends on the tooltip (WCAG 4.1.2, 1.4.13 dismissable and hoverable). |
| C14 | The thread's title and actions | a thread header with the `h1` title and the thread's menu; the rail's rows carry the same menu | The open thread's actions are where the student's attention is, and the rail row's menu is reachable without opening the thread. |
| C15 | Renaming | in place, in the rail row or the header, wherever it started | Inline beats modal for a one-field edit (`interface-architecture`); Enter saves, Escape restores. |
| C16 | Deep research's report | arrives as an answer in the thread (`message_id`), drawn by the Answer; no separate report view. **Amended 2026-12-07:** the export endpoints exist (`POST /v1/exports`, subject `message`, Word or PDF), so a report carries Export (§5.4); which messages are reports is the backend's (`MessageResponse.report`, added for this), never guessed by the client | Nothing to build that the backend does not support (`CLAUDE.md` §1.1); once it does, a report the student cannot take with them fails "you own your work" (blueprint §13.3). |
| D35 | Deleting a message | Delete hides a student's message **with Eulen's answers to it** (the exchange), at once, with Undo; for its author and the thread's moderators; never mid-answer (**founder decision, 2026-12-07**). The backend gained the exchange and the restore for it | Deleting one message left its answer standing alone (W8), and deleting with no way back breaks "prefer undo" (`CLAUDE.md` §4.3). |
| B8 | A limit's second action ("I'll wait", blueprint §10.4) | not offered: the block names the reset and offers one action | "I'll wait" would be a button that does nothing; the student waits by doing nothing, and the words stay in the field. One action keeps the Banner and the Composer's block as built. |
| D5 | Searching threads | **Superseded 2026-12-09 (§15, H1):** the backend searches the student's threads (`GET /v1/threads/search`), and Chat has a search page. Was: not in the Chat launch, the order and date groups the way back | `GET /v1/threads` had no search; a search over only the loaded pages would have claimed to search what it had not. Once the backend searched, the reason fell. |
| Q1 | "Send now instead" on a waiting message (doc 19 §2) | not offered: Reword and Withdraw only | `PATCH /v1/turn-requests/{id}` takes `content` only. Withdrawing and resending in steer mode would lose the message's place if either call failed: a client-side patch over a missing operation (`CLAUDE.md` §1.1). |
| R1 | The Thinking control's form | a menu from a ghost button in the composer's bar, on the Dropdown's surface and highlight; the "Gooey" indicator seeded in `02-direction.md` §8 is not adopted | The bar must fit 320 px with five controls; a segmented control of up to four levels would not. The expressive budget belongs to genuine work (L5). |
| R2 | Words for reasoning levels | words for the configured set (`none`, `low`, `high`, `max`); a level without words shows its identifier | The backend publishes the levels and says a client renders exactly those; inventing a name for an unknown level would claim a meaning it may not have. |
| U1 | When the usage hint appears | when the backend reports `near` on a window; `eulen-backend` gains that field (§13) | The three-quarters line is a backend rule (blueprint §10.3); a client threshold would reimplement it (`CLAUDE.md` §1.1). |
| A1 | Author lines | only in shared threads; a run of consecutive messages by one member shows the name once | In a private thread every message is the reader's, so a name would be noise (Occam). |
| K1 | Keyboard accelerators | none at launch beyond the platform's (Tab, arrows, Enter, Escape) and the composer's Enter | Accelerators are additive (`CLAUDE.md` §4.3); none is needed to use the screen, and each would need a discoverable home. |

**`system_note` messages** (raised with the founders at the build, 2026-12-06): `eulen-backend` defines the role but writes none (checked 2026-12-07: no code creates one; the context-change acknowledgement reaches the client as the `profile.context_changed` signal of `PATCH /v1/me/profile`, not as a message). The thread draws none, and needs no design until the backend writes one.

**Not in this brief, by design:** where "See plans" and "Add credits" lead belongs to the plans brief (the controls take the action from the screen). The onboarding nudge (`course_context_missing`) and memory referenced inline, which this paragraph once sent to briefs of their own, are designed here: §16 and §17 (2026-12-09).

## 12. Approval

- **Approved by the founders on 2026-12-06, as written**, including every decision in §11.
- **Amended the same day, in review (honesty, `CLAUDE.md` §2 item 1):** the locked capability's words said "Plus and Pro", from the blueprint. Against the backend that was untrue (Max includes full deep research and every reasoning level, `eulen/accounts/entitlements.py`) and it wrote an entitlement rule into the client. They now say "Not in your plan", and "See plans" leads to where the backend lists which plans include what. The components of §6 may be built; the screen itself waits for the founders' instruction to build it.

## 13. Backend change this relies on

`BudgetResponse.near`: true when the tighter window of the pool has crossed the backend's warning line (blueprint §10.3, "more than roughly three-quarters spent"), set in the backend's configuration, so the composer's hint is the backend's rule. Additive; made by a subagent in `eulen-backend` under `CLAUDE.md` §1.3 and reviewed by the lead: **eulen-backend PR #154** (`near` true while `0 < fraction_remaining ≤ usage_near_fraction_remaining`, default 0.25; false once a pool is empty, which is `window_exhausted`; carried by the stream's `budget` event too). It is deliberately earlier than the backend's interrupting usage notice (`APPROACHING_SHARE`, a fifth), so the quiet hint comes first. Its merge is a public-contract change and takes a founder's approval; the components do not depend on it (the hint takes `near` as a prop), the screen does.

## 14. Success signals

- A student finds yesterday's thread and continues it in two actions on desktop, three on a phone.
- A student checks a claim's source without losing their place in the answer, in both languages.
- No student meets a refusal for a capability the screen showed as available: locked things are shown locked before they are pressed.
- The logo-swap test (`02-direction.md` §10) passes on the assembled screen: not Claude (no coral, ink primary actions, the evidence accent), not ChatGPT (the rail's date groups are common, but the editorial reading column, the hairlines and the bilingual type are Eulen's).
- The full `visual-qa` matrix passes for every component here before the screen is assembled.

## 15. Finding a conversation again (2026-12-09)

**Founder-authorized in advance (2026-12-09 delivery assignment)**, as every decision in §15–§17: written and built in one piece of work, under the founders' instruction to complete Chat, and approved by that instruction.

- **Why.** "Where was that conversation about the Krebs cycle?" should take one search, not a scroll through date groups. And a student who archived a thread to tidy the list must be able to find it and bring it back, or archiving loses work in all but name (`CLAUDE.md` §4.3).
- **How.** A **Search** row in the rail, right under New chat since 2026-12-14 (§5.1; it was after Chat): finding a conversation and starting one are the two ways in. It opens `/search`: one field, focused, and the results under it. The page's one secondary link, "Archived conversations", opens `/archived`. Archived threads are rare to need, so they sit one step behind search (§4.2, disclosure), never in the rail.
- **What it searches** (eulen-backend `GET /v1/threads/search`): the student's own threads, the ones their list and archive hold, archived ones included and marked "Archived"; by title, or by one message holding every word. Matching is by substring, so a word matches while it is typed; case-insensitive; Arabic spellings are folded on both sides (أ إ آ ٱ as ا, ى as ي, ة as ه, the short vowels, shadda, sukun and tatweel ignored), so "الاحصاء" finds "الإحصاءِ". Hidden messages and thinking never match.
- **A result** is a row: the title (Untitled in the secondary color where there is none), "Archived" where it is, when it was last active, and a line of the latest message that matched, at most two lines, with an ellipsis where the message goes on. The matched words are marked by weight and a fill (`<mark>`), never color alone; forced colors draw the system's own Mark colors. Opening a message's result goes to the branch holding it (`?branch=`) and opens the conversation **at that message** (`?at=`), which holds focus; a title's result opens the thread as it is.
- **Behavior.** The search goes into the address (`?q=`, replaced, so Back leaves the page) 300 ms after typing rests, as the Library's does; Escape clears the field. Results page by the backend's cursor as their end comes into view (virtualized, `FRONTEND_TECH_STACK.md` §3.7). Once a search settles on its whole answer, a polite status says how many matched.
- **A result's actions** sit at the row's end, beside its link and never inside it, so a conversation that was found need not be opened to be put away or brought back. Every result is the student's own thread, so a live one carries the thread's More menu (§5.2: "More options for {title}") with **Archive**, which acts at once with Undo in its toast as everywhere, and **Make this a task** where the plan has tasks; an archived one carries **Bring back**, as the archived list does. The search is read again after either, so the row shows "Archived" or loses it and its control changes with it; focus then goes to the row's link. Rename stays where the title is edited in place (the rail's row and the thread's header), and sharing through a study group stays in the thread's header.
- **The archived list:** most recently active first, each row the thread (opens it as it is) and **Bring back** beside it (`POST /v1/threads/{id}/restore`); it is busy while it runs, then the row leaves, focus moves to the row that takes its place, and a toast says "Conversation brought back". An archived thread opened from search or a link says so in a banner, "This conversation is archived, so it isn't in your list.", with Bring back for its creator.
- **States.** `03-ia-map.md` §4: no words yet; searching; results; nothing matches ("No conversations match", "Try other words, or fewer of them.", with Eulen, `idle`, as the search's first state has: `17-character.md` E6); more than eight words (said, nothing asked: the backend refuses more, and a search that dropped words would claim matches it never checked); failed (Try again, the reference); loading more, and failing to; offline (a banner: search needs a connection). The archive: loading, the list, nothing archived ("Nothing archived" and what archiving does, with Eulen, `idle`), failed, offline.
- **Motion and sound:** none of their own; rows and states as the Library's; Bring back's toast as any. **Words:** `src/features/history/messages.ts` (loaded with these pages), and the rail's "Search" and the pages' titles in the app's catalog.

| # | Decision | Why |
|---|---|---|
| H1 | Search is the backend's, over titles and visible messages of the student's own threads, archived included; one result per thread, its latest matching message | D5's reason was a search that could only see loaded pages; the backend sees everything the student wrote. One row per thread keeps the list a list of conversations, which is what the student is looking for. |
| H2 | Substring, all words, Arabic-folded; no stemming | A word matches while it is being typed, in both languages; stemming would make Arabic's clitics and English's suffixes disagree about what a word is. Folding is Lucene's `ArabicNormalizer`, a known standard. |
| H3 | A page, `/search`, not a dialog | The URL is state: a search survives reload and Back, and its results can be opened in another tab (`interface-architecture`). |
| H4 | The archive behind search, not in the rail | Needed rarely; the primary path stays visible and the rest one step away (§4.2). |
| H5 | Open a message's match at that message | In a long conversation the match is the reason the student came; opening at the latest would make them hunt for it again. |
| H6 | "Bring back", the words Undo's toast already uses | One verb for one action, wherever it is offered (`ux-writing`). |

## 16. The studies nudge (onboarding, 2026-12-09; completed 2026-12-13)

The onboarding brief this document deferred to, for Chat's part of it (blueprint §5.3).

- **Why.** Eulen finds what fits a student's courses from their university and major (`EULEN_BACKEND_ARCHITECTURE.md` §10.5). A student who never said them gets answers that could be sharper; a student asked for them before they can start is the blocking onboarding the blueprint rules out.
- **How.** No wizard, no flag: the account has no onboarding state by design (eulen-backend `accounts/schemas.py`, "absence is the onboarding surface"), so the nudge is offered while the profile lacks the university or the major, the two fields the backend's own course nudge reads.
  1. **On the new chat**, under the line for the time of day (§4.4): "Tell me what you're studying and I'll get sharper about it." with **Add it** and **Skip for now** (the blueprint's words).
  2. **Once more, under an answer** whose stream said `course_context_missing` (a question about a course, with the university or major missing): the same nudge, the one second chance, then never again.
- **Add it** opens a few short steps in place, one question each (blueprint §9.2; N12, founder instruction 2026-12-14): **1** University and Major, **2** You use Eulen (To study, To teach: the backend's `Role`, which changes tone only, §9.3), **3** Name, **4** Where you live. "Step 2 of 4" sits above each, in the interface's digits, and is said politely as each step comes (a status line that changes in place); Back returns, Next moves on (Done on the last), and **Not now** leaves at any step. What the profile already holds is filled in, to correct; focus moves into each step's first control. Every field is optional and says what it does for the student, in Eulen's voice (`EULEN_VOICE.md` §4.2; N7):
  - University and Major, one line under both, read with each: "I use your university and major to find what fits your courses."
  - You use Eulen: "This only changes how I explain things."
  - Name: "What I'll call you. People you study with see it too."
  - Where you live: "So practical answers fit where you live."
- **Saving** happens step by step: Next sends what that step changed, by Settings' rules (`PATCH /v1/me/profile`; `features/preferences/profile.ts`, N6), so leaving part-way keeps what was given (Not now then says it was saved); a step left as it was sends nothing. Done with nothing changed at any step says so in place: "Nothing's changed yet. Add or change something, or choose Not now." A field the backend refuses (`422`) is said under the form, in its words where it gives some, as Settings says it; any other failure keeps the words typed and says why in a toast with Try again ("Couldn't save your changes"). Saved, the nudge says so: the backend's own words where it sent `profile.context_changed`, else "Saved. You can change it any time in Settings."
- **The context line** (blueprint §9.4; N8, N9): under the composer, in caption size and the secondary color, "I'm keeping in mind: Mechanical Engineering at JUST" (or the one of the two declared) with **Change**, a link underlined so it reads as one without its color, to Settings' profile (`/settings#profile`, whose heading takes focus). Each name is isolated in its own direction. With neither declared there is no line.
- **Skip for now** removes it and returns focus to the composer. The answer is kept on this device, per account (`skipped`, or `resurfaced` once the second chance has shown): another browser offers once more, which is still one offer, never a nag. Nothing is stored on the account, since the backend keeps no such state.
- **Look and motion:** a quiet line behind a hairline, in the callout size and the secondary color, as the deep research suggestion is; it fades in (`motion.feedback`; none under reduced motion); no sound of its own.

| # | Decision | Why |
|---|---|---|
| N1 | Offered while university or major is missing | The two fields retrieval reads (`nudge_applies`); asking for others would be asking to no end. |
| N2 | The skip is remembered on the device, not the account | The backend has no onboarding flag by founder decision (§32.24); adding one to send a nudge would make the product acquire the concept it ruled out. |
| N3 | The second chance is spent when shown | "Once, never a recurring nag" (blueprint §5.3). |
| N4 | The answer's signal is kept after the turn hands over to the thread | The live turn leaves once the thread holds the answer; the nudge, and deep research's suggestion, would vanish with it. That was a defect for the suggestion too, found and fixed here (`useAnswerSignals`). |
| N5 | **Superseded by N12 (2026-12-14).** Role, name and residence sat behind one closed disclosure, "More about you", under University and Major | University and major are what the nudge exists for (N1) and what retrieval reads; five fields and a choice drawn at once would make the offer a form to fill, above the composer on a phone (Hick, §4.2). One in-place disclosure keeps the blueprint's "one lightweight inline form", every field a press away and individually skippable, with nothing the student needs hidden (Disclosure.md, "Not for: content the student needs to see to act"). Visible below was weighed and rejected for that height. |
| N6 | The nudge saves by Settings' rules: trimmed, only what changed, and a field emptied is cleared | One profile, one set of rules, wherever it is edited (`profileChangeOf`). Before, an emptied field was left as it was while the nudge said "Saved", which was not true of what the student saw. |
| N7 | Each field's why is what it does for the student, first person; residence is "where you live", never a region or a country | `EULEN_VOICE.md` §4.2 and the brief's responsibility check; `CLAUDE.md` §6.2. Each line is true of the backend as it is: the name is in what Eulen reads and is what study partners see; the role changes tone only (`Role`); residence reaches answers as where the student is based (`inference/context.py`). |
| N8 | The context line lives under the composer, not in its placeholder | A placeholder leaves with the first letter typed, is not reliably announced, and is drawn at a lower contrast; the line stays while the student writes, sits in reading order after the field, and carries its link. The usage hint already set this place for quiet facts about sending. It is drawn only where the student can send, which is when their profile reaches the answer (every turn's context carries the asker's profile, shared threads included, `chat/turn.py`). |
| N9 | The line names only what the account holds, and follows it at once | From `/v1/me` as cached, which both the nudge and Settings write their edit's answer into, so it changes the moment either saves. The names are the backend's (a typed name may resolve to a curated one), never what was typed; nothing declared, no line (`CLAUDE.md` §6.3). |
| N10 | The nudge under an answer is kept by the conversation, steps and all | Its row in the virtualized list can be drawn again; it comes back on its step, with the fields as typed, not only once saved. A save still under way, or a refusal said under the form, is the drawn row's own and is not carried back. |
| N11 | A save is measured against the profile as it was when the form opened, and Try again submits the form as it is then | Measured against the account as it is now, a field changed elsewhere meanwhile (Settings, another tab) would be sent back with its old value, cleared unseen behind the closed disclosure; retried with the values of the failed attempt, edits since would be dropped while it said "Saved". Settings' Try again had the second fault too and is fixed the same way (found in review). |
| N12 | One question at a time, in four steps, each saved as the student moves on (founder instruction, 2026-12-14) | One long form read as one more routine to fill in; a short sequence with real progress ("Step 2 of 4") feels like a few simple answers, and each step stays optional (Next with nothing given sends nothing). Saving per step means leaving part-way never loses what was given. It replaces N5's disclosure. |

## 17. Memory under an answer (2026-12-09)

- **Why.** Memory is Eulen's "you're understood" (blueprint §6.6, §11.2): it should be visible where it mattered, so a student can see what Eulen took into account and correct it.
- **What the backend says** (eulen-backend `MessageResponse.memories`, added for this): the facts an answer drew on that **were in its context and that its question touched** (a shared word), as the memory panel holds them now. Only on an answer to the reader's own turn; never in a shared thread, which draws on no one's memory; a fact since deleted is no longer named, a corrected one reads as corrected. Every selected fact is in context, so naming all of them would put most of a grown memory under every answer; the backend names only what the question touched, and under-names rather than claims (`CLAUDE.md` §6 item 3).
- **How it looks.** Under the answer, with its sources: a quiet disclosure, "Used 2 memories", closed by default (the disclosure of `components/Disclosure.md`, as thinking is). Open, each fact in its own direction, and **Manage memory**, which leads to Settings' Memory section (`/settings#memory`, owned by the Settings work).
- **Words:** "Used {count} memories" (ICU plural, all six Arabic forms: "استُخدمت ذكريان"), "Manage memory" / "إدارة الذاكرة".

## 18. Sources, answer feedback and follow-up questions (2026-12-14)

Three components from TUFFUI's sidebar, chosen and decided by the founders on 2026-12-14 (`research/2026-12-14-sources-feedback-follow-ups-study.md`): each built, documented, in the playground and used here in the same change.

### 18.1 Sources

- **Why.** The backend narrows a turn to up to 50 sources of one kind, or to the student's course (`ScopeRequest`, `MAX_SCOPE_IDS`), but the chat offered one source, only to whoever knew to type `@`. **Founder decision:** extend the narrowing into a visible Sources control; `@` stays as the shortcut. This revises §5.5's `@`-only narrowing.
- **What.** `components/SourcePicker.md`: a ghost button in the composer's bar after Skills, showing how many are chosen; its panel's tabs are the kinds the backend takes (this chat's files, the Library, "My studies" only where the profile declares a major or university); any number of one kind; choosing in another kind says first that it replaces the choice. Choices apply at once and show as chips above the field, one per source, each removable; Clear returns to automatic.
- **Backend.** Unchanged: `scope { kind, ids }` on `POST /v1/threads/{id}/messages`. A scope the student can no longer use is refused at submission (`unavailable_scope_ids`), and the words come back with why (§5.6, "conversation.error.material").

### 18.2 Answer feedback

- **Why.** A student had no way to say an answer was wrong, and Eulen no way to learn which answers fail.
- **Founder decision: rating, reasons and a note.** Helpful or Not helpful; with Not helpful, optional reasons and a short note. Stored per answer and per account; changeable and removable by the student; read only by the Eulen team, for answer quality; never shown to other members of a group.
- **What.** `components/AnswerFeedback.md`: two toggles after Copy among the answer's actions, on every finished answer the reader can see; pressing one rates at once, pressing it again takes the rating back. Not helpful opens a form under the actions: "What went wrong?" (Incorrect, Not what I asked, Hard to follow, Sources don't back it up, Too long), "Anything else? (optional)", who reads it, Send and Not now.
- **Backend** (`eulen-backend`, added for this): `PUT /v1/messages/{id}/feedback` (`rating`, `reasons` only with `not_helpful`, `note` up to 1,000 characters; replaces the reader's rating whole) and `DELETE` (idempotent); `MessageResponse.feedback`, the reader's own only.
- **States.** Saving shows the new rating at once; a failure puts the old one back with a toast and Try again. Sending the details waits in place; a failure keeps the form and what was written.

### 18.3 Follow-up questions

- **Why.** After an answer the student faced an empty field.
- **Founder decision: generated with each answer.** The backend writes up to three short questions after each finished answer and stores them on it; it is a platform cost, not the student's allowance.
- **What.** `components/FollowUps.md`: under the newest answer only, once nothing is running, "Ask next" and up to three rows; pressing one sends it as the student's next message and returns focus to the composer. Offline, they stay readable and cannot be pressed.
- **Backend** (`eulen-backend`, added for this): `MessageResponse.follow_ups`, empty until written; the thread's activity announces them (`follow_ups`, `{ message_id, questions }`), and the client writes them onto the cached answer. None on a stopped or failed answer.


## 19. Sending with Deep research or Council (2026-12-14)

At the founders' instruction of 2026-12-14 to make the composer's capabilities natural to use.

- **Why.** Deep research was a button that started at once: pressed before the question was written, it refused with "Write your question first, then start deep research.", which made the student do things in one order for no reason of theirs. Council had no way in from the composer at all.
- **How.** Both are **toggles** of the next message, as a research mode is in most assistants: on or off, before the question or after, one at a time. Nothing starts until the message is sent. While one is on, Send says what will happen ("Start deep research", "Ask Council") and the field's placeholder asks for that question.
- **What happens on Send.** Deep research asks first, naming its cost (the confirmation of §5.5, unchanged), then starts the run on the draft; the draft's words leave, the toggle turns off. Council starts a session on the draft in this conversation (`POST /v1/council/sessions`, `thread_id`; a new chat gets its thread first, as Deep research does), and the student stays in the thread, where its deliberation and then its answer appear (§21, D40); the composer says "Asking Council…" meanwhile, and a failure keeps the words with Try again ("Council couldn’t start"). Until 2026-12-15 it opened a Council page of its own. An answer's "Go deeper" still opens the confirmation directly, with that answer's question.
- **What they do not take.** Neither reads attached files or chosen sources (eulen-backend `DeepResearchRequest`, `CouncilRequest`). They stay in the draft for the next message, and while either is on with files or sources present, a line under the field says so: "Deep research doesn’t read attached files or chosen sources. They stay here for your next message." Waiting on a file never holds them back.

| # | Decision | Why |
|---|---|---|
| M1 | Toggles, not actions | The order of choosing and writing is the student's (founder instruction); one convention for both capabilities. |
| M2 | Council after Deep research, both after Thinking; Skills and Sources beside Send | How the answer is made at the start; what goes with the message at the end, the last look before sending (§5.5). |
| M3 | Send's name and the placeholder follow the mode | The one primary action says what it will do (`CLAUDE.md` §4.2, feedback); a pressed toggle alone is easy to miss. |
| M4 | Files and sources are kept and said, never silently dropped | Honesty (`CLAUDE.md` §6.3): the request cannot carry them. |
| M5 | While Council is on, Thinking is Council's level | Council thinks at its own level (Settings, "How much Eulen thinks in Council"); showing the chat's would describe what does not happen. |

## 20. Deep research's activity trail (2026-12-15)

At the founders' approved feature brief of 2026-12-15, with eulen-backend PR #195 (the trail) and its stacked PR #196 (`MessageResponse.research_run_id`). Revises §5.4's Deep research line.

- **Why.** A run takes minutes and said only "2 rounds done". A student waiting that long needs to picture what is happening, trust that it is real, and see the result arrive; and at the end (peak-end), the report should arrive as the conversation's answers do, not appear all at once from nowhere.
- **How.** The run's own student sees its work grouped by the parts of the question (`components/ResearchTrail.md`): the parts the plan set, the search each is making now, the sources read for it, and the sentence its look ended with. When the report starts being written the steps fold into one line ("Looked into 3 questions, read 7 sources."), and the report is revealed below it, in the answer's place, then the thread's stored message takes over without a move.
- **What the backend gives** (#195): `research_trail` steps on the run's own stream (`GET /v1/deep-research/{id}/stream`), each with a position (`seq`) that only rises; `research_trail_reset` when a resumed run redoes work; `GET /v1/deep-research/{id}/trail` for a page opened later; the report as `delta`s after it is delivered, right before `done`. All of it to the run's student alone. Watchers keep `research_progress` on the thread's activity stream.

### 20.1 States

| State | What the student sees |
|---|---|
| Queued | the trail's card, "Waiting to start", Cancel |
| Planning (running, no step yet) | "Planning the research" |
| Running, planned | "Looking into 3 questions", each part a row: Up next, Searching for “…”, or how its look ended |
| Running, no plan | "Researching your question", one row: "Your question as a whole" |
| A part added by a later round | a new row at the end, coming in |
| A resumed run redoing work (reset) | the dropped steps leave the rows they changed; the redone ones arrive as new |
| A step the stream never carried (a skipped position) | the trail is read again, what arrives meanwhile is held and applied after it in order; nothing is guessed in between. The trail is read once more when the run ends, so its last step is never missing |
| A look at the question as a whole that settles parts | each part it lists takes the state it reports (`states` on the note) |
| Writing | "Writing the report", steps folded into the summary |
| The report arriving | revealed in place over 1.2–4 s at word ends, as a streamed answer is; at once when motion is reduced or the tab is hidden |
| Completed | "Finished", folded above the report; the stored message takes over once the thread holds it and the reveal has ended |
| Finished, its answer still to be delivered (`done` naming no message) | "Finished", folded; the thread is read again and the answer appears when its delivery lands; never "Didn’t finish" |
| Cancelling / cancelled | Cancel's spinner, then "Stopped", folded, the steps kept while the conversation stays open, no report (T12) |
| Failed | "Didn’t finish", folded, the steps kept |
| Offline or dropped connection | "Reconnecting. The research goes on meanwhile." under the status; the stream resumes after its last event. Lost for good mid-report, it is followed again from its start, and the report shown stays: the replay's words are matched against it, and only what goes past it is added, revealed on from where it was; a replay that differs is revealed from its start, and the stored message takes over at the end (T8) |
| Page reopened mid-run | the trail read, then the stream followed from its start, skipping what the read held: the same rows, then live |
| Page reopened mid-report | the stream's replay holds the whole report: revealed again, then handed over |
| Stream buffer expired | the stream ends at once; the report is read from the thread |
| Page reopened after completion | above the report, its run folded: "Finished", the summary, "Show the research steps" (owner only, `research_run_id`); its place is kept from the first frame by a placeholder of the same geometry, its question drawn from the report (`research_query`), busy, so the report never moves (a summary that wraps to a second line excepted), and it keeps that place, saying so, if the run cannot be read, or, once read, if the run kept no steps (one from before steps were kept): "The steps of this research weren’t kept.", with nothing to open |
| Watched by another member | the Run status card: "2 rounds done", "The report will appear here when it’s ready.", no Cancel, never an empty trail; it leaves once the report is in the thread |
| Two runs in one thread | each its own card and stream, in the order they were asked for, mixed with Council sessions (§21); at most one working light on the page (D8) |
| A trail that cannot be read (refused, signed out) | the Run status card, as a watcher sees it |

### 20.2 Decisions

| # | Decision | Why |
|---|---|---|
| T1 | Group the trail by part of the question: one row per part with its latest search, its sources behind a disclosure, and its look's sentence; never a log of searches | Tasks run at once and interleave; a log would be noisy to read and to hear, and would bury where each part stands (Miller/Cowan, `CLAUDE.md` §4.2). |
| T2 | The trail is the Run status card's research form (`RunCard`), not a new surface | D8 and D33: one surface and one expressive budget for long work. |
| T3 | No fraction and no total: "Looking into 3 questions" counts the parts set so far | A later round can add parts; "2 of 3" would become "2 of 4", a progress that goes backwards (§4.2, goal gradient). |
| T4 | The working light laps on the plan, each part's look ending, and the writing, never on a search | Searches arrive several a minute; the light means real progress (D8). |
| T5 | Announce each part's look ending and the run's phases; never a search or a source; nothing on arrival | A live region that speaks several times a minute is noise; what changed for the student is a part settling. |
| T6 | Fold the steps once the report is written, and keep them a press away | The steps' job ends when writing starts; the report is the outcome (peak-end). Kept, so the student can see how it was researched. |
| T7 | The report is revealed calmly in the run's place (1.2–4 s, at word ends), then the stored message takes over in the same layout | The backend sends the verified report at once; a reveal reads as the answer arriving, as chat answers do, and the shared layout means no jump. Instant under reduced motion and in a hidden tab. |
| T8 | The stored message is the report: if the words that arrived differ from it, it takes over at once | The backend may publish part of a report (a crash between delivery and publishing); a partial report is never left standing as the whole. |
| T9 | After completion, the folded run sits **above** its report, with its question, for its student only; its place is kept from the first frame, the question included | Above, because it was there while the report arrived (no move at hand-over); with the question, because the run's question is in the thread nowhere else (delivery appends only Eulen's report, never a message of the student's); owner only, because only they may read the trail. The backend names the run and its question on the message for them (`research_run_id`, `research_query`, #196): without the run, a reload would lose the trail; without the question, the place kept before the run is read could not match a question that wraps. |
| T10 | A watching member sees the Run status card with what to expect, never an empty trail | The backend gives them only `research_progress` (#195, decided there: a student's sources may be their own files). |
| T11 | A null sentence is said by the part's `state` alone: neutral ("Looked into.") where the state says nothing more, "Nothing solid yet" only for `open`, a negative only for `unresolved` | The backend withholds the sentence for many reasons, findings kept included (a quotation or figure check, wording about the work, an unfinished task), and a look at the whole question has no state of its own while it may mark parts supported; a negative there would claim what the data does not say (`CLAUDE.md` §6 item 3). |
| T12 | A run is followed (its trail read and its stream opened) only while it works, or while it was already followed here; a stopped or failed run keeps its trail while the conversation stays open, and once it is left or reloaded the run shows as it ended, without its steps | The thread lists only working runs (`research_runs`), and a stopped run has no message to carry it; reading an ended run's trail and stream again on every return would cost requests for steps the student already saw. Recorded rather than patched in the client. |

## 21. Council in the thread (2026-12-15)

At the founder's decision of 2026-12-15 (`12-design-system.md` D40). Supersedes `30-council-and-tasks.md` §5 and §7: Council has no screens of its own; it is a mode of Chat, as Deep research is (§19, §20).

- **Why.** Council took the student out of the conversation to a page of its own, and back again for the answer. A question asked in a conversation should be answered there; and a deliberation that takes minutes needs the same honest, calm progress Deep research shows (§20).
- **How.** Council turned on, the student sends a question and stays in the thread. Its deliberation appears there as the Council trail (`components/CouncilTrail.md`), on the Run status card's surface: one row per view of the question (`components/PerspectiveRow.md`), each resolving to its conclusion in one sentence as it lands; then each view's review of the others attaches under it; then Eulen writes the answer, the views fold into one line ("Weighed 4 views and their reviews."), and the answer is revealed below, in the answer's place, then the thread's stored message takes over without a move. The student's question is the trail's heading, as a research run's is: the session's question is not posted as a message of the student's. Once finished, each view's full take is one disclosure away ("Read the full view").
- **What the backend gives** (eulen-backend #198, D40): a session starts with `POST /v1/threads/{id}/council` (`{question, skills}`; a new chat creates its thread first) and belongs to a thread (`thread_id`); the thread lists those waiting or working (`ThreadDetail.council_sessions`: whose it is and where it stands, never its question, which is its student's alone) and its activity stream carries `council_progress` (the session started or ended) for every member; the session's own stream (`GET /v1/council/sessions/{id}/stream`) carries `council_trail` steps with contiguous positions (`convened` with the views, each an `id` (its take's `position` in the session's read) and a label, `take` with a view's one-sentence conclusion or null, `review` with its note or null, `writing`), then the answer as `delta`s right before `done`; `GET /v1/council/sessions/{id}/trail` for a page opened later; `GET /v1/council/sessions/{id}` for the full takes; and the answer's message names its session and question to its student (`council_session_id`, `council_question`) and is a `council` report, exported as a research report is. There is no reset: each step is written in the transaction that stores its work, so a resumed session never rewinds. All of it to the session's student alone; unknown kinds and fields are ignored. The completion notification leads to the thread.
- **One engine.** The client rule is Deep research's, and its code (`src/features/run-trail`): keep the highest position held; ignore one at or below it; apply the next; on a gap, read the trail again while holding what arrives; read it once more at the end; on `done` the stored message is authoritative; resume is the trail read, then the stream from its start, without `Last-Event-ID`.

### 21.1 States

| State | What the student sees |
|---|---|
| Queued | the trail's card, "Waiting to start", Cancel |
| Starting (running, no step yet) | "Bringing the views together", Step 1 of 3 |
| Views forming | "Forming independent views", Step 1 of 3; four rows, each "Taking shape" until its view lands |
| A view lands | its row shows its conclusion in one sentence, coming in quietly; said once ("The skeptical view is formed.") |
| A view's sentence withheld | "Formed." Nothing invented |
| Reviewing | "Reviewing each other’s views", Step 2 of 3; under each formed view "Reviewing the other views", replaced by "On review" and its note as it lands, or "Reviewed the other views." when withheld |
| Writing | "Writing the answer", Step 3 of 3, the views folded into the summary |
| The answer arriving | revealed in place over 1.2–4 s at word ends; at once when motion is reduced or the tab is hidden |
| Completed | "Finished", folded above the answer; each view's full take behind "Read the full view", read when first opened; the stored message takes over once the thread holds it and the reveal has ended |
| Cancelling / cancelled | Cancel's spinner, then "Stopped", folded, the views kept while the conversation stays open; a view that never formed says "Didn’t take shape."; the summary says "One view formed." or "No view formed." when it stopped that early |
| Failed | "Didn’t finish", folded, the views kept |
| Offline or dropped connection | "Reconnecting. Council goes on meanwhile." under the status; the stream resumes after its last event, and a report-time replay is matched against what is shown (§20 T8) |
| Page reopened mid-session | the trail read, then the stream followed from its start, skipping what the read held |
| Page reopened after completion | above the answer, its session folded (owner only, `council_session_id`); its place kept from the first frame by a placeholder of the same geometry with its question (`council_question`), busy; kept, saying so, if it cannot be read; "The steps of this Council weren’t kept." for a session from before steps were kept |
| A full view that cannot be read | "This view couldn’t be opened." with Try again; "This view wasn’t kept." only when the session, read after it ended, holds no take for it (a read taken while it worked is read again, never trusted) |
| Watched by another member | the Run status card titled by whose it is ("Sara’s question": the question is its student's alone), "Weighing the question" with no step (the backend tells members only that it started and ended), "The answer will appear here when it’s ready.", no Cancel, never an empty trail |
| Reopened mid-session by its student | the question read with the session (`GET /v1/council/sessions/{id}`), its line kept meanwhile, since the thread's list does not carry it |
| A trail that cannot be read (refused, signed out) | the Run status card, as a watcher sees it |
| Old links | `/council` opens a new chat; `/council/<id>` (an older notification, a bookmark) opens the session's thread, or a new chat for a session that has none |

### 21.2 Decisions

| # | Decision | Why |
|---|---|---|
| V1 | Council is a mode of Chat; its screens, its rail entry and the thread menu's "Ask Council about this" are removed | The founder's decision (D40). The menu item led to a page that no longer exists; turning Council on in the thread's composer is the one way in, as Deep research has one. |
| V2 | One row per view, never a log of the views' work | Four views work at once; grouping keeps parallel work calm to read and to hear (§20 T1). |
| V3 | Three honest stages, counted "Step 1 of 3": forming, reviewing, writing | The stages are fixed and known in advance, so a total never goes backwards (unlike research's parts, T3). Review is entered on the first review, or once every convened view has formed, never before the convening says how many views there are. |
| V4 | A withheld sentence is said neutrally ("Formed.", "Reviewed the other views.") | The backend withholds a sentence for reasons of its own; a negative or a guess would claim what the data does not say (`CLAUDE.md` §6 item 3). |
| V5 | Announce each view forming, once and politely; the stage changes are the card's status line; never each review | Four views and four reviews in a minute would be noise; what changes for the student is a view landing and the stage moving on. |
| V6 | The full take is offered only once the session has finished, and read only when first opened | The trail carries one sentence per view; the full takes are read with the session (`GET /v1/council/sessions/{id}`), which is complete only at the end. |
| V7 | Views are named in the interface's words ("The precise view", "The skeptical view"), and by their place where the interface has no words for a label ("View 3") | Never an internal name ("panelist", "agent", "model"); a label the client does not know is never given a guessed meaning. |
| V8 | The engine is Deep research's, shared, not copied (`src/features/run-trail`) | One protocol, tested once, for two jobs; Deep research's behaviour and tests are unchanged. |

