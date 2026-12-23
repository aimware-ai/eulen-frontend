# The reader: design brief

- **Status:** written, approved and built on 2026-12-10 under the founder's instruction to deliver the Document reader end to end (`34-reader-architecture.md`, "A §n" below, names the conflict with `CLAUDE.md` §4.1 once). Every decision is approved by the founders 2026-12-14 (D37).
- **Builds on:** the direction "Quiet Editorial" (`02-direction.md`: the PDF viewer is a content-first surface, and Royal Blue marks evidence, "the highlight for quoted passages in the PDF viewer"), the identity (`04-type.md`, `06-color.md`), the foundations (`05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`), the workspace (`19-workspace-architecture.md`, `20-chat.md` §5.7), the Library (`25-library-architecture.md`, `26-library.md`). Two new colour tokens for marks on the student's own page, which is light paper in every appearance (`06-color.md` §5.9, D36). One new component (`components/Reader.md`); two extended (`components/SourcePanel.md`: the passage's area and the document slot; `components/Attachment.md`: a ready file as a link).
- **Sources:** `EULEN_UX_BLUEPRINT.md` §4.2, §6.2; the backend contract in A §6 and §11.

## 1. Why, how, what

- **Why.** A student under exam pressure asks Eulen about their own lecture notes and gets an answer with a source. "Page 14" is a claim; the sentence lit up on page 14 of *their* notes is proof. The reader turns Eulen's evidence into something they can see, and their files into something they can work with without leaving Eulen.
- **How.** The page is the brightest thing on screen and the chrome is quiet (content-first). The evidence colour appears only where the file supports the answer. The reader goes where the student is: beside the conversation for a citation, full width for reading. Nothing is added that the file or the backend does not support.
- **What.** The reader on its own address (§4.1), beside a conversation (§4.2), attachments in a conversation (§4.3), the Library's Read (§4.4), the picture of any other source (§4.5).

## 2. People and moments

| Moment | Where | What the design must make easy |
|---|---|---|
| "Is that really what my notes say?" | an answer, laptop or phone | open the source and see the sentence lit, in context, without losing the answer |
| Revising a 120-page handout the night before | laptop, an hour | page quickly, find a term, jump by contents, come back to the same page tomorrow |
| A paragraph that doesn't make sense | any | select it and ask Eulen about it, the passage quoted for them |
| Writing an essay | laptop | copy a sentence with where it came from |
| Between classes | phone, one hand | read a page at a legible size, turn pages with large targets |
| A scanned handout, an Arabic paper | any | the page as it is; honest words where search or selection cannot work |

## 3. Emotion, applied

- **Trustworthy:** the highlight appears only where the quote was found; where only the passage's area is known it is marked as an area, and said so. Nothing is claimed that was not found.
- **Calm:** one row of quiet controls; the page fills the rest; zoom details live under More.
- **Approachable:** words say what the student can do next ("Your browser can open it in a new tab"), never error codes.

## 4. Composition

### 4.1 The reader on its own address (`/read/library/$id`, `/read/attachment/$id`)

```
 [bar: Library]                                                  (h1, the workspace's)
 ┌──────────────────────────────────────────────────────────────┐
 │ [←] Lecture 4 – Thermodynamics.pdf   [≡] [˄] [ 3 ] of 24 [˅]  [−] 150% [+]  [⌕] [⋯] │  toolbar
 │ [⌕ Find in this file              2 of 7 ] [˄] [˅] [✕]          │  when Find is open
 │░░░░░░░░░┌────────────────────────────┐░░░░░░░░░░░░░░░░░░░░░░░░│
 │░░░░░░░░░│ 2. Heat engines            │░░  the fill around     │
 │░░░░░░░░░│ … ▓The efficiency of a     │░░  the page (on a      │
 │░░░░░░░░░│ Carnot engine depends …▓   │░░  plate, D19)         │
 │░░░░░░░░░└────────────────────────────┘░░░░░░░░░░░░░░░░░░░░░░░░│
 │        [Ask about this]  [Copy with citation]  [✕]            │  only while text is selected
 └──────────────────────────────────────────────────────────────┘
```

