# Library: design brief

- **Status:** written 2026-12-08 at the founders' instruction; **approved by the founders on 2026-12-08** under that explicit instruction, with the decisions in `25-library-architecture.md` §12 ("A §n" below) and §11 here.
- **Builds on:** the direction "Quiet Editorial" (`02-direction.md`), the identity (`04-type.md`, `06-color.md`, `17-character.md`), the foundations (`05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`), the workspace (`19-workspace-architecture.md`, `20-chat.md`). **No new token and no new base component:** the screens are assembled from the approved library (§6). Two components are extended (the Composer's list, the Source panel's action).
- **Sources:** `EULEN_UX_BLUEPRINT.md` §4.2, §6.7, §9.8, §13; the backend contract in A §7 and §13.

## 1. Why, how, what

- **Why.** "Where was that file?" should never cost a student their train of thought. The Library is the shelf beside the desk: what they brought and what they chose to keep, findable in one search, and one action away from a question.
- **How.** A calm list, search first, the newest at the top. Each item says what it is and where it came from in one line. Opening an item shows it; from there the student can ask about it, tag it, write a note, or cite it.
- **What.** The list (§4.1), files on their way (§4.2), an item (§4.3), the import page (§4.4), "Save to Library" in the source panel (§4.5), and Library items in the composer's `@` list (§4.6).

## 2. People and moments

| Moment | Where | What the design must make easy |
|---|---|---|
| Adding this week's lecture slides | laptop, a handful of files | drop them, see each become ready, keep working meanwhile |
| "The passage from yesterday's answer" | any | find it by a word of its source's title or a tag; open it; ask about it |
| Writing a reference list | laptop | select what was used; export one BibTeX or RIS file |
| Bringing an existing reference library | laptop, once | connect Zotero or Mendeley, or drop an export file, and see what arrived |
| A phone between classes | narrow, one hand | search and open; the same actions, nothing hover only |

## 3. Emotion, applied

- **Calm:** one primary action on the list ("Add files"), neutrals everywhere, no counts or badges competing with titles. The storage line is quiet, secondary text.
- **Trustworthy:** a saved passage is shown with the evidence rule in Royal Blue, as in the source panel: it is the same evidence. Nothing claims to be in the Library before the backend says it is: a file reads "Reading" until it is ready.
- **Approachable:** the empty Library shows Eulen's character, ready, and invites the first file or import (blueprint §9.8). Errors are words with a next step, the character calm beside them (`17-character.md` §9).

## 4. Composition

### 4.1 The list (`/library`)

```
 [bar: Library]
 ┌──────────────────────────────────────────────────────────┐
 │ Library                                       [+ Add files]│  title (h1 in the bar under 64 rem)
 │ [🔍 Search your Library            ]  [Add references]  │
 │ (All) (Files) (Passages) (References)     [Tag: All ▾] [Select]│
 │ ── On their way ─────────────────────────────────────────  │
 │ 📄 Week 3 slides.pdf      Uploading · 42%            [✕]  │
 │ ──────────────────────────────────────────────────────────│
 │ 📄 Lecture 4 – Thermodynamics.pdf          [⋯]            │
 │    File · PDF · 24 pages · 3 Dec          #thermo #exam   │
 │ ❝ Carnot efficiency (Atkins, Physical Chemistry) [⋯]      │
 │    Passage · p. 82 · 2 Dec                                 │
 │ 📚 Kahneman, D. (2011) Thinking, Fast and Slow   [⋯]      │
 │    Reference · Farrar, Straus and Giroux · 1 Dec          │
 │ …                                                          │
 │ 1.2 GB of 5 GB used                                        │
 └──────────────────────────────────────────────────────────┘
```

