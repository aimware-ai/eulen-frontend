# Flashcards and quizzes: design brief

- **Status:** written, approved and built on 2026-12-09 under the founders' delivery assignment of that day: **founder-authorized in advance (2026-12-09 delivery assignment)** (`CLAUDE.md` §2: named once, here). The architecture is `28-flashcards-architecture.md` ("A §n"); its decisions F1–F16 and this brief's B1–B12 (§12) are both covered by that authorization.
- **Inherits:** `01-brief.md` (calm, trustworthy, approachable), `02-direction.md` ("Quiet Editorial": ink on paper, hairlines and spacing group, one accent reserved for Eulen), `04-type.md`, `05-layout.md`, `06-color.md`, `08-interaction.md`, `09-motion.md` (D8: no working light here), `15-sound.md`, `17-character.md`, the component specs in `components/`.

## 1. Why, how, what

- **Why.** Students forget most of a lecture within days, and the study most of them do — re-reading, highlighting — feels like progress while leaving little behind. Two findings are among the most robust in learning science: **retrieving** something from memory strengthens it far more than reading it again (Roediger & Karpicke 2006: a week later, students who tested themselves recalled about half again as much as those who re-studied), and **spacing** reviews over days beats massing them (Cepeda et al. 2006, a meta-analysis of 317 experiments). Neither is obvious from the inside: re-reading feels fluent, testing feels hard. So the product has to make the effective thing the easy thing.
- **How.** A set is something to revisit, not something to scroll past (blueprint §13.2). Every session *asks before it tells*: the student commits to an answer (by recall, a choice or typing) before seeing it, then gets the right answer at once. Each answer feeds a schedule the backend computes with FSRS, the open spaced-repetition model Anki adopted, so "due" means the student's own answers predict they are about to forget — not a streak, a quota or a guess.
- **What.** The surface (§4.1), a set (§4.2), making a set (§4.3), studying (§4.4), the end of a session (§4.5), a past session (§4.6), the other doors in (§4.7), behavior (§5), components (§6), motion (§7), sound (§8), states and words (§9–§10), direction (§11), decisions (§12), accessibility (§13).

## 2. People and moments

| Moment | What the student needs |
|---|---|
| Just read a chapter or got a long answer | to turn it into questions in one step, from where they are |
| A few minutes between classes | to see what's due and clear it, on a phone, one-handed |
| The night before an exam | to go through a whole set, then only what they missed |
| Unsure whether they really know it | to say so, and have that count differently from knowing |
| Their typed answer was right in other words | to overrule the comparison honestly, and have the record say they did |
| Coming back after a week | to see which sets need them, without being scolded for the gap |

## 3. Emotion, applied

**Calm:** one card at a time, the rest of the workspace out of view; no timers, no streaks, no confetti. **Trustworthy:** every number is a count of the student's own answers; "due" is explained in one place in plain words. **Approachable:** a wrong answer is information, never a failure — its words are "Not quite", its sound the gentle "needs a look", and the right answer is right there.

Borrowed, where it serves: from **aviation checklists**, one item in view, an explicit response to each, nothing skipped by accident; from **game design**, a tight loop of act → immediate, specific feedback → next, with the end of a session as a clear "peak-end" that shows what changed; from **reading research**, a measure of about 60–70 characters for prompts and answers, generous leading, and prompts set larger than the surrounding UI.

## 4. Composition

### 4.1 The surface (`/cards`)