- **Toolbar** (one row, wrapping in narrow space): Back; the file's title (h2, cut with an ellipsis, whole in its `title`); Contents (only when the file has an outline); previous page, the page field and "of N", next page; zoom out, the zoom, zoom in (from 34 rem of the reader's width; always under More too); Find; More (Zoom in, Zoom out, Fit to width, Fit whole page, Open in a new tab).
- **Pages** on `color.fill`, each a plate on `color.background` with a hairline; 16 px between pages; fitted to the width up to 150%. The pages never mirror: they are the file.
- **Selection's actions** docked at the foot while text is selected.

### 4.2 Beside a conversation (the source panel, `?source=`)

When the cited source is the student's own PDF:

```
 ┌ Lecture 4 – Thermodynamics.pdf ─────── [✕] ┐   the frame's panel heading
 │ Page 3                                      │
 │ ▌The efficiency of a Carnot engine depends  │   the quote (first four lines)
 │ ▌only on the temperatures of its two …      │
 │ [Save to Library]                            │
 │─────────────────────────────────────────────│
 │ [˄] [ 3 ] of 24 [˅]   [⌕] [⋯] [Open in the reader] │
 │░┌─────────────────────────────────────────┐░│
 │░│ … ▓The efficiency of a Carnot engine …▓ │░│   the reader, at the sentence
 │░└─────────────────────────────────────────┘░│
 └─────────────────────────────────────────────┘
```

The reader takes the panel's height below the quote (at least 24 rem; the panel scrolls below that). In narrow space the panel is the frame's sheet, with the same content. "Open in the reader" goes to the full reader at the same passage (or the page reached).

### 4.3 Attachments in a conversation

The student's own ready PDF in a sent message is a link: the whole chip leads to `/read/attachment/$id`. Another member's file, a file still being read, a failed one, or any other type stays a plain chip.

### 4.4 The Library

An item's page shows **Read** (outline, the open-book icon) in place of Open for a ready PDF; Open (a new tab) stays for every other file type. "Ask about this" stays the primary action.

### 4.5 Any other source

A book's page, or a page of another member's file in a shared conversation, shows the page's picture as before, with the passage's area drawn over it: a 2 px Royal Blue edge around a 16% Royal Blue tint.

## 5. Behavior, by area

### 5.1 Opening

- The file's bytes arrive under a page-shaped placeholder, on the Progress Bar (`components/ProgressBar.md`): "Getting your file" with the ring and the shimmer until the storage says how big it is, then the ink and the share ("45%", floored) as the bytes arrive; then "Opening the file" while PDF.js reads it; then the first page.
- **At a citation:** the reader opens at the cited page and scrolls the sentence to the middle of the view (at once under reduced motion). Status: "The cited passage is highlighted on page 3."
- **Where they left off:** without a page or citation in the address, a file opens at the student's last page for it on any of their devices (the later of the server's place and this device's, F4; this device's alone while the server cannot be reached), and once it is on screen at that page a toast says "Opened where you left off, page 37", with "Start from page 1".

### 5.2 Moving through the file

- Scrolling is the primary way; the pages scroller takes focus (a visible ring) and answers to the keyboard's arrows, Page Up and Down, Space, Home and End.
- Previous and next page move one page; the page field takes a number in either digit system and moves on Enter or on leaving the field; Escape restores it.
- Contents opens a sheet from the inline start with the file's outline (up to four levels); choosing an entry closes the sheet and moves to its page. Entries without a page are text. In a Library file, each entry with a page also has **Quiz me on this section**, which opens New set with the section's pages and title filled in; a page two sections share belongs to the later one.
- Links in the file: to another place in it, the reader moves there; to the web, a new tab.

### 5.3 Find

- Find (or Ctrl+F / ⌘F while the reader is on screen; beside a conversation, while focus is in the reader) opens the field under the toolbar, focused. The file's text is read once ("Searching"); a scan says "This file has no text to search. It may be a scan." and the field is disabled.
- Results arrive 250 ms after typing stops: "2 of 7", or "No matches". Enter and the down arrow go to the next match, Shift+Enter and the up arrow to the previous, both wrapping. The current match is marked strongly, others on its page lightly; the view scrolls to the current one.
- Escape or ✕ closes Find, clears its marks and returns focus to the pages.

