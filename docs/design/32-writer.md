# The Writer: design brief

- **Status:** written and built on 2026-12-10 under the founders' instruction to design, build and deliver the Writer in this session, which stands in for the approval `CLAUDE.md` §4.1 requires (named once, here). Its decisions B1–B12 (§12) and B13–B17 (§14.5) and the architecture's W1–W16 (`31-writer-architecture.md`, "A §n") were lead decisions, approved by the founders 2026-12-14 (D37).
- **Inherits:** `01-brief.md` (calm, trustworthy, approachable; the Writer is a long-reading surface), `02-direction.md` ("Quiet Editorial": ink on paper, hairlines and spacing group, one accent reserved for Eulen; no character in the Writer, §6.4), `04-type.md` (the reading roles), `05-layout.md`, `06-color.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`, the component specs in `components/`.

## 1. Why, how, what

- **Why.** A student with an essay due needs help getting words on the page "without it being someone else's work" and is afraid of "looking like they didn't do it themselves" (blueprint §2.1). Every chat assistant answers by writing the essay. That helps once and costs the student the thing the essay was for, and it leaves them unable to say which words are theirs.
- **How.** The student writes; Eulen suggests. A suggestion arrives the way an editor's or a tutor's marked-up draft does: every change visible in place, struck through and underlined, accepted or rejected one by one. Nothing reaches the document until the student decides, and the history says, for every change, whether the student made it or accepted it from Eulen, and what they asked for. Ownership is visible, not asserted.
- **What.** The documents (§4.1), a document (§4.2), asking Eulen (§4.3), reviewing a suggestion (§4.4), the history (§4.5), saving (§4.6), behavior (§5), components (§6), motion (§7), sound (§8), states and words (§9–§10), direction (§11), decisions (§12), accessibility (§13), the spreadsheet and the slides (§14).

## 2. People and moments

| Moment | What the student needs |
|---|---|
| Starting an assignment | a blank page in one step, nothing to set up |
| Mid-paragraph, stuck | to ask about *this* paragraph without leaving it, and see what Eulen would change |
| Reading Eulen's suggestion | to keep the better sentence and refuse the one that isn't theirs |
| The night before it's due | to trust that every word is saved, even on a bad connection |
| After a bad edit | to go back to how it was an hour ago |
| Writing in Arabic with English terms | each paragraph reading in its own direction, terms intact |
| Handing it in | a Word or PDF file, on any plan |

## 3. Emotion, applied

**Calm:** the page is paper and ink; the toolbar and the status stay quiet until needed. **Trustworthy:** "Saved" is only said when the backend has it; Eulen's changes are always marked as Eulen's. **Approachable:** asking is one sentence in the student's own words; a rejected suggestion costs nothing.

Borrowed, where it serves: from **legal drafting**, the redline (every change visible, accepted or rejected change by change, nothing slipped in); from **version control**, append-only history where restoring is itself a new version and a conflict never loses either side; from **publishing**, the copy-editor's margin: the author keeps the pen.

## 4. Composition

### 4.1 The documents (`/writer`)

Bar heading "Writer". **New document** (primary, ink) at the top. The documents as rows (hairlines, 02-direction §6.3): the title (the row's link), then "Document · Edited {when}". Each row's ⋯ menu (named "More for {title}"), beside the link and never inside it: **Download**, a submenu of the formats of the document's kind (the same as the document's own Download, §4.2 and §14), and Delete document. A download from the list is of the document as it was last saved. More than one page: "Show more".

Since 2026-12-23:

- **Finding one:** a search over titles and text (`?q=`, 300 ms after typing rests, Escape or its Clear button clears it) and, where the person has courses, a **Course** filter (`?course=`). Nothing found says so ("No documents match") with **Show every document**. A document started while a course is shown is filed under it.
- **The row's menu** also has **Ask about this** (a new chat reading the document), **Make flashcards or a quiz** (`/cards/new?from=document`), **Make a copy** (the toast's **Open** goes to it) and its course (`46-courses.md` §4.3.1). The open document's ⋯ has the same, each saving first.
- **Recently deleted** lists the last 100 deleted, each with **Bring back**: the way back once the Undo has gone. Its button stands at the end of the row, so it does not move as the search and the course filter arrive.