- Bar heading "Flashcards". At the top, **New set** (primary, ink).
- **What's due**, when anything is: one Card with "{count} cards due" (the backend's `total_due`), a line "From your sets, mixed together so you practice telling them apart.", and **Review due cards**. When nothing is due, this card is absent; no "all caught up" praise.
- **What was missed**, when anything was: one line, "{count} cards you last got wrong", with **Go over them** (§4.9). Quieter than what is due, and absent when there is nothing.
- **A study session**, when there is more than one kind of thing to study: one line, "Have a few minutes? Study what matters most now, in one session.", with **Start a study session** (`46-courses.md` §6.1).
- **The sets**, newest first, as rows (not cards: hairlines group them, 02-direction §6.3). Each row: the title (the row's link), then one meta line: kind ("Flashcards", "Quiz" or "Key terms") · "{count} cards" · the schedule ("{n} due", "{n} not studied yet" and, with nothing due, "Next review {relative}": only the parts that are true). "{n} due" is a Badge (words, not color alone). At the row's end, beside the link and never inside it, the set's menu (⋯, named "More for {title}"): the set's course (`46-courses.md` §4.3.1), "Rename", "Export as CSV", "Share with a group…" for a student who may post in one (`24-study-groups.md` §4.8) and "Delete set", the same menu, words, confirmation and toasts as on the set's page (§4.2, §5), so neither needs the set opened first.
- More than one page: "Show more" at the end.

### 4.2 A set (`/cards/$setId`)

- The bar's heading stays "Flashcards" (the workspace names the section, as the Library's items do); the set's title is the page's own heading. Under it the meta line (kind · count · created date) and, when the set was made from something, "Made from {Library item title}" or "Made from an answer", linking there; a set made from chosen pages names them ("Pages 12–20").
- **The primary action**: "Review {n} due" when some are due, with "Study all" beside it (secondary); otherwise "Study" (all). The set's menu (⋯): its course (`46-courses.md` §4.3.1), "Rename", "Export as CSV", "Share with a group…", "Delete set".
- **The schedule**, one line: "{due} due · {new} not studied yet · Next review {relative}" (only the parts that are true), and a Disclosure "How reviews are scheduled" holding the explanation (§10).
- **Each card** shows its question, its answer, why and where from (§4.8), and its schedule. Its menu (⋯, "More for card {n}"): **Edit card**, **Ask Eulen about this** (a new chat with the question and answer in the draft, nothing sent), **Remove card** (confirmed: it cannot be undone). **Add a card** follows the last one.
- **Key terms** read as a glossary: the tab is "Terms", in alphabetical order for the reader's language, with **Find a term** over the terms and their meanings.
- **Tabs:** "Cards" and "History" (Tabs with the sliding highlight, D31).
  - Cards: each card in order: the prompt, then (for a quiz) its kind and its choices, the answer, and its status ("Due now", "Next review {relative}", "Not studied yet").
  - History: each session, newest first: its date, "{score} of {total}", and what it covered ("Whole set", "Retake", "Part of the set": a review of due cards is saved as part of each set); each a link to that session.

### 4.3 Making a set (`/cards/new`)

Two tabs: **From your material** and **Write your own**.