### 5.4 Selection

- Selecting text (pointer, touch or the keyboard where the browser allows it) shows the actions at the reader's foot, entering from the foot (`motion.enter`), leaving at once.
- **Ask about this:** the passage goes to the composer as a quotation under "From {title}, p. {page}:", and the turn is narrowed to the file. From the reader's page, the new chat opens with it; beside a conversation, that conversation's composer takes focus (in narrow space the source's sheet closes first, so the composer can). Nothing is sent.
- **Save to Library** (F2): the passage is saved as a passage of the Library, with the file's title and the page. While it saves the button says "Saving"; then "Saved" (with a check), and a toast "Saved to Library" with Open, or "Already in your Library" with Open. Words the file's own text does not hold are not saved: "Couldn't save this passage. Try selecting fewer words." Another selection starts unsaved.
- **Make a card:** the question is asked for, the passage is the answer to shorten, and a set is chosen. "Card added to “{title}”", with Open.
- **More:** "Explain it simply" and "Pick out the key ideas" (Ask, with the question written), "Explain it to Eulen" (Ask, with Teach-back chosen, for the student to write their explanation), and Copy with citation. The foot keeps the three actions used most; four long labels would wrap on a phone.
- **Copy with citation:** the clipboard gets `“passage” (Title, p. 3)`; a toast says "Copied with its citation". If the browser refuses the clipboard, a toast says to copy it by hand.
- ✕ clears the selection.

### 5.5 Size

- Fit to width (the default) keeps the page within the reader's width, never above 150%; it follows the reader's size as the window or panel changes.
- Fit whole page shows one page entirely. Zoom in and out step through 50% … 400% and end the fit.
- Zoom is never applied to the toolbar; the browser's own zoom and text size scale the toolbar, not the file.

## 6. The components this needs

| Component | Used for | New or extended |
|---|---|---|
| Reader (`components/Reader.md`; `src/features/reader/ReaderView.tsx`) | the viewer: toolbar, Find, pages, marks, contents, selection's actions | new |
| Source panel | the passage's area over a picture; a document in place of the picture | extended |
| Attachment chip | a ready file as one link | extended |
| Button family, Dropdown, Sheet, Tooltip, Placeholder, StateMessage, Spinner, Toast, Progress Bar | as named | used as built (the Progress Bar since 2026-12-13, in place of a native `<progress>`) |

## 7. Motion

| Moment | Pattern | Reduced |
|---|---|---|
| Moving to the passage, a match, a page, an outline entry | smooth scroll | at once |
| Selection's actions | enter from the foot (`motion.enter`, `motion.enter-travel`) | fade (`motion.reduced-fade`) |
| The Progress Bar | the ink slides on `translate`, `motion.resize`; the ring and the shimmer while the size is not known (`components/ProgressBar.md`) | at once; the ring and the words still |
| Contents | the Sheet's own | the Sheet's own |
| Zoom | none: the pages redraw at the new size | — |

## 8. States and their words

Every string exists in both languages, whole messages with named placeholders; interface numbers in the interface's digits; a citation's page in the digits it was written with.

| State | English | Arabic |
|---|---|---|
| Getting the file | Getting your file | جارٍ جلب ملفك |
| Opening | Opening the file | جارٍ فتح الملف |
| Still being read | Eulen is still reading this file. It opens here as soon as it's ready. | لا يزال Eulen يقرأ هذا الملف. سيُفتح هنا فور أن يصبح جاهزًا. |
| Couldn't be read | Eulen couldn't read this file. / {reason} | تعذّر على Eulen قراءة هذا الملف. / {reason} |
| Not in the Library | This file isn't in your Library. / It may have been removed. / Back to Library | هذا الملف غير موجود في مكتبتك. / ربما أُزيل. / العودة إلى المكتبة |
| Attachment not available | This file isn't available. / Only the person who added a file can open it here. | هذا الملف غير متاح. / لا يفتح الملفَ هنا إلا من أضافه. |
| Not a PDF | This file can't be shown here. / The reader opens PDF files. Your browser can open this one in a new tab. / Open in a new tab | لا يمكن عرض هذا الملف هنا. / يفتح القارئ ملفات PDF. ويمكن لمتصفحك فتح هذا الملف في علامة تبويب جديدة. / فتح في علامة تبويب جديدة |
| Password | This file needs a password. / The reader can't open files protected with a password. Your browser can open it in a new tab. | يحتاج هذا الملف إلى كلمة مرور. / لا يستطيع القارئ فتح الملفات المحمية بكلمة مرور. ويمكن لمتصفحك فتحه في علامة تبويب جديدة. |
| Damaged | This file can't be opened. / It may be damaged. Your browser can try to open it in a new tab. | تعذّر فتح هذا الملف. / ربما يكون تالفًا. ويمكن لمتصفحك محاولة فتحه في علامة تبويب جديدة. |
| Failed | Couldn't load your file. / Try again | تعذّر تحميل ملفك. / حاول مرة أخرى |
| Offline | You're offline. / Your file opens when you're back online. / Try again | أنت غير متصل بالإنترنت. / سيُفتح ملفك عندما يعود الاتصال. / حاول مرة أخرى |
| Toolbar | Back · Previous page · Next page · Page number · of {total} · Zoom in · Zoom out · Fit to width · Fit whole page · Find in this file · More reading options · Contents · Open in a new tab | رجوع · الصفحة السابقة · الصفحة التالية · رقم الصفحة · من {total} · تكبير · تصغير · ملاءمة العرض · إظهار الصفحة كاملة · البحث في هذا الملف · خيارات قراءة أخرى · المحتويات · فتح في علامة تبويب جديدة |
| Find | {current} of {total} · No matches · Searching · Couldn't read this file's text to search it. · This file has no text to search. It may be a scan. · Previous match · Next match · Close find | {current} من {total} · لا توجد نتائج · جارٍ البحث · تعذّرت قراءة نص هذا الملف للبحث فيه. · لا يحتوي هذا الملف على نص للبحث فيه. ربما يكون نسخة ممسوحة ضوئيًا. · النتيجة السابقة · النتيجة التالية · إغلاق البحث |
| The passage | The cited passage is highlighted on page {page}. · …is marked on page {page}. · …is on page {page}. | المقطع المستشهد به مظلَّل في الصفحة {page}. · موضع المقطع المستشهد به محدَّد في الصفحة {page}. · المقطع المستشهد به في الصفحة {page}. |
| Selection | Ask about this · Save to Library · Saving · Saved · Saved to Library · Already in your Library · Couldn't save this passage · Try selecting fewer words. · A saved passage can be up to {most} characters. Select less of the page. · Copy with citation · Clear selection · Copied with its citation · Couldn't copy. Select the text and copy it yourself. | اسأل عن هذا · حفظ في المكتبة · جارٍ الحفظ · محفوظ · حُفظ في المكتبة · موجود في مكتبتك مسبقًا · تعذّر حفظ هذا المقطع · جرّب تحديد كلمات أقل. · يمكن أن يصل المقطع المحفوظ إلى {most} حرف. حدّد جزءًا أقل من الصفحة. · نسخ مع الاستشهاد · إلغاء التحديد · نُسخ مع استشهاده · تعذّر النسخ. حدّد النص وانسخه بنفسك. |
| Quotation in the composer | From {title}, p. {page}: | من {title}، ص. {page}: |
| Citation copied | “{text}” ({title}, p. {page}) | «{text}» ({title}، ص. {page}) |
| Restored | Opened where you left off, page {page} · Start from page {page} | فُتح حيث توقفت، الصفحة {page} · البدء من الصفحة {page} |
| Panel | Open in the reader | فتح في القارئ |
| Library | Read | اقرأ |
| Bar (attachments) | Reading | القراءة |

Find's count uses plural rules in both languages (Arabic's six categories, `reader.find.status`).