- The column is the reading measure plus room (48 rem max), centered, `--space-4` to `--space-6` margins, as Settings and Plans.
- **Row:** an icon for the kind (file type icon for files, quote for passages, book for references), the title on one line cut with an ellipsis (full title in the accessible name and a tooltip on a fine pointer), the second line in `footnote` secondary: kind · details · date (file: type, pages or size; passage: page; reference: authors and year, or venue), then up to three tags as static chips and "+N". The whole row is a link to the item; its More button (always visible under a coarse pointer; on hover or focus within under a fine one, never hover only) opens: Open, Ask about this, Export citation (BibTeX, RIS), Remove.
- **A retracted paper** stays in the Library and in use (founders, 2026-12-31): its row's second line starts with the "Retracted paper" badge, and its page says what that means under the details (`components/Source.md`). Where nothing is known, nothing is said. Where an item is chosen for a message (the `@` list, the Sources panel), "Retracted paper" stands where its kind would; in Search, the badge starts its details.
- **Select mode:** "Select" turns each row's icon into a checkbox and shows a bar at the foot: "{n} selected", Export citations (BibTeX, RIS), Remove, Done. Escape or Done leaves it.
- **Since 2026-12-23:** a **Recordings** chip among the kinds; a **Course** filter beside the tag, where the person has courses; **Add to a course** in Select mode, for everything selected, with one Undo for what it added; and **Recently removed** under the list, the last 100, each with **Bring back**.
- The list is virtualized and loads the next page as its end comes near.

### 4.2 Files on their way