- *From your material:* the source (named and changeable when a link chose it; otherwise "Choose from your Library": a search field and a list of matching items, one chosen), for a file, **Pages** ("The whole file", or "Only some pages" with a first and a last page inside the file's own length), **Kind** (radio: Flashcards — "A question on the front, the answer on the back. You say whether you knew it."; Quiz — "Multiple-choice and short-answer questions, checked for you."; Key terms — "The words to know, each with what it means in your source."), **How many cards** (Number Field 1–50, default 10), **Title** (optional; "Leave empty to use the source's title"). **Make set**. While it runs, Make set is busy ("Making…") and a status line says "Making {count} cards from “{source}”. You can keep using Eulen meanwhile." When it's ready: on this page, the set opens; elsewhere, a toast "“{title}” is ready" with **Open**.
- *A plan without making from material* (`card_generation` false, F17): the screen opens on Write your own; From your material says "Making sets from your material isn’t part of your plan" / "إنشاء المجموعات من موادك ليس ضمن خطتك", "You can write your own set on any plan. The plans that also make sets from your material are in the comparison." / "يمكنك كتابة مجموعتك بنفسك على أي خطة. والخطط التي تُنشئ المجموعات من موادك أيضًا موجودة في المقارنة.", and See plans / عرض الخطط.
- *Write your own:* **Title**, then rows of **Question** / **Answer** (Textareas), "Add card", each row's "Remove card {n}". **Save set**. Rows left entirely empty are ignored; a half-filled row says what's missing.

### 4.4 Studying (`/cards/$setId/study`, `/cards/review`)

`/cards/review?course=<id>&exam=<id>` goes through the cards to review before an exam (`46-courses.md` §4.5): **Cards for your exam**.

A focused layer over the workspace: the rail and bar step back; a thin top bar holds **Leave** (×, Esc), the set's title (or "Due cards"), and "{position} of {total}". One column, prompts in the reading measure.

- **Flashcard:** the prompt. **Show answer** (Space). Then the answer appears beneath a hairline, the prompt staying in view to compare, and two buttons: **Missed it** (1) and **Got it** (2).
- **Multiple choice:** the prompt; the choices as large radio rows numbered 1–n; the **I'm guessing** checkbox; **Check** (Enter). Then: the student's choice marked "Your answer" with ✓ or ✗ and "Right" or "Not quite"; the right choice marked "Right answer". **Next** (Enter).
- **Short answer:** the prompt; **Your answer** (a field whose direction follows what is typed); **I'm guessing**; **Check** (Enter). Then "Right", or "Not quite" with "Your answer" and "Expected" side by side and **I had it right**. **Next** (Enter).
- **Why, and where from** (§4.8) come with the answer, in every kind.
- **Look back at the last card** (after the first) shows it with its answer and no grades; **Back to where you were** returns. It changes nothing already answered.
- Each shortcut is shown on its control as a `kbd`, except on a touch screen with no hover (`(hover: none) and (pointer: coarse)`), where no key exists to press.

### 4.5 The end of a session

Saving happens on the last Next. Then the summary, the session's peak-end:
- "{score} of {total}" large, with "Session saved" above it.
- **Missed** (when any): each missed card's prompt and the right answer.
- **Your guesses** (when any were marked): "You marked {guessed} as guesses. {right} of them were right." and, when cards answered without "I'm guessing" were wrong: "{count} you were sure of were wrong. Those are the most worth another look."
- **Next:** "Next review of this set: {relative}" (from the set as the backend now reports it).
- Actions: **Retake the {count} missed** (primary when any were missed; not for a review across sets), **Go over them in chat** (when any were missed; also on a past session, 2026-12-22: opens a new chat with up to 10 misses, the student's answers and the right ones in the draft, about the set's course where it has one; nothing is sent), **Back to the set** / **Back to Flashcards**.

### 4.6 A past session (`/cards/$setId/attempts/$attemptId`)

Heading: the date; "{score} of {total}", what it covered. Each card: the prompt, "Your answer: …" (quiz), the verdict ("Right", "Missed", "Right, by your call" for an override), "Guessed" where marked, and the right answer. **Retake the {count} missed** when any were.

### 4.7 The other doors in

- **The rail:** "Flashcards" (Lucide `GalleryVerticalEnd`), after the Library.
- **A Library item's page:** "Make flashcards", and "Sets from this item" listing any made from it.
- **The reader:** a section of the file's contents makes a quiz from its pages; selected text makes a card (`35-reader.md` §5.2, §5.4).
- **An answer's actions:** an icon button "Make flashcards from this answer" beside Copy.
- **Plans:** a comparison row "Flashcards and quizzes": "Made from your material, or written by you" / "تُصنع من موادك، أو تكتبها بنفسك" where the plan makes sets (`card_generation`), "Written by you" / "تكتبها بنفسك" where it only writes them (`card_sets`).

### 4.8 Why, and where from

Under an answer, wherever one is shown: **Why**, a sentence or two on why it is right; then the source's own words as a quotation, "From {title}" and **See page {n}**, which opens the reader there (in a new tab during a session, so looking a page up never ends it). A file the student no longer has keeps the words and loses the link. A card with neither shows nothing: no empty label, no "no source".

**From a retracted paper** (founders, 2026-12-31): the "Retracted paper" badge stands after the title, here and after "Made from {title}" (§4.2), as `eulen-backend` reports it (`components/Source.md`). It is said before a set is made too: under the item in the source list, and beside a source a link chose (§4.3).

### 4.9 Going over misses (`/cards/review?missed=true`)

The cards whose last answer was wrong, whenever each is next due, most recent first, titled "Cards you last got wrong". It does not ask how much time there is: the list is already short and chosen. It is saved and scheduled as any review is, and a card answered right leaves the list. A course's page opens it for that course alone.

### 4.10 What a conversation missed

**Save what I missed**, in a student's own private conversation: always in its More menu, and under the newest answer where they are studying (Teach-back was used, or it is a course's conversation, from their second message). It opens a dialog that says what it does and that it uses some of the allowance; nothing is read until **Find them**.

- **What is found** is a list to check, every one ticked: the question or idea, "You wrote: …" in the student's words, how many times they missed it before, and the card to be made, which they can change. One they already have a card for says so, and that card is marked missed instead of a second being made.
- **Save** keeps the ticked ones as cards answered wrong once, in the conversation's set ("Made from a conversation"), so they lead **Going over misses**, the course's next step and exam preparation.
- **Nothing new:** "Nothing new to go over here." **A very long conversation:** "This conversation is long, so only its newest part was read." **A failure** says why, and leads to Plan and usage where the allowance is the reason.
- Closing keeps what was found while the tab is open and nothing newer was said, so it is never paid for twice.

## 5. Behavior