### 4.2 A document (`/writer/$documentId`)

> **Layout superseded on 2026-12-16** by `37-writer-document-workspace.md` (approved): the title, the status and the actions are in the workspace's bar; the toolbar is one row with the text style as a menu; the text is a page on a desk that fits the window; the panels are at the two sides and a strip is under the page. What follows records the earlier layout; what a document does and says is unchanged.


In the Writer, the list and a document alike, the workspace's rail starts collapsed whatever the student keeps elsewhere, so the page has the room; it is a hover or a press away (`components/WorkspaceFrame.md`, "The rail, collapsed").

- The title as the page's heading, with **Rename** (pencil) beside it.
- One row: the save status ("Saved" / "Saving…") at its start; at its end **Ask Eulen** (the Accent button: the one action that carries Eulen, D25), **History**, **Download** (Word, PDF), and ⋯ (Delete document).
- The formatting toolbar, sticky above the text: Paragraph, Heading 1–3; Bold, Italic, Link; Bulleted list, Numbered list; Undo, Redo.
- The text in the reading measure (40 rem), reading roles, generous leading.
- A panel (Ask Eulen, History) beside the text where the page is at least 56 rem wide, above it where narrower.

### 4.3 Asking Eulen

Panel heading "Ask Eulen for a change". **What should change?** (a growing textarea; hint: "For example, “Make this paragraph clearer” or “Add a short conclusion”. You'll see the suggestion before anything changes."). **Change**: "This part: “{first words…}”" (the block the cursor is in) or "The whole document". **Ask** (Accent) and Close. While drafting: the Ask button is busy ("Drafting…"), a status line says "Eulen is drafting a suggestion. Editing is paused so the suggestion fits what you wrote.", and the text is read-only.

On a plan without suggestions the panel says "Not in your plan", "Asking Eulen to suggest changes to a document isn't part of your plan. You can keep writing here on any plan.", **See plans**.

### 4.4 Reviewing a suggestion

The editor gives way to the review in the same column: heading "Eulen's suggestion", "You asked: “…”", "{n} changes left to decide", and **Reject all**, **Accept all**, **Finish review** (primary, enabled once every change is decided). The document reads through, unchanged blocks as they are; each change is a group headed "Change {n} of {total}" with **Reject** and **Accept**, and below, the change: removed text struck through on a wash, added text underlined on a wash; a paragraph rewritten in place shows only the words that changed. A decided change shows its result and "Accepted" (✓) or "Rejected" (✗); either can be changed until Finish. After Finish: "Suggestion applied" with **Undo**, or "Suggestion rejected".

### 4.5 History

The panel lists entries, newest first: "Your edits", "Eulen's change" (with "You asked: “…”"), "A version restored", "Created", each with its date and time; the newest is "Current version". The main column shows the chosen entry's changes as tracked changes, or the first version whole, with **Restore this version**. "Close history" returns to the text.

### 4.6 Saving

The status says "Saving…" then "Saved". When the student is needed, a banner under the header: offline ("Offline. Your changes are kept in this tab and saved when you're back online." with **Try now**); refused (the reason in words, with **Try now**); conflict ("This document was changed somewhere else" / "Choose which version to keep. Nothing is lost: both stay in the document's history." with **Use the other version** and **Keep my version**).

### 4.7 From and to Chat

- **Save to Writer** (2026-12-22), under a finished answer: the backend makes a document of it (`POST /v1/documents/from-message`), with its formulas, diagrams and sources, named by its first heading or the conversation. The button is busy meanwhile, so one press makes one document; the toast's **Open** goes to it.
- **As a source:** a document can be chosen for a message in the composer's Sources or with `@` (`20-chat.md` §18.1). Eulen reads it as it is when the message is sent.

