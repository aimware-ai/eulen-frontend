# Chat: design brief

- **Status:** **approved by the founders on 2026-12-06** (§12). Written the same day under their instruction to complete the component library and the Chat screen's design brief before the screen is built (`CLAUDE.md` §4.1).
- **Within:** the accepted direction "Quiet Editorial" (`02-direction.md`), the approved identity (`04-type.md`, `06-color.md`, `16-brand.md`, `17-illustration.md`), the foundations (`05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`, `12-design-system.md`) and the approved workspace architecture (`19-workspace-architecture.md`), whose addresses, state ownership and backend contract this brief does not change except where §11 says so.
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
- **Approachable:** the new chat opens with the approved illustration `start-conversation.svg` and the blueprint's line, "What are we working on?" (§9.8). Errors are text with a next step, never illustration (`17-illustration.md` §1).

## 4. Composition

### 4.1 Columns and thresholds

Thresholds are where the content stops working, in `rem`, read by the frame only (`05-layout.md` §5):

| Space (viewport) | Layout |
|---|---|
| 64 rem and wider | the rail is beside the content (17.5 rem); no bar |
| under 64 rem | a bar (3.5 rem, the same height as the spine's bar and the boot skeleton) with the rail's button at its start, the thread's title, and New chat at its end; the rail opens as a sheet from the inline start |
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
- **The functional layer:** the composer floats at the foot of the conversation on `--elevation-float`, opaque (no blur; `materials-and-depth`: a translucent field over moving text costs legibility); the conversation scrolls in the space above it, so its last message is never covered (`WorkspaceFrame.md`, the dock). Sheets, menus, tooltips and the popovers float on the same one elevation (`05-layout.md` §4).
- **The rail** lies flat, separated from the content by one hairline at its inline end, not by a different ground: structure from hairlines and space, not boxes (`02-direction.md` §6 item 3).
- **The source panel** lies flat beside the conversation with a hairline at its inline start; as a sheet it floats.

### 4.3 Type, color and space

- **Type roles** (`04-type.md`): thread rows and rail items in `body`; the rail's group labels in `footnote`, secondary; the thread title in `headline`; message text and answers in the reading roles; the composer in `body`; tooltips in `footnote`.
- **Color:** neutrals everywhere except evidence and the mark (`02-direction.md` §6 item 1). The current thread and the current surface are shown with the fill (`--color-fill`) and SemiBold text, and `aria-current`; the shape and weight carry it, not color alone. A thread that is answering shows the spinner glyph, not a colored dot.
- **Space:** the rail's rows are 44 px tall at least (`--target-min`), 10 px corners (`--radius-menu-item`), `--space-2` inline padding; groups are separated by `--space-4`; the conversation's column is `--reading-measure` (40 rem) with `--space-4` (narrow) to `--space-6` margins.

## 5. Behavior, by area

### 5.1 The rail

- **Order** (serial position, `CLAUDE.md` §4.2): New chat first; then the surfaces the plan has (Chat, Library, Writer, Dashboard and Council only where the backend's entitlements include them, absent otherwise, never greyed, blueprint §4.6); then the threads; the account last, at the foot.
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
- Under 64 rem, the header is the bar (§4.1), with the title between the rail's button and New chat.

### 5.4 The conversation

- **The Message list** as built (`components/MessageList.md`): opens at the latest, follows a growing answer unless the reader scrolled up, keeps the reader's place as earlier messages load, Jump to latest.
- **Who wrote it:** in a shared thread, each run of messages by one member starts with their avatar and name ("You" for the reader), and an answer names whose turn it answered; in a private thread nothing is shown, since everything is the reader's (`author_user_id`).
- **Editing** happens in place: Edit turns the student's bubble into a growing field with Cancel and Send; Send forks (the new branch becomes the shown one); while an answer runs it offers the same After-this-answer or Now choice as the composer. Escape cancels; focus returns to Edit.
- **Versions:** "2 / 3" with arrows on any message with visible siblings; the arrows show the other branch for this reader only (W5).
- **Waiting messages:** a message waiting in the queue shows in place at the end of the conversation, quieter (secondary text), with "Waiting" and its place ("2nd in line") in the interface's digits; its author can Reword it in place (`PATCH /v1/turn-requests/{id}`) or Withdraw it; another member's waiting message is read-only (§11).
- **Reasoning:** when an answer carries its thinking (`reasoning_content`, sent to the turn's author only), a disclosure above the answer: "Thinking" with the pending shimmer while it streams, then "Show thinking", closed by default; opened, the reasoning in the secondary color at the reading body size, each paragraph in its own direction. Its state is the reader's and is not stored.
- **Skills:** a line under a message when skills applied (`MessageResponse.skills`, named by `GET /v1/skills`): on the student's message, the chips they chose; on an answer, "Skills: APA 7" (the names joined in the interface's list format). The line is plain text with the skill's icon; it is information, not a control.
- **Deep research suggested:** when a turn's stream reports `deep_research_suggested`, a quiet suggestion under the answer: "This looks like it needs more than a quick answer: a few minutes of deeper research across more sources." with "Go deeper" and "Not now". The answer continues regardless (the backend keeps answering); "Go deeper" opens the confirmation (§5.5); "Not now" removes the suggestion. It never fires on Idle (the backend's rule).
- **Deep research runs** show as the Run status card in the thread, and the report arrives as an answer (`DeepResearchResponse.message_id`), drawn by the Answer.
- **Deleting** (D35): Delete under a student's message hides it with Eulen's answers to it, at once, for everyone in the thread, and a toast offers Undo ("Message deleted", `POST /v1/messages/{id}/restore`). It is offered to the message's author and to whoever moderates the thread (its creator, a study group's owner), and not while an answer of the thread runs. What follows the exchange takes its place (W8).
- **Exporting a report** (C16, amended 2026-12-07): a report (`MessageResponse.report`: a deep research write-up, or a task's result posted to the thread) carries Export in its actions, a menu of "Word document (.docx)" and "PDF (.pdf)". While the file is made the button shows its spinner and keeps focus; the workspace follows the file even if the student scrolls or opens another thread, then hands it to the browser's downloads (`success`, subtle). A file that could not be made, or has expired, says so in a failure toast with Try again. An ordinary answer has no Export.

### 5.5 The composer and its controls

The Composer as built (`components/Composer.md`), with the controls the blueprint puts beside it in its bar, in this order after Attach:

- **Thinking** (reasoning): a ghost button naming the current level, opening a menu "How much should Eulen think first?" with the levels the backend publishes (`ReasoningResponse.levels`, in its order). A level outside `capabilities.reasoning_levels` is shown locked: a lock icon and "Not in your plan" on the row, not choosable, its reason in its description, and the menu ends with "See plans". The words for the configured levels (`none`, `low`, `high`, `max`) are in §10; a level with no words yet shows the backend's identifier rather than a guessed name.
- **Deep research:** a ghost button with the telescope icon and its name. On a plan that has it, it opens the confirmation that names the cost: "Deep research pulls from more sources and takes a few minutes. It uses your deep research allowance for this window." with "Start" and "Never mind" (blueprint §6.3). On a plan without it (the backend's `deep_research` entitlement, never a client list of plans) it is shown locked; pressing it opens a small popover: "Deep research isn’t part of your plan. See which plans include it." with "See plans".
- **Skills:** a ghost button "Skills" opening a menu with one group per category (`SkillLibraryResponse`), each skill with its description, and "None" first in each group: one per category, as the backend requires. Chosen skills show as removable chips above the field, beside the scope chip. The slash command (`/apa`) opens the same choice as a list under the field while typing; and when `POST /v1/skills/match` suggests one for what is typed, a quiet suggestion line above the field offers it ("Use APA 7 for this message?" with "Use" and a close button).
- **Narrowing to a source:** typing `@` opens a list of what the turn can be narrowed to (this thread's ready files, then the student's Library items matching what is typed, since the Library was built on 2026-12-08: `26-library.md` §4.6), and choosing one sets the scope chip (blueprint §6.7). The paperclip's menu is not overloaded with it.
- **The two lists** (`/` and `@`) are one component: a list box under the field, the field keeping focus (`aria-activedescendant`), the sliding highlight on its rows, Enter or Tab to choose, Escape to close, nothing chosen on its own.
- **Usage:** within the allowance nothing is shown. Near (the backend's `near` on a window, §11): a quiet line under the composer, "You've used most of your messages for now." or "…of your web searches for now." Out: the Composer's block with the reset and the backend's offer (§5.6). Never a countdown or a pressure line (`CLAUDE.md` §6 item 3).
- **Under 30 rem** the controls keep their icons and lose their visible words (their names stay as accessible names and tooltips), so the bar fits one line at 320 px; nothing is moved behind a menu (`05-layout.md` §1 item 5).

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
| The rail's and lists' highlight | the sliding highlight (`09-motion.md` §4.10) | as specified there |
| A disclosure opens | its height on `motion.resize`, its content fades in (`motion.feedback`) | instant |
| A row's title becomes a field (rename) | change in place, no motion | — |
| The status line, the thinking label | the pending shimmer and the text morph, as `Message.md` | still words |
| A thread moves to the top of the list | none: the list re-renders in its new order; a moving row in a virtualized list would carry the eye away from the conversation | — |
| The composer's suggestion line, the usage hint | fade in (`motion.feedback`) | instant |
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
| New chat, idle | the illustration (`start-conversation.svg`, decorative) and "What are we working on?" (`title-2`) above the composer, centered in the column; gone once the first message is sent |
| Thread, loading | header and composer at once; three placeholder messages in the column; the draft typeable |
| Thread, not available | a state message: "This conversation isn't available" and why, in the backend's terms, with "New chat"; no illustration |
| Thread, failed to load | a state message: "Couldn't open this conversation", "Try again", the reference; no illustration |
| A shared copy (`snapshot_of_thread_id`) | a Banner (information) above the conversation: "You no longer have access to the shared conversation. This is your copy, as it was on 3 December." |
| Answer grounded in nothing | the answer's own plain sentence (the backend's), no sources list |
| Large text and narrow space | 320 px at 200% and 390 px at 300% without horizontal scroll (`05-layout.md` §8); controls lose words, never places |

## 10. Words

Every string exists in English and Arabic, whole messages with named placeholders (`CLAUDE.md` §5), in the voice of `ux-writing` and `EULEN_VOICE.md`. The main ones:

| Key purpose | English | Arabic |
|---|---|---|
| New chat's line | What are we working on? | على ماذا نعمل؟ |
| Rail button / sheet name | Conversations | المحادثات |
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
| Show thinking | Show thinking / Hide thinking | عرض التفكير / إخفاء التفكير |
| Skills on a message | Skills: {skills} | المهارات: {skills} |
| Near a limit | You've used most of your messages for now. | استخدمتَ معظم رسائلك المتاحة حاليًا. |

Plan names (Idle, Plus, Pro, Max) are never translated (`CLAUDE.md` §1), and no copy lists which plans include a capability: that is the backend's to say (`CLAUDE.md` §1.1), on the plans surface. Each component's spec lists its full set of keys.

## 11. Decisions

Made by the lead on 2026-12-06 under the founders' instruction of that day to resolve every decision this work needs; open to the founders' review like any lead decision.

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
| D5 | Searching threads | not in the Chat launch: the most-recent-activity order (W3) and the date groups are the way back; search is designed once, across threads and the Library, in the Library's brief | `GET /v1/threads` has no search; a search over only the loaded pages would claim to search what it has not. Doc 19 §2's "find one" is served by the order until then. |
| Q1 | "Send now instead" on a waiting message (doc 19 §2) | not offered: Reword and Withdraw only | `PATCH /v1/turn-requests/{id}` takes `content` only. Withdrawing and resending in steer mode would lose the message's place if either call failed: a client-side patch over a missing operation (`CLAUDE.md` §1.1). |
| R1 | The Thinking control's form | a menu from a ghost button in the composer's bar, on the Dropdown's surface and highlight; the "Gooey" indicator seeded in `02-direction.md` §8 is not adopted | The bar must fit 320 px with five controls; a segmented control of up to four levels would not. The expressive budget belongs to genuine work (L5). |
| R2 | Words for reasoning levels | words for the configured set (`none`, `low`, `high`, `max`); a level without words shows its identifier | The backend publishes the levels and says a client renders exactly those; inventing a name for an unknown level would claim a meaning it may not have. |
| U1 | When the usage hint appears | when the backend reports `near` on a window; `eulen-backend` gains that field (§13) | The three-quarters line is a backend rule (blueprint §10.3); a client threshold would reimplement it (`CLAUDE.md` §1.1). |
| A1 | Author lines | only in shared threads; a run of consecutive messages by one member shows the name once | In a private thread every message is the reader's, so a name would be noise (Occam). |
| K1 | Keyboard accelerators | none at launch beyond the platform's (Tab, arrows, Enter, Escape) and the composer's Enter | Accelerators are additive (`CLAUDE.md` §4.3); none is needed to use the screen, and each would need a discoverable home. |

**`system_note` messages** (raised with the founders at the build, 2026-12-06): `eulen-backend` defines the role but writes none (checked 2026-12-07: no code creates one; the context-change acknowledgement reaches the client as the `profile.context_changed` signal of `PATCH /v1/me/profile`, not as a message). The thread draws none, and needs no design until the backend writes one.

**Not in this brief, by design:** the onboarding nudge the stream sends when a student has no course context (`course_context_missing`) belongs to the onboarding brief, which designs where it leads; memory references inline belong to the memory panel's brief; where "See plans" and "Add credits" lead belongs to the plans brief (the controls take the action from the screen).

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