Above the list, under a "On their way" label, one row per file: its type icon, the name cut in the middle keeping the extension, and its state in words with the share while uploading (the Attachment chip's states and glyphs). A file that waits shows "Waiting"; a refusal shows why and what to do; Cancel (✕) stops one that has not finished. A finished file leaves this section and appears in the list. The section is a polite live region announcing one line per change of state.

### 4.3 An item (`/library/$itemId`)

```
 [← Library]                                  [⋯]
 Lecture 4 – Thermodynamics.pdf              (h1, renamable in place)
 File · PDF · 24 pages · 2.4 MB · Added 3 Dec
 [Ask about this]  [Open ↗]  [Export citation ▾]
 ── Tags ──  #thermo ✕  #exam ✕   [Add a tag…]
 ── Note ──  [textarea]                       [Save]
 ── Its references (12) ──  [Download BibTeX] [Download RIS]
   1. Atkins, P. (2014). Physical Chemistry. …
```

- **A passage:** under the title, the quote beside the evidence rule (`SourcePassage`), its source title and page; no Open. A passage from the student's own file, while the file can be read, offers "Read in the file" (اقرأ في الملف), the reader at its page (`35-reader.md`, F2).
- **A reference:** authors (in the interface's list format), year, venue; volume, issue, pages and publisher where it has them; DOI as a link (`https://doi.org/…`, LTR) and the link; no Open. **Edit details** opens everything a reference holds (type, title, authors one to a line, date, where it appeared, DOI, link; and behind **More details**, open where any is filled, volume, issue, pages, publisher, place, edition, editors and the date it was read). A title is needed; a date, DOI or link that cannot be right says how to write it. **Copy citation** shows its entry for a reference list and its in-text citation in a chosen style (APA, MLA, Chicago, Turabian, IEEE, Harvard), each with **Copy**, which keeps the italics; the style chosen last is offered first while the tab is open.
- **A picture file:** the picture under the actions, at the column's width, with its loading placeholder and a failed state in words.
- **A recording** (2026-12-23) plays on the page, with its **transcript** under it: each passage has its time, which plays from there, and the one being said is marked by a ground and a line at its start. A video's captions are the same words, from its player's menu. A citation of a recording opens it, beside the answer, at the moment cited; `?t=` does on the item's page. A recording the browser cannot play says so, and keeps its transcript and Open.
- **A file still being read:** "Reading this file" with the pending shimmer, actions that need it ready (Open, Ask about this) wait; **failed:** why, and Remove.
- The page's More menu holds Rename and Remove.
- Back to the list keeps the list's search (the list's address is restored from history).

### 4.4 Import (`/library/import`)

**A DOI or link** comes first: one field and **Find it**. What is found opens as the details to check, and is added only when the student presses **Add to Library**; it then opens on its page. Nothing found says which of three it is (not a DOI or address, nothing there, or out of reach right now), and **Write it yourself** opens the same details with what was typed already in place. Looking up is free. A reference already in the Library is not added twice: "Already in your Library", and its page.

Then three cards in a column, each with its name, one sentence of what it does, its state and its actions:
- **Zotero** and **Mendeley:** not connected: "Connect" (leaves for the provider); connected: "Connected · Last synced 2 hours ago · 140 added, 3 already here", and one line on why the last sync fell short where it did (stopped part-way, asked to slow down, not allowed in, no answer, or not saved), with "Sync now" and "Disconnect"; needs reconnecting: a warning line and "Reconnect"; unavailable on this deployment: "Not available right now" and no action.
- **A file:** "Import a file from EndNote, or any BibTeX or RIS file", "Choose a file" (`.ris`, `.bib`, `.xml`, up to the cap), then its progress and its outcome ("142 references added, 8 already here", or why it failed).
- Arriving from a provider (`?result=`): a Banner at the top says it connected ("Zotero is connected. Your references are on their way.") or why not, once.

### 4.5 In the source panel: Save to Library

Below the quote, an outline button "Save to Library" with the bookmark icon. Pressed: busy ("Saving"), then "Saved" with a check (`motion.icon`), and a toast "Saved to Library" with "Open". Already saved returns the same item and reads "Saved". A failure keeps the button and says why in a toast with Try again.

### 4.6 In the composer: `@`

The `@` list shows this thread's ready files first, then Library items matching what follows `@` (8 at most, searched as the student types), each with its kind as the row's description ("Library · Passage"). While the search runs, the list says "Searching your Library". Choosing one sets the scope chip, as a file does.

## 5. Behavior, by area

- **Search:** typed into the field, sent 300 ms after the last key, kept in `?q=`; Escape in the field, or its Clear button, clears it. A search shows its results in place, with "No items match" and "Clear search and filters" when none do.
- **Kind, tag and course:** the kind chips are one choice (the pressed chip is the current one, `aria-pressed`); the tag Select lists the student's tags with their counts, "All tags" first.
- **Add files:** the button opens the picker (multiple); a drag of files over the page shows the drop hint over the list ("Drop to add to your Library"); dropping adds them. Files are refused before sending when too large, not readable by Eulen, or empty.
- **Remove:** immediate; the row leaves; a toast "Removed {title}" (or "Removed {count} items") with Undo. From an item's page, removing goes back to the list with the same toast.
- **Course:** an item's menu adds it to a course, however many it is in, or takes it out of one, with Undo (`46-courses.md` §4.3.1).
- **On the free plan, once its one answer is used,** the page says so at the top with See plans, and adding files and asking are unavailable (`46-courses.md` §4.3.2).
- **Tags:** typing in "Add a tag" and Enter adds it (stripped; a tag already on the item is not added twice; at the backend's limit the field says so and stops); a chip's ✕ removes it. Each change saves at once; a failure restores and says why.
- **Note:** a Textarea with a count near the limit; Save appears when it differs from what is saved; Save is an async button (Saving…, Saved). Leaving with unsaved words keeps them in the field for the page's life only.
- **Rename:** the title becomes a field in place (Enter saves, Escape restores, empty refused).
- **Ask about this:** opens a new chat with the item as its scope chip; the composer takes focus on desktop.
- **Export citation:** BibTeX or RIS; the file downloads when ready; while it is made the toast says "Making your file"; a failure says why with Try again.
- **Connect:** the button is busy while the backend makes the link, then the tab leaves for the provider. **Sync now:** busy until the backend accepts; then "Syncing…" until the connection's last sync changes (polled every 5 s for up to 10 minutes, then "Still syncing. Check back later."). **Disconnect:** immediate, with a toast that says the imported references stay.

## 6. The components this needs

| Component | Used for | New or extended |
|---|---|---|
| Rail | the Library surface | used as built |
| Search field, Chip (kind, tags), Select (tag), Button family, Dropdown (row and page menus), Checkbox (Select mode), Toast (Undo), Banner, StateMessage, Placeholder, Tooltip, InlineRename, Textarea, Card (import), EulenCharacter (`17-character.md`), SourcePassage, FileTypeIcon, ReferenceId | as named in §4 | used as built |
| Composer | the `@` list fed by a search: `onQuery(query)` and `pending` on a list | extended (`components/Composer.md`) |
| Source panel | an action under the quote: `action` | extended (`components/SourcePanel.md`) |

## 7. Motion

| Moment | Pattern | Reduced |
|---|---|---|
| A row arrives or leaves | in place, no motion (a virtualized list) | — |
| Files on their way change state | the Attachment chip's: the glyph (`motion.icon`), the ring, the text morph | still |
| Saved | the check appears (`motion.icon`) | instant |
| The drop hint | fade (`motion.feedback`) | instant |
| Select mode's bar | enters from the foot (`motion.enter`), faster exit | fade |

## 8. Sound

| Moment | Cue |
|---|---|
| An item opened; a filter chosen | `navigate` / `select`, subtle |
| A file starts / is ready / fails | `loading` / `success` / `error`, subtle (the Attachment chip's) |
| Removed | `close`, subtle; Undo `navigate`, subtle |
| Saved to Library | `success`, subtle |
| A tag added / removed | `tap` / `close`, subtle |
| Connected (on return) | `success`; failed `error` |

## 9. States and their words

Every string exists in both languages, whole messages with named placeholders; numbers, dates, sizes and lists in the interface's formats and digits.

| State | English | Arabic |
|---|---|---|
| Surface and title | Library | المكتبة |
| Primary action | Add files | إضافة ملفات |
| Search label | Search your Library | ابحث في مكتبتك |
| Kinds | All · Files · Passages · References | الكل · الملفات · المقتطفات · المراجع |
| Tag filter | Tag · All tags | الوسم · كل الوسوم |
| Empty | Your Library is empty. / Add your course files, or save a passage from an answer, and find them here whenever you need them. | مكتبتك فارغة. / أضف ملفات مقرراتك، أو احفظ مقتطفًا من إجابة، وستجدها هنا متى احتجت إليها. |
| No results (with Eulen, `idle`, as the empty Library: `17-character.md` E6) | No items match. / Clear search and filters | لا توجد عناصر مطابقة. / مسح البحث والتصفية |
| Failed | Couldn't load your Library. / Try again | تعذّر تحميل مكتبتك. / حاول مرة أخرى |
| On their way | On their way | قيد الإضافة |
| Waiting / Uploading / Reading / Ready | Waiting · Uploading, {percent} · Reading · Ready | في الانتظار · جارٍ الرفع، {percent} · جارٍ القراءة · جاهز |
| Already in Library | Already in your Library | موجود في مكتبتك مسبقًا |
| Storage line | {used} of {allowance} used | استُخدم {used} من {allowance} |
| Storage full | Your Library is full ({allowance}). Remove files you no longer need to make room. | مكتبتك ممتلئة ({allowance}). أزِل الملفات التي لم تعد تحتاج إليها لتفسح مكانًا. |
| Removed | Removed {title} · Removed {count} items · Undo | أُزيل {title} · أُزيل {count} عنصر · تراجع |
| Not in Library | This item isn't in your Library. / It may have been removed. / Back to Library | هذا العنصر غير موجود في مكتبتك. / ربما أُزيل. / العودة إلى المكتبة |
| Actions | Open · Ask about this · Export citation · Remove · Rename · Select · Done | فتح · اسأل عن هذا · تصدير الاستشهاد · إزالة · إعادة تسمية · تحديد · تم |
| Kind lines | File · Passage · Reference | ملف · مقتطف · مرجع |
| Page | p. {page} | ص. {page} |
| Added | Added {date} | أُضيف في {date} |
| Tags | Tags · Add a tag · You can add up to {max} tags. | الوسوم · أضف وسمًا · يمكنك إضافة {max} وسمًا كحدّ أقصى. |
| Note | Note · Save · Saving… · Saved | ملاحظة · حفظ · جارٍ الحفظ… · تم الحفظ |
| Its references | Its references ({count}) · Download BibTeX · Download RIS | مراجعه ({count}) · تنزيل BibTeX · تنزيل RIS |
| Save to Library | Save to Library · Saving · Saved · Saved to Library · Open | حفظ في المكتبة · جارٍ الحفظ · محفوظ · حُفظ في المكتبة · فتح |
| Import title | Add references | إضافة مراجع |
| Connected | Connected · Last synced {time} · {added} added, {skipped} already here | متصل · آخر مزامنة {time} · أُضيف {added}، و{skipped} موجود مسبقًا |
| Reconnect | Eulen needs your permission again to read your {vendor} library. · Reconnect | يحتاج Eulen إلى إذنك مجددًا لقراءة مكتبتك في {vendor}. · أعِد الاتصال |
| Unavailable | Not available right now | غير متاح حاليًا |
| Return banner | {vendor} is connected. Your references are on their way. · {vendor} wasn't connected: {reason} | تم الاتصال بـ{vendor}. مراجعك في الطريق. · لم يتم الاتصال بـ{vendor}: {reason} |
| `@` list | Searching your Library · Library · {kind} | جارٍ البحث في مكتبتك · المكتبة · {kind} |

Counts use plural rules in both languages (Arabic's six categories). Vendor and format names (Zotero, Mendeley, EndNote, BibTeX, RIS) are never translated and are isolated in Arabic text.

## 10. Words: one term per thing

"Library" for the surface; "item" in plural counts only where the kind is mixed; "file", "passage", "reference" for the kinds; "Remove" (never "Delete": it can be undone); "Save to Library" (never "Pin" or "Bookmark"); "Export citation" (one) and "Export citations" (several); "Add references".

## 11. Decisions (design)

| # | Question | Decision | Why |
|---|---|---|---|
| B1 | The empty Library | the character (`idle`), the line, and two actions: Add files (primary) and Add references | blueprint §9.8: an invitation, not "no items". |
| B2 | Row actions | a More menu per row and the same on the item page; Open is the row itself | one primary target per row; the menu is reachable by keyboard and touch. |
| B3 | Where Import lives | its own address, linked from the list's toolbar | a once-a-term task, kept out of the everyday list (progressive disclosure). |
| B4 | Tag display in rows | up to three, then "+N" | names stay readable at 320 px. |
| B6 | A recording's transcript | On the page, always, each passage a button to its moment | It is how a student finds the minute that matters, and the text alternative the recording needs (WCAG 1.2.1). |
| B5 | Item's back | a "Library" link in the page and the browser's Back | both lead to the list as it was. |

## 12. Direction and mixed text

The layout mirrors in Arabic; titles, notes, tags and passages each resolve their own direction (`dir="auto"`); DOIs, URLs, file extensions and format names stay LTR and isolated. No letter-spacing on Arabic; sizes and lines as `04-type.md`.

## 13. Accessibility

One `h1` per page; the list is a `list` of links with their kind and details in the accessible name's description; the More button is named "More for {title}"; Select mode's checkboxes are named by the title; live regions: files on their way (polite), the search's result count after each search (polite, "{count} items"), saving (status). Everything works by keyboard and at 200% text at 320 px; targets at least 44 px.

## 14. Approval

Approved by the founders on 2026-12-08 under their instruction to prepare, approve and build the Library at once.

## 15. Not in this brief, by design

Thread search (A §12, L10); flashcards and quizzes from an item (blueprint §13.2); folders (blueprint §4.2: search first). The in-app PDF viewer this brief left out (A L5) is `35-reader.md` (2026-12-10): a ready PDF's page shows Read in place of Open.