### 4.8 Feedback (2026-12-23)

**Feedback**, beside Ask Eulen, opens its own panel for a document, a spreadsheet or slides. It never changes a word: what Eulen says is beside the text, and the student does the writing.

- **Asking:** **Instructions** (optional, pasted) and a **Rubric** (optional, a file or passage chosen from the Library), then **Get feedback**. Everything is saved first. The student can go on writing while Eulen reads, and close the panel: a toast says when the answer is ready, or that it did not arrive, and it is there when they return. After signing out, nothing is said.
- **While it is being written** (2026-12-31): a reading commonly takes half a minute, and longer for a long document, so the app waits for it and never reports its own request as a refusal. Where the answer is not there yet, or something else of the student's has to finish first, the panel says it isn't ready and will appear by itself, and asks again under the same key, so nothing is paid for twice. After ten minutes it says so and offers to ask again. A suggestion (§4.3) waits the same way; as editing is paused meanwhile, **Stop waiting** gives the document back, and asking the same again is handed the suggestion once it is made. Feedback asked for belongs to the document, not to the panel: closing the panel, applying a suggestion or leaving and coming back keeps it on its way. The history is closed while a suggestion is awaited, so its panel, and the way to stop, stay in reach.
- **What comes back:** a short overall reading, then each criterion on its own: its name (the rubric's own words where there is one), a level in words (Beginning, Developing, Good, Strong), what works, what to improve, and a **next step**. "Levels are guidance from Eulen, not a mark." is always under them.
- **Evidence:** each criterion quotes the student's own sentences, checked by the backend to be in the document. **Show in document** selects the words where they stand and brings them to the middle of the view, past the panel where that is above the page; in a spreadsheet it goes to the cell, and in a deck to the slide and the title, point or speaker notes that hold them, scrolled to them where the notes are long; a wide table is moved sideways too; words edited away since say so and offer nothing to press.
- **After editing:** asked again with the same instructions and rubric, each criterion says what it **was** and what changed **since last time**. Feedback on an earlier version says the document has changed since. Earlier feedback stays, chosen by its date.

Ask Eulen's panel has **Write from your Library** (closed until opened): up to ten items a suggestion may draw on, cited where it uses them.

### 4.9 What a document holds besides text (2026-12-23)

**Insert** in the toolbar: a table, a formula, code, a citation, a bibliography.

- **A table** is edited in place: Tab and Shift+Tab go from cell to cell, and its menu adds and deletes rows and columns, makes the first row a heading, or deletes it. Past the size a document can hold, it says so.
- **A formula** is written as LaTeX in a small dialog with what it will look like under it, in a line or on its own. Pressing one opens it again.
- **Code** keeps its spacing and reads left to right in either language.

### 4.10 References in a document (2026-12-23)

- **Cite a reference** searches the references in the student's Library and puts the chosen one where the cursor is, in the document's **citation style**; or only lists it, for something read and not cited.
- **The bibliography** lists what the document cites, in that style's order and form, and rewrites itself as citations are added, moved or removed. Changing the style rewrites the citations and the list. Eulen formats them by rule from what the Library holds, so a wrong detail is put right in the Library (`26-library.md` §4.3).
- A reference that has left the Library keeps the words last written for it.

## 5. Behavior

- **Nothing is applied without a decision** (A W2). A suggestion left open is still there on return (A §8.4).
- **Every action that needs the backend to hold what the student sees saves first** (asking, history, restore, download).
- **Keyboard:** Ctrl/⌘+B, I, K (link), Shift+Ctrl/⌘+8 and 7 (lists), Ctrl/⌘+Z and Shift+Ctrl/⌘+Z, Ctrl/⌘+S (save now), by physical key so they are the same on an Arabic keyboard; Ctrl/⌘+Enter asks from the panel. The toolbar is one tab stop with arrow keys between its controls; Tab leaves the text (no keyboard trap).
- **Enter** at a heading's end starts a paragraph; in an empty list item, ends the list; **Backspace** at a list item's start takes it out of the list.
- **Links** are edited in a small dialog ("Web address", "Starts with https://, http:// or mailto:"), with Remove link and Open link.
- **Delete** is immediate, with Undo (A W6).

## 6. The components this needs

Existing: Button family (Accent for Ask Eulen), IconButton, Dropdown, Modal (link), Input, Textarea, Radio, Banner, StateMessage, Placeholder, Toast, Tooltip, InlineRename, ReferenceId, Spinner. New, inside `src/features/writer/`: the toolbar, the editor's elements and the tracked-changes view. None is general enough yet to join `src/components/` (`12-design-system.md` admission: a second consumer). The history list is the Timeline (`components/Timeline.md`), admitted to the library on 2026-12-13.

## 7. Motion

Purpose test (09-motion): nothing here moves for decoration. The status and banners appear without motion; the review replaces the editor in place, instantly (the student's eye is on the text, and a transition would only delay it); toasts, menus and the history's Timeline keep their own motion (its sliding highlight and color changes, `components/Timeline.md` §Motion), and their reduced forms.

## 8. Sound

By job (15-sound §4), through the shared components only: menus and the dialog open and close, a version chosen in the history (`select`, subtle, `components/Timeline.md` §Sound), a toast's outcome (success for applied, restored and downloaded; error for a failure). No sound while typing or saving: saving is continuous and silent by design.

## 9. States and their words

| Where | State | English | Arabic |
|---|---|---|---|
| List | empty | No documents yet / Write an essay, a report or your notes here. When you ask, Eulen suggests changes, and nothing changes until you accept them. | لا توجد مستندات بعد / اكتب هنا مقالًا أو تقريرًا أو ملاحظاتك. وعندما تطلب، يقترح Eulen تعديلات، ولا يتغيّر شيء حتى تقبلها. |
| | failed / offline | We couldn't load your documents / Try again; You're offline. This list may not be up to date. | تعذّر تحميل مستنداتك / حاول مرة أخرى؛ أنت غير متصل. قد لا تكون هذه القائمة محدَّثة. |
| | row | Document · Edited {when} | مستند · عُدِّل {when} |
| | new | New document; Untitled document; We couldn't start a document. | مستند جديد؛ مستند بلا عنوان؛ تعذّر بدء مستند. |
| | delete | “{title}” deleted / Undo / Bringing it back… / “{title}” is back | حُذف «{title}» / تراجع / جارٍ إعادته… / عاد «{title}» |
| Document | missing | This document isn't here / It may have been deleted. / Back to Writer | هذا المستند غير موجود / ربما حُذف. / العودة إلى الكتابة |
| | not editable | This document can't be edited here / Spreadsheets and slides can't be edited in Writer yet. You can download this one to open it elsewhere. | لا يمكن تحرير هذا المستند هنا / لا يمكن تحرير جداول البيانات والشرائح في الكتابة بعد. يمكنك تنزيل هذا الملف لفتحه في مكان آخر. |
| Saving | status | Saved; Saving… | محفوظ؛ جارٍ الحفظ… |
| | offline | Offline. Your changes are kept in this tab and saved when you're back online. / Try now | غير متصل. تغييراتك محتفَظ بها في هذه النافذة، وتُحفظ عند عودة الاتصال. / حاول الآن |
| | refused | A heading is longer than 500 characters. Shorten it, or make it a paragraph. (and the other reasons, A §7.5) | أحد العناوين أطول من ٥٠٠ حرف. اختصره، أو اجعله فقرة. |
| | conflict | This document was changed somewhere else / Choose which version to keep. Nothing is lost: both stay in the document's history. / Keep my version / Use the other version | تغيّر هذا المستند في مكان آخر / اختر النسخة التي تريد الاحتفاظ بها. لن يضيع شيء: تبقى النسختان في سجلّ المستند. / احتفظ بنسختي / استخدم النسخة الأخرى |
| Ask | panel | Ask Eulen for a change / What should change? / This part: “{start}” / The whole document / Ask / Drafting… | اطلب من Eulen تعديلًا / ما الذي ينبغي تغييره؟ / هذا الجزء: «{start}» / المستند كله / اطلب / جارٍ الصياغة… |
| | locked | Not in your plan / Asking Eulen to suggest changes to a document isn't part of your plan. You can keep writing here on any plan. / See plans | ليس ضمن خطتك / طلب اقتراحات من Eulen لتعديل مستند ليس ضمن خطتك. ويمكنك مواصلة الكتابة هنا على أي خطة. / عرض الخطط |
| | refused | the backend's words + See plan and usage; Eulen couldn't suggest this change. Try asking in other words, or for a smaller part. | كلمات الخادم + عرض الخطة والاستخدام؛ تعذّر على Eulen اقتراح هذا التعديل. جرّب صياغة أخرى، أو اطلبه لجزء أصغر. |
| Review | | Eulen's suggestion / You asked: “{instruction}” / {count} changes left to decide / Change {n} of {total} / Accept / Reject / Accept all / Reject all / Finish review / Applying… / Suggestion applied / Suggestion rejected / Eulen suggested no changes to this part. | اقتراح Eulen / طلبت: «{instruction}» / بقي {count} تغيير لتقرّرها / التغيير {n} من {total} / اقبل / ارفض / اقبل الكل / ارفض الكل / أنهِ المراجعة / جارٍ التطبيق… / طُبّق الاقتراح / رُفض الاقتراح / لم يقترح Eulen أي تغيير على هذا الجزء. |
| | stale | This suggestion was made for an earlier version / The document has changed since. Discard it, and ask again if you still want the change. / Discard | أُعدّ هذا الاقتراح لنسخة سابقة / تغيّر المستند منذ ذلك الحين. تجاهَله، واطلب مجددًا إن كنت ما زلت تريد التعديل. / تجاهَل |
| History | | Version history / Your edits / Eulen's change / A version restored / Created / Current version / Restore this version / Version restored / No changes to the text in this version. / The document as it was first saved. | سجلّ النسخ / تعديلاتك / تعديل Eulen / استعادة نسخة / الإنشاء / النسخة الحالية / استعد هذه النسخة / استُعيدت النسخة / لا تغييرات في النص في هذه النسخة. / المستند كما حُفظ أول مرة. |
| Finding | | Search your documents / No documents match / Show every document / Recently deleted / Bring back | ابحث في مستنداتك (والبقية في `messages-documents.ts`) |
| Feedback | | Feedback / Get feedback / Get feedback again / Was {level} / Same as last time / Since last time / Next step / Show in document / These words aren't in the document anymore. / Levels are guidance from Eulen, not a mark. | الملاحظات / اطلب الملاحظات / اطلب الملاحظات من جديد / كان: {level} / كما كان في المرة السابقة / منذ المرة السابقة / الخطوة التالية / اعرضه في المستند (والبقية في `messages-feedback.ts`) |
| Ask, Feedback | not ready yet | Your feedback isn't ready yet. It will appear here by itself, and you can keep writing. / Your suggestion isn't ready yet. It will appear by itself. Editing stays paused so it fits what you wrote. / Stop waiting | ملاحظاتك ليست جاهزة بعد. ستظهر هنا من تلقاء نفسها، ويمكنك مواصلة الكتابة. / اقتراحك ليس جاهزًا بعد. سيظهر من تلقاء نفسه، ويبقى التحرير متوقفًا مؤقتًا ليتوافق مع ما كتبت. / توقّف عن الانتظار |
| Feedback | arrived while elsewhere | Your feedback on {title} is ready | ملاحظاتك على {title} جاهزة |
| Feedback | failed while the panel is closed | Your feedback on {title} didn't arrive / Open Feedback in the document to see why and to ask again. | لم تصل ملاحظاتك على {title} / افتح الملاحظات في المستند لتعرف السبب وتطلبها من جديد. |
| Download | | Download / Word document (.docx) / PDF / Preparing your file… / Your file is ready / We couldn't prepare this file. | تنزيل / مستند Word ‏(.docx) / PDF / جارٍ تجهيز ملفك… / ملفك جاهز / تعذّر تجهيز هذا الملف. |

Every count uses ICU plural rules (Arabic's six forms); dates and times are `Intl`-formatted in the student's time zone with Arabic-Indic digits in Arabic. The catalog (`src/features/writer/messages.ts`) is the source of truth; this table is its summary.

## 10. Words: one term per thing

**Document** (مستند); **Writer** (الكتابة) for the surface; **suggestion** (اقتراح) for what Eulen offers, never "draft" or "rewrite" in the interface (a draft is the student's); **change** (تغيير) for one part of a suggestion; **accept / reject** (اقبل / ارفض); **feedback** (ملاحظات) for what Eulen says about the work without changing it, never "review", which is what the student does to a suggestion; **version** (نسخة) for a point in the history; **restore** (استعادة); **saved** (محفوظ) only when the backend has it; **kept in this tab** (محتفَظ بها في هذه النافذة) when only the tab does. No word names a model, a provider or how a suggestion is made (`CLAUDE.md` §6.1).

## 11. Direction and mixed text

Each block resolves its own direction and its script's reading sizes; the interface around it mirrors (the toolbar's order, the panel's side, the change bar on the inline start). List, Undo and Redo icons mirror; Bold, Italic, Link, headings and ✓/✗ do not. A title inside a sentence is isolated (`⁨…⁩`). Arabic is never letter-spaced or slanted; Arabic headings use the Arabic reading heading sizes.

## 12. Decisions (design)

| # | Decision | Choice | Why |
|---|---|---|---|
| B1 | The surface's name | "Writer" / "الكتابة" | The blueprint's name; "الكتابة" (writing) is the word an Arabic student uses for the activity, where a literal "الكاتب" (the writer) would name a person. |
| B2 | Rows, not cards | Rows with hairlines | 02-direction §6.3; titles of any length in two languages. |
| B3 | Eulen's action | "Ask Eulen", the Accent button | The one action that carries Eulen (D25); worded as a request the student makes. |
| B4 | The word "suggestion" | Never "draft" or "rewrite" in the interface | The student owns the draft; Eulen only suggests. |
| B5 | Tracked changes | Struck through / underlined on a wash, said in words | The redline convention; meaning by line and words, not color alone. |
| B6 | Review in place | The review replaces the editor in the same column | The text stays where the student was reading. |
| B7 | Save status | Quiet line; banners only when the student is needed | Calm; no announcement every few seconds. |
| B8 | No Save button | Ctrl/⌘+S saves now, for the habit | Nothing to forget; the habit still works. |
| B9 | Toolbar scope | The model's formatting only | Nothing offered that would not be saved. |
| B10 | No character | Even when empty | 02-direction §6.4 lists the Writer among the places without the character. Kept on 2026-12-18, when every other page's empty view was made to carry it (`17-character.md` E6): the founders chose the Writer as the one exception. |
| B11 | Italic | Inter's drawn italic for English; Arabic upright | No synthetic italics (`CLAUDE.md` §5); Arabic has no italic. |
| B12 | Icons for history entries | The student's pen, a speech mark for Eulen's change, undo, the clock | No sparkles or AI clichés (02-direction §7.3). |
| B13 | Feedback apart from Ask Eulen | Its own button and panel (2026-12-23) | One changes the text and one never does; a student who wants to do the work themselves must not have to wonder which this is. |
| B14 | Levels in words | Four words, never a number or a grade | Eulen does not mark; a number would be read as the mark the lecturer will give. |

## 13. Accessibility

- The editor is a labeled multi-line textbox ("Document text"); headings, lists and links keep their semantics inside it; the toolbar is an ARIA toolbar with pressed states and `aria-keyshortcuts`; Tab moves past it and out of the text.
- Each change in a review is a `fieldset` named "Change {n} of {total}"; added and removed text is `ins`/`del` with "Added"/"Removed" said; decisions are pressed buttons with ✓/✗ and words.
- The save status is quiet; offline, refusal and conflict banners are announced once. The Ask panel's field takes focus when it opens; closing returns focus to the text. When feedback arrives, focus goes to its panel's heading; a student who is working elsewhere by then, or has closed the panel, keeps their place and is told by a toast.
- Targets at least 44 px; the panel moves above the text below 56 rem and everything reflows at 320 px and 200% text.
- Forced colors: tracked changes keep their lines in `CanvasText`, the current history entry and pressed toolbar controls an outline in `Highlight`.

## 14. The spreadsheet and the slides

The second and third sub-editors (`31-writer-architecture.md` §17), inside the same page: the title and Rename, the save status, Ask Eulen, History, Download and ⋯ are the document's, and so are the banners, the review, the history and every word of §9 about them. Only the editing surface differs.

### 14.1 The documents

Beside **New document** (primary), **New spreadsheet** and **New slides** (outline buttons). On a plan whose `writer` is `document`, each carries a lock, and its name says so ("New spreadsheet, not in your plan"); choosing it opens a small popover in place (`components/Popover.md`): "Not in your plan" / "Spreadsheets and slides aren’t part of your plan. You can write documents on any plan." / **See plans** (C9). A row says "Spreadsheet · Edited {when}" or "Slides · Edited {when}". A spreadsheet or deck the plan can no longer edit opens read-only, under a banner: "Not in your plan. Editing spreadsheets isn’t part of your plan. You can still read this one, see its history and download it." with **See plans**.

### 14.2 A spreadsheet

> **Layout superseded on 2026-12-16** by `37-writer-document-workspace.md` §12.1: the bar is the workspace's toolbar row on one line, the grid fills the workspace, the sheets and the formula's note are in the strip. Cells, formulas, words and behavior are unchanged.


- **The bar** above the grid: the active cell's address (`B4`, or the range `B2:D9`), left to right; the cell's content in a field at full width ("Content of cell B4"), a formula always as written; under it, for a formula that gives an error, what went wrong ("This formula, or a cell it uses, divides by zero."), and for one not calculated here, "This formula isn’t calculated here. It’s calculated when the file is opened in a spreadsheet app." (A W30); Undo and Redo.
- **The grid:** column letters across the top, row numbers down the start, both sticky; cells 2.75 rem tall (the 44 px target floor) and 7.5 rem wide; numbers and booleans at the cell's end, text at its start. **Every number in a cell, typed or calculated, is in the interface's digits** (A W38, founder decision, 2026-12-11): Arabic-Indic in Arabic; the bar and editing keep the number as it was typed. **A formula's cell shows its result** (A W33): a number or a date in the interface's digits and at the end, text the formula builds in its own direction at the start, TRUE or FALSE at the end, and an error as its code (`#DIV/0!`), left to right, centred, in the failure tone, said as "Formula error #DIV/0!: This formula, or a cell it uses, divides by zero."; a result is said as "Formula result: 91.5". A formula not calculated here, or before the engine has arrived, is shown as written in its own style and said as "Formula". The active cell has a ring; a selection a wash and a ring, never colour alone. The grid mirrors in Arabic: column A at the inline start.
- **The sheets** under the grid: each a button with its name, the chosen one marked by a top line and weight; **Add sheet**; the chosen sheet's ⋯ menu: Rename sheet, Delete sheet (with Undo; not offered for the last sheet). A refused name is said in place: "A sheet name can have up to 31 characters, none of [ ] : * ? / \, no apostrophe at the start or end, and can’t be “History”." or "Another sheet is already called “{name}”. Choose another name."
- **Asking:** "The selected cells, B2:D9, on “{name}”" or "The whole spreadsheet"; a selection over 400 cells: "Your selection has more than 400 cells. Select fewer to change only them."
- **Reviewing and history:** per sheet, a table of the changed cells, "Cell / Before / After", before struck through and after underlined, each said; "New sheet “X”", "Sheet “X” removed"; unchanged cells counted, not drawn ("12 unchanged cells"); at most 200 rows a table, then "And {count} more cells".

### 14.3 Slides

> **Layout superseded on 2026-12-16** by `37-writer-document-workspace.md` §12.2: the slides' list is the panel at the inline start, the slide is paper on the desk fitted to the window, its place is said in the strip, and Add slide is in the toolbar. Fields, words and behavior are unchanged.


- **The outline** on the inline start (above the slide below 56 rem of the editor's own width): each slide's number (interface digits) and title, or "Untitled slide"; the current one marked; one tab stop, arrow keys, Home and End between slides. **Add slide** after the current one. The current slide's ⋯ menu: Move up, Move down, Delete slide (with Undo).
- **The slide**, 16:9 on paper with a hairline: the title ("Slide title" as its hint); its points, one field each ("Point {n}"), Enter splitting a point at the caret, Backspace joining or removing; "Add a point" when there are none; its diagram (the server's picture, its source under a disclosure, Update diagram, Remove diagram). **Speaker notes** under the slide. Over a bound, the field says so and why: "A slide title can be up to 200 characters. This one has 214, so it can’t be saved until it’s shorter."
- **The bar:** "Slide {n} of {total}", Undo, Redo.
- **Asking:** "This slide: “{title}”" (or "This slide (slide {n})" untitled) or "All the slides".
- **Reviewing and history:** each slide a compact card (title, points, diagram, "Speaker notes"); one slide rewritten shows the words that changed in its title and notes and its points compared one by one; otherwise whole slides struck through or underlined.

### 14.4 Words: one term per thing (added to §10)

**Spreadsheet** (جدول بيانات) for the document; **sheet** (ورقة) for one of its tabs; **cell** (خلية); **formula** (صيغة). **Slides** (شرائح) for the deck and the kind, never "presentation" or "deck"; **slide** (شريحة); **point** (نقطة) for a bullet; **speaker notes** (ملاحظات المتحدث). Cell addresses keep Western digits (they are references); numbers in cells (A W38), slide numbers and counts are interface numbers, in Arabic-Indic digits in Arabic; what is typed in the bar keeps the digits it was typed in.

### 14.5 Decisions (design)

| # | Decision | Choice | Why |
|---|---|---|---|
| B13 | Starting a spreadsheet or slides | Two outline buttons beside the primary New document, locked in place where the plan has documents only | One primary action (`CLAUDE.md` §4.2); limits disclosed where the student reaches for them (C9). |
| B14 | Cell size | 2.75 × 7.5 rem, in rem so larger text scales the grid | The 44 px target floor with no exception; a spreadsheet's density stays readable. |
| B15 | Sheets | A list of buttons under the grid, the chosen one marked by line and weight; its menu on the chosen sheet only | Where every spreadsheet puts them (Jakob); a tablist cannot hold each sheet's menu button. |
| B16 | A point | One field, one line; pasted lines become points | The model's bullet is one string; a line break inside it would be lost on export. |
| B17 | Undo after deleting a slide or sheet | Puts it back as a new step, keeping everything done since | Undo that also threw away later work would punish the student for continuing. |
| B18 | A formula's cell | The result in the cell, the formula in the bar; an error as Excel's code, centred, in the failure tone, with what it means said and shown in the bar | Every spreadsheet's convention (Jakob); the code is what the student will meet in the exported file and in help elsewhere, and colour is never the only sign (the code is text). |
| B19 | Words for errors | One sentence per error, saying what happened in the student's terms, true whether it began in this formula or in a cell it uses ("This formula, or a cell it uses, divides by zero."), never how the engine works | Plain language with the code kept as a reference (`CLAUDE.md` §4.3); no internal disclosure (§6). |