## 9. One term per thing

"Reader" for the surface; "file" for what the student brought; "page"; "passage" for what a citation quotes and what is selected; "Find" (never "Search", which is the Library's and the conversations'); "Contents" (never "Outline" or "Bookmarks"); "Read" for opening a PDF in Eulen, "Open in a new tab" for the browser's own viewer.

## 10. Direction and mixed text

The chrome mirrors in Arabic (logical properties throughout; the chevrons are vertical, so they do not flip; Back's arrow does). The pages do not mirror: the pages scroller is `dir="ltr"`, and PDF.js gives each text span its own direction, so Arabic text in a PDF selects and finds in logical order. A title and the find field each resolve their own direction (`dir="auto"`). File names and `PDF` stay whole. The page field, the page count, the zoom and Find's count are interface numbers in Arabic-Indic digits in Arabic; the page in a copied citation or in the composer's quotation keeps Western digits (a locator).

**Arabic PDFs** depend on how they were made: a PDF whose fonts map glyphs to Unicode (most exports from word processors) selects and finds as text; a PDF whose Arabic is drawn as unmapped glyphs or presentation forms may select as fragments, which no viewer can mend; a scan has no text at all. Find says so for a file with no text.

## 11. Accessibility

- **Text for assistive technology:** PDF.js's text layer is real, selectable text in reading order on each drawn page; each page begins with a hidden "Page 3"; the canvas is hidden from assistive technology. Pages far from the view are not in the document (virtualised); moving by page or Find brings them in.
- **Keyboard:** the toolbar is a `toolbar`; the pages scroller is focusable and scrolls by keyboard; Ctrl+F / ⌘F opens Find; Enter, Shift+Enter, the arrows and Escape work in Find; the page field takes Enter and Escape; Contents is a dialog (Sheet) that returns focus to its button; selection's actions follow the pages in the tab order.
- **Status:** the passage found, Find's count and the arriving share are announced politely; failures are headed states with one action.
- **Targets:** every control is at least 44 px; the attachment chip's link covers the chip.
- **Contrast and forced colours:** the passage and matches are never colour alone: the passage has its edge below, the current match an outline; in forced colours both are `Highlight` outlines (dashed for other matches), the page keeps its own ground on a plate outlined in `CanvasText`, links in a file are outlined in `LinkText`.
- **Large text and reflow:** at 200% text and 320 px the toolbar wraps onto more rows; the zoom group moves under More; the pages fit the width. The page's own text scales with the reader's zoom, not the browser's text size.
- **Reduced motion:** no smooth scrolling; the selection's actions fade.

## 12. Sound

| Moment | Cue |
|---|---|
| Copied with its citation | `success`, subtle |
| A contents entry chosen | `navigate`, subtle |
| A failure toast | the Toast's own |
| Opening, paging, Find | silent: reading is quiet (`15-sound.md` §4) |

## 13. Decisions (design)

| # | Question | Decision | Why |
|---|---|---|---|
| B1 | The passage's look | Royal Blue tint with a 2 px Royal Blue edge under it | Royal Blue is evidence (`02-direction.md`); the edge keeps it readable without colour. |
| B2 | Find's look | Warning-hue tint, the current match stronger with an outline | Find is the student's search, not Eulen's evidence: it must not look like a citation. |
| B3 | The reader's title | In the toolbar (h2), the bar keeps the workspace's heading | One h1 per page (the bar's); the title is what is being read. |
| B4 | Selection's actions | Docked at the reader's foot | A34 R9. |
| B5 | Restoring a place | Opens there, says so once, offers the start | Undo over confirmation (`CLAUDE.md` §4.3). |

## 14. Not in this brief, by design

PDF.js 6 (decided 2026-12-10: stay on 5.5.207 until Lector supports 6.x, A §12 F1); saving a selected passage to the Library and a reading position across devices (approved 2026-12-10, built in a follow-up change, A §12 F2, F4); a dark rendering of pages (not built: no renderer recolours text alone while leaving figures and images true, A §12 F3); annotations and highlights the student keeps (the backend has no such record); thumbnails (the page field and Contents cover moving through a file; a strip of thumbnails is the first thing to add if students ask); printing and downloading (the browser's viewer, Open in a new tab, has both).

## 15. Verification

A §14.