- **Asking before telling** is the whole design: no control reveals an answer before the student commits (Show answer is the commitment for a flashcard).
- **Checking** a quiz answer asks the backend (A §6.2) and answers within a few hundred milliseconds; Check is busy meanwhile and input stays where it is. A failed check says so under the card with Try again; nothing is lost.
- **Immediate feedback, always with the right answer** (F4). The student can't change an answer after Check; Next moves on.
- **"I'm guessing"** is optional and off by default for every card; it is a fact the student volunteers, never asked of them (F6).
- **Leaving early** with unsaved answers asks once (A §8.4); with none, it just leaves.
- **Saving failed** keeps the session on screen with "We couldn't save this session" and Try again; the same request is sent again.
- **Order:** a set's whole-set session and a retake are shuffled once at the start; due and cross-set sessions keep the backend's order.
- **Making a set** is never cancelled from the client: the backend would still make (and charge for) it. The status line says the student may leave.
- **Delete** confirms in a Modal (F11); Delete set is busy while it runs; on success, the list, with a toast "Set deleted". From the set's page that means going to the list; from a row in the list the student stays there, the row leaves once the list is read again, and focus goes to the set that follows it (else the one before it, else New set), never to the page.

## 6. The components this needs

Existing: Button family (with `kbd` hints in their content), IconButton, Card, Badge, Tabs (D31), Modal, Disclosure, Dropdown, Field/Input/Textarea, Number Field, Radio, Checkbox, StateMessage, Placeholder, Toast, Tooltip, the Answer renderer (F14). New: **Kbd** (`components/Kbd.md`): a small keycap showing a shortcut, decorative to assistive technology (the shortcut is in the control's `aria-keyshortcuts`). Everything else is composition inside `src/features/cards/`.

## 7. Motion

| What | Purpose | Motion | Reduced |
|---|---|---|---|
| The answer revealed | causality: it came from the press | fade and 0.25 rem rise, `motion.duration.feedback` | fade only |
| A verdict | feedback | the ✓/✗ and its words fade in with the answer; no shake, no bounce | same, no movement |
| Next card | orientation | the card cross-fades, 150 ms; input is accepted at once | instant |
| The focused layer entering/leaving | orientation | the layer fades in (surface enter), out faster | instant |
| Summary score | status | `RollingNumber` counts to the score once | the number, still |

No 3D flip: it hides the prompt while the answer is read, and it is the most decorative choice available (09-motion purpose test). No working light (D8).

## 8. Sound

By job (15-sound §4): Show answer `open` subtle; a choice `select`; Check `tap`; a right answer `success` subtle; a wrong one `warning` subtle (it needs a look — it is not an error); a session saved `success`; a set ready `ready`; a refusal or failure `error`; Leave `close`.

## 9. States and their words

| Where | State | English | Arabic |
|---|---|---|---|
| Surface | loading | rows held by Placeholders | |
| | empty | No sets yet / Make flashcards or a quiz from something in your Library, or write your own. / New set | لا توجد مجموعات بعد / أنشئ بطاقات أو اختبارًا من شيء في مكتبتك، أو اكتب بطاقاتك بنفسك. / مجموعة جديدة |
| | failed | We couldn't load your sets / Try again | تعذّر تحميل مجموعاتك / حاول مرة أخرى |
| | offline | You're offline. This list may not be up to date. | أنت غير متصل. قد لا تكون هذه القائمة محدَّثة. |
| | more failed | We couldn't load more / Try again | تعذّر تحميل المزيد / حاول مرة أخرى |
| | due | {count} cards due / From your sets, mixed together so you practice telling them apart. / Review due cards | {count} بطاقة مستحقة للمراجعة (plural forms) / من مجموعاتك، ممزوجة معًا لتتدرّب على التمييز بينها. / راجِع البطاقات المستحقة |
| A row | schedule | {count} due · {count} not studied yet · Next review {when} | {count} مستحقة · {count} لم تُدرس بعد · المراجعة التالية {when} |
| A set | missing | This set isn't here / It may have been deleted. / Back to Flashcards | هذه المجموعة غير موجودة / ربما حُذفت. / العودة إلى البطاقات |
| | failed | We couldn't load this set / Try again | تعذّر تحميل هذه المجموعة / حاول مرة أخرى |
| | actions | Review {count} due / Study all / Study | راجِع {count} مستحقة / ادرس الكل / ادرس |
| | source | Made from {title} / Made from an answer | مصنوعة من {title} / مصنوعة من إجابة |
| | history empty | No sessions yet. When you study this set, each session is kept here. | لا توجد جلسات بعد. عندما تدرس هذه المجموعة، تُحفظ كل جلسة هنا. |
| | delete | Delete “{title}”? / Its {count} cards, your history with it and its review schedule will be deleted. This can't be undone. / Delete set / Cancel / Set deleted / We couldn't delete this set. | حذف «{title}»؟ / ستُحذف بطاقاتها البالغة {count} وسجلّك معها وجدول مراجعتها. لا يمكن التراجع عن ذلك. / احذف المجموعة / إلغاء / حُذفت المجموعة / تعذّر حذف هذه المجموعة. |
| | export | Export as CSV / Exporting… / We couldn't export this set. | صدّر بصيغة CSV / جارٍ التصدير… / تعذّر تصدير هذه المجموعة. |
| Making | making | Making… / Making {count} cards from “{source}”. You can keep using Eulen meanwhile. | جارٍ الإنشاء… / جارٍ إنشاء {count} بطاقة من «{source}». يمكنك متابعة استخدام Eulen في هذه الأثناء. |
| | ready | “{title}” is ready / Open | «{title}» جاهزة / فتح |
| | refused | the backend's words, then See plan and usage | كلمات الخادم، ثم عرض الخطة والاستخدام |
| | failed | We couldn't make this set. / Try again | تعذّر إنشاء هذه المجموعة. / حاول مرة أخرى |
| | no source | Choose something from your Library first. | اختر شيئًا من مكتبتك أولًا. |
| Writing | invalid | Give the set a title. / Card {n} needs a question and an answer. / Add at least one card. | أعطِ المجموعة عنوانًا. / البطاقة {n} تحتاج إلى سؤال وإجابة. / أضف بطاقة واحدة على الأقل. |
| Studying | flashcard | Show answer / Missed it / Got it | أظهر الإجابة / لم أعرفها / عرفتها |
| | quiz | I'm guessing / Check / Checking… / Right / Not quite / Your answer / Right answer / Expected / I had it right / Next | أنا أخمّن / تحقّق / جارٍ التحقق… / صحيح / ليس تمامًا / إجابتك / الإجابة الصحيحة / المتوقَّع / إجابتي صحيحة / التالي |
| | check failed | We couldn't check your answer. / Try again | تعذّر التحقق من إجابتك. / حاول مرة أخرى |
| | nothing due (with Eulen, `sleeping`, as across every set's due cards) | Nothing is due in this set / Cards come back here when it's time to review them. / Study all | لا شيء مستحق في هذه المجموعة / تعود البطاقات إلى هنا عندما يحين وقت مراجعتها. / ادرس الكل |
| | leave | Save the {count} cards you've answered? / They'll count toward this set's review schedule. / Save and leave / Leave without saving / Keep studying | هل تحفظ البطاقات التي أجبت عنها ({count})؟ / ستُحتسب في جدول مراجعة هذه المجموعة. / احفظ وغادر / غادر دون حفظ / تابع الدراسة |
| | saving / failed | Saving… / We couldn't save this session. Your answers are still here. / Try again | جارٍ الحفظ… / تعذّر حفظ هذه الجلسة. إجاباتك ما زالت هنا. / حاول مرة أخرى |
| Summary | | Session saved / {score} of {total} / Missed / Your guesses / You marked {guessed} as guesses. {right} of them were right. / {count} you were sure of were wrong. Those are the most worth another look. / Next review of this set: {when} / Retake the {count} missed / Back to the set / Back to Flashcards | حُفظت الجلسة / {score} من {total} / ما أخطأت فيه / تخميناتك / وضعت علامة التخمين على {guessed}. أصبت في {right} منها. / {count} كنت واثقًا منها كانت خاطئة. هذه أجدر ما تعود إليه. / المراجعة التالية لهذه المجموعة: {when} / أعد ما أخطأت فيه ({count}) / العودة إلى المجموعة / العودة إلى البطاقات |
| A past session | | Whole set / Retake / Part of the set / Right / Missed / Right, by your call / Guessed | المجموعة كاملة / إعادة / جزء من المجموعة / صحيح / خطأ / صحيح، بحكمك / تخمين |

Every count uses ICU plural rules (Arabic's six forms); every date and relative time is `Intl`-formatted in the interface's locale (Arabic-Indic digits, `FRONTEND_TECH_STACK.md` §5.4). The full catalog is `src/features/cards/messages.ts`; it is the source of truth for wording, and this table its summary.

## 10. Words: one term per thing

**Set** (مجموعة) for a set of any kind; **Flashcards** (بطاقات) and **Quiz** (اختبار) for its kind; **card** (بطاقة) for one item of either kind; **due** (مستحقة) for a card the schedule says to review now; **session** (جلسة) for one pass; **review** (مراجعة) for studying due cards. The explanation behind "How reviews are scheduled":

> Each time you answer a card, Eulen estimates when you're likely to start forgetting it and brings it back just before then. A right answer sends a card further out; a miss, or a right answer you marked as a guess, brings it back sooner. Cards you haven't studied yet wait until you study the set.

> كلما أجبت عن بطاقة، يقدّر Eulen متى يُرجَّح أن تبدأ في نسيانها، ويعيدها إليك قبل ذلك بقليل. الإجابة الصحيحة تُبعد موعد البطاقة، أما الخطأ، أو الإجابة الصحيحة التي وضعت عليها علامة التخمين، فيقرّب موعدها. والبطاقات التي لم تدرسها بعد تنتظر حتى تدرس المجموعة.

It names no model or provider (`CLAUDE.md` §6.1): "estimates" is what the student can check against their own experience.

## 11. Direction and mixed text

Each prompt, answer and choice is isolated (`dir="auto"` through the Answer renderer and `bdi` for titles), so an English term in an Arabic set, or a formula, reads in its own direction; code and math stay LTR. The focused layer, the choice numbers and the progress mirror with the interface; ✓/✗ do not mirror. Arabic prompts use the Arabic reading role's size and leading (04-type), no letter-spacing.

## 12. Decisions (design)

| # | Decision | Choice | Why |
|---|---|---|---|
| B1 | The surface's name | "Flashcards" (البطاقات) | The word students search for; quizzes live inside it as a kind. "Study sets" would collide with "Study groups" in Arabic (مجموعات الدراسة). |
| B2 | Rows, not cards, for sets | Rows with hairlines | 02-direction §6.3; titles of any length in two languages. |
| B3 | No flip animation | Reveal beneath, prompt kept | Comparing prompt and answer is the point; motion purpose test. |
| B4 | Focused layer | Over the workspace, not a new page frame | One card in view (the checklist principle); the workspace's place is kept behind it. |
| B5 | Shortcuts shown | `kbd` on controls, except on touch-only screens | Visible accelerators, never required, no space taken from touch layouts (`CLAUDE.md` §4.3). |
| B6 | "Not quite" | The words for a wrong answer | Information, not a judgment; approachable. |
| B7 | Sound of a wrong answer | `warning` subtle | "Needs a look", not "something broke" (15-sound §2). |
| B8 | No praise, no streaks, no confetti | — | Honesty and calm; the score and the next review are the reward. |
| B9 | Due card on the surface only when something is due | — | Never "all caught up" pressure or celebration. |
| B10 | The character | `idle` with no sets, `sleeping` when nothing is due, `completed` beside a session's "Saved" | Each is what the data says: nothing yet, nothing to do now, the work saved (`17-character.md` §4, E3). |
| B11 | Card content | The Answer renderer | Markdown, math and code render as in answers, isolated by direction. |
| B12 | Kbd | A new component with a spec and a playground section | Three screens need it; a one-off style would drift. |
| B13 | Edit and remove on the set's page, not during a session | — | A session is for answering; changing a card there would lose the place. |
| B14 | One Ask about a card | On the set's page; after a session, **Go over them in chat** covers the misses together | Two ways to ask the same thing side by side would only be a choice to make. |

## 13. Accessibility

- Study mode: the layer is a modal `dialog` named by its heading, the set's title (or "Due cards"), focus moved to the prompt's heading on each card, and the position announced politely ("Card 3 of 12"). Choices are a native radio group; Check, Show answer and the grades are buttons with `aria-keyshortcuts`. Feedback is announced politely in words ("Right." / "Not quite. The right answer is …"). ✓/✗ are paired with words; nothing relies on color.
- Shortcuts are ignored while focus is in a text field (except Enter to Check), and never override the screen reader's own keys.
- A set's row is a list item holding two siblings, its link and its menu button; the menu button is named for its set ("More for {title}", the title isolated in its own direction).
- Targets ≥ 44 px; choice rows are full-width targets; the layer reflows at 320 px and 200% text, with controls wrapping beneath the card rather than pinned.
- Forced colors: verdicts use system colors with their icons; the focused layer's edge is a border, not a shadow.
- Reduced motion: §7's reduced column.
