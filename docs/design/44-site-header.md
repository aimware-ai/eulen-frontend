# The marketing site's header: the bar, Product's panel and the narrow menu

status: designed and built 2026-12-20; approved by the founders 2026-12-26; served at every page but Home, which has its own bar. Its panel lists Product's chapters alone: Home's five moments and the still of its demonstration left with the earlier Home, so what §2 and §3 say of them no longer applies, and neither does what §1 says of the contour field and its quiet ground
inputs: `38-site-structure.md` §3, §5, §8, Q14; `43-site-interaction.md`; `components/Sheet.md`; the app's own descriptions of its parts (Tasks, Writer, Library, Settings' memory, `24-study-groups.md` §1)
unknowns: final copy (working copy below, both languages); a real phone; a screen reader
grounding: WCAG 2.4.1, WCAG 2.4.3, WCAG 2.4.7, WCAG 2.4.11, WCAG 2.5.3, WCAG 2.5.8, WCAG 1.4.10, WCAG 1.4.13, WCAG 4.1.2; `[D:HIG-LAYOUT]`

Every page of the site needs a header before Home can go on `/`, and none existed. This builds the one `38-site-structure.md` laid out. It decides the two things that document left to the design: whether the header stays on scroll, and how much weight Start free carries in it.

## 1. The bar (`site/src/components/site-header/SiteHeader.tsx`)

**What it holds.** At the start, the brand (the mark and the name) leads Home. Then Product, Pricing and Institutions. At the end: the other language, Sign in, and Start free.
- **Name.** The brand's link is named "Eulen", the name it shows, so speaking it reaches the link (WCAG 2.5.3).
- **Ways in.** Every item is the app's button recipe (`43-site-interaction.md` §1).
  - The destinations, the language and Sign in are quiet `ghost` buttons, filled only under the pointer.
  - **Start free is ink (`primary`)**, the same as the hero's first way in. So the one emphasized action in the bar is the one the page leads with. Doc 38 left this open (§9, last paragraph); it is decided here.

**Where it lies.** Over the top of the page, on the page's own ground. The hero runs up behind it: the contour field reaches the top edge, and the hero's words start clear of the bar (`--site-header-height`, 4 rem).

**The quiet ground behind its actions** (founder's request, 2026-12-20). The rings recede behind the bar's two groups of buttons, the destinations and the end group, exactly as they do behind the hero's words (`39-site-hero-and-footer.md` §2):
- by three quarters, feathered over 48 px;
- so the actions stand on an almost plain Ivory ground however the rings run under them, in either direction and at any width.

How it works:
- **The mark.** Each group carries `data-field-quiet`. A contour field takes every element so marked as one more quiet box, up to four with the section's words (`contour-field/field.ts`, `renderer.ts`).
- **Following the bar.** The field reads these boxes on every frame it draws, and draws again when a scroll, a transition or a change of size moves one. So the quiet ground follows the bar as it floats, slides away and returns.
- **Fading with the bar.** A floating box hushes the rings only as far as it is on the screen, so no plain band stays behind at the top once the bar has gone.
- **Under the glass.** Over the floating bar's glass the difference is slight, since the glass is already a plain ground.

**On scroll** (decided here). Once the page has scrolled, the bar floats on its own surface.
- It steps out of the way while the visitor reads on, and returns the moment they scroll back up.
- It never leaves while Product's panel or the menu is open, or while focus is in it.
- It follows a scroll of more than 8 px in one direction, so a jittery scroll never flickers it.
- A place reached by its address, a link or the keyboard stops below the bar (`scroll-padding`), so the bar never covers what has focus (WCAG 2.4.11).

The page is long and its grounds are immersive, and a bar fixed over the night and the bridge for its whole length would stand between the visitor and both. Back is still one small scroll up, as visitors expect from the web.

**The ground under it.** The site's grounds change: light, Moments' night, Eulen's blue, the light morning.
- **How it reads the ground.** The bar reads the color drawn under it at the page's very edge, where no window or card reaches. No section has to say what it is.
- **Over a dark ground** (relative luminance under 0.18), it is a dark glass:
  - the night at 72% behind a blur, with Ivory words;
  - the mark in the app's dark brand blue (`--site-brand-on-night`, #4f90f5);
  - the ink button turned Ivory.
- **Over a light ground**, it is the page's Ivory at 88% behind the same blur.
- **Fallback:** where blur is not supported, the glass is solid.
- **Contrast (computed from the mix):** Ivory on the dark glass is about 16:1 over Royal Blue, and more over the night.

**Narrow** (below 58 rem of the header's own width). The bar keeps the brand, Start free and Menu.
- **Why 58 rem.** The bar's parts need about 47 rem with their margins, measured in both languages. The width is in the page's rem, so larger text reaches the menu sooner: doubled text gives the menu at 1024 px.
- **Narrowest:** below 22 rem the name and Start free go to the menu, which holds them too.

**Skip link.** First on the page, seen only once it has focus, it moves focus to `main` (WCAG 2.4.1).

## 2. Product's panel (`ProductPanel.tsx`)

**Layout.** As wide as the page's content, under the bar, over the page, neither dimming nor moving it. Its five columns:
- the Product page's eight chapters in three groups, each a name and a line (Courses and exams joined the third group with Product's page, `52-site-product.md` §5);
- Home's five moments, in Home's order;
- a still of Home's demonstration.

The onward links come under the columns, with Compare plans at the row's end. Below 80 rem the moments and the still go under the chapters.

**The still** (`site/src/assets/showcase/demonstration-{en,ar}.webp`):
- **What it shows:** the thermodynamics and organic-chemistry conversations as Home's demonstration draws them, on the hero's sky.
- **How it was taken:** from the running page with `C:\w\wf-tools\still.cjs`, 720 × 450.
- **Accessibility:** it is decorative (`alt=""`); the link's words name it.
- **Upkeep:** if the hero's showcase changes, the still is retaken.

**Behavior** (`panel.ts`, tested). It is a disclosure, not an ARIA menu: Product is a button with `aria-expanded` and `aria-controls`, and the panel holds ordinary links in lists named by their columns. The columns' titles are paragraphs, not headings, because the header comes before the page's `h1`.

It opens:
- on a press (click, tap, Enter or Space);
- for a fine pointer only, after it rests on Product for 150 ms, so a pointer crossing the bar opens nothing. A press on a panel the pointer opened keeps it open.

It closes:
- on a second press;
- when a fine pointer has been away from the bar and the panel for 300 ms;
- when focus leaves the header, or Tab moves on past the panel to Pricing;
- on a press outside;
- on Escape, which returns focus to Product;
- when one of its links is chosen.

**Other rules:**
- **Not hover-only.** Nothing in it is reachable by hover alone (WCAG 1.4.13).
- **Document order.** It follows Product in the document, so Tab goes from Product into it and on to Pricing.
- **Pre-rendered.** It is in the pre-rendered page whole, hidden, and waits for nothing.

**A place on the same page.** A link to one of Home's moments, or to the demonstration, scrolls there and moves focus to the place's heading, so a screen reader says where the visitor now is (doc 38). The moments and the demonstration now have addresses: `#exam`, `#passage`, `#assignment`, `#courses`, `#unasked` and `#demonstration`.

**Motion.** It appears on `motion.menu-in` (150 ms), fading and settling 0.5 rem, and goes on `motion.menu-out`. Product's chevron turns on `motion.chevron`. Arrows that mean onward point left in Arabic (`eulen-icon-directional`).

## 3. The narrow menu (`SiteMenu.tsx`)

**Built on the app's own Sheet** (`components/Sheet.md`), from the inline end, modal:
- focus moves in, stays inside, and returns to Menu;
- the page behind is inert and does not scroll;
- it closes on Close, Escape, the scrim or a swipe toward its edge.

**Order:**
- **Product**, a disclosure closed at first, holding what the panel holds by name only: the groups, the moments, the demonstration and the onward links;
- **the pages:** Pricing, Institutions and About;
- **the end:** the other language, Sign in, and Start free across the sheet's foot, so the way in stays in reach.

Rows are at least 44 px. Choosing anything closes the sheet. A moment on this page is reached once the sheet has closed and the page is free to scroll, and then takes the focus.

**Sheet change (additive).** The Sheet gains an optional `onOpenChangeComplete` (Base UI's own, passed through) for exactly this. Nothing in the app uses it yet, and it changes nothing for the app's sheets.

## 4. Words (`site/src/pages/header-words.ts`)

| | English | Arabic |
|---|---|---|
| Groups | Ask and understand · Write and practise · Over time, and together | اسأل وافهم · اكتب وتمرّن · مع الوقت، ومعًا |
| Chat | Ask anything, and check the sources behind each answer. | اسأل عن أي شيء، وتحقّق من المصادر وراء كل إجابة. |
| Library and Reader | Your course files in one place, read with me beside you. | ملفات مقرراتك في مكان واحد، تقرؤها وأنا إلى جانبك. |
| Writer | Write essays and reports. Nothing changes until you accept it. | اكتب مقالاتك وتقاريرك، ولا يتغيّر شيء حتى تقبله. |
| Flashcards and quizzes | Make cards or a quiz from your material, and practise. | أنشئ بطاقات أو اختبارًا من موادك، وتمرّن عليها. |
| Dashboard and memory | Your studying in one place, and what I remember, yours to change. | دراستك في مكان واحد، وما أتذكّره عنك، تعدّله متى شئت. |
| Tasks | Hand off work that keeps going while you're away. | سلّم عملًا يستمر وأنت بعيد، ويضع ما يجده في محادثة. |
| Study groups | Share conversations with classmates, and study from the same sources. | شارك محادثاتك مع زملائك، وادرسوا من المصادر نفسها. |

Each line restates what the app itself tells the student:
- **Tasks:** "Hand off work that keeps going".
- **Writer:** "nothing changes until you accept them".
- **Library:** "Add your course files".
- **Memory:** "Change or forget anything here".
- **Study groups:** a group shares the conversations its members started (`24-study-groups.md` §1).
- **Flashcards and quizzes:** the app's own two kinds.

Nothing names a plan. The lines are in Eulen's own voice, "I" and "you" (`38-site-structure.md` §9.1, Q3). Sign in and Start free carry the page's language into the app (`?lang=`, Q8). The moments' names are Moments' own titles, never a second copy.

**The language link** names the other language in itself and goes to the same page in it. It works out the address from the page's own (`language.ts`, tested), and keeps the visitor's query and fragment when followed.

## 5. Found and fixed on the way

With the browser's text size doubled (set through Chromium's own font-size setting, as a reader sets it) at 320 px, Home scrolled sideways. These were not the header's doing; they were fixed here (`CLAUDE.md` §8.1):
- **How Eulen answers:** a window's widest line widened its behavior. Each behavior's column is now bounded.
- **The morning:** any section's widest line widened the whole column. The morning's grid and each section's are now bounded.
- **Institutions:** "universities" ran past its band. Home's headings now break a word longer than the column, hyphenated.
- **"For institutions":** the button could not wrap. The site's ways in (`Action`, `action.css`) now wrap inside the button when a label no longer fits on one line. At every other size they are the app's button, unchanged.

Rendered at 1440 and 390 px after the fixes: no change at the default text size.

The site's silence moved to one module (`showcase/silent.ts`), which the hero's showcase and the menu both call. That is because the menu draws app components that ask for cues, on pages without the showcase.

## 6. Verified, and not

**Behavior, scripted with Playwright** (`C:\w\wf-tools\header.cjs`). Chromium in both languages; WebKit and Firefox in English. Checked:
- **Opening and closing:**
  - a pointer crossing Product opens nothing; resting opens it; a press after that keeps it;
  - leaving closes it; Enter opens it; Tab enters it; Escape closes it and returns focus;
  - Tab past it reaches Pricing and closes it.
- **Places:** a moment's link scrolls there, focuses its heading and closes the panel.
- **Scrolling:** reading on sends the bar away; scrolling up brings it back.
- **Skip link:** moves focus to `main`.
- **Language link:** keeps `?contrast=more#exam`.
- **The narrow menu:**
  - it opens;
  - Product opens inside it;
  - a moment's link closes it, scrolls there and focuses the heading;
  - Escape returns focus to Menu.
- **Grounds:** the dark glass over Moments and How Eulen answers, the light bar over the morning.
- **The quiet ground:** the rings recede behind both groups at the top, in English, Arabic and at 390 px. Once the bar has slid away they run to the top edge again, and they recede again when it returns. Checked in Chromium, WebKit and Firefox.
- **Reduced motion:** no transitions.
- **Forced colors:** system surfaces and edges.

**Console:** no errors, apart from the refused plans request in Firefox, expected with no backend running.

**Engine note.** WebKit does not Tab to links unless the device's setting asks it to, as Safari does by default. It passes the panel by Tab only when that setting is on. Every other check passes in WebKit.

**Large text:** the whole page at 320 px with the text doubled, in both languages: nothing runs past the screen.

**Checks:** `pnpm lint`, the site's typecheck, prettier, 108 tests (the language address and the panel's rules among them), and a production build that pre-renders `/` and `/ar`.

**Not verified:**
- a real phone (touch: a tap opens the panel, and leaving means nothing);
- a screen reader;
- Safari with the Tab-to-links setting on.


Screen-reader, real-phone and low-end-device checks are not required for the site (`38-site-structure.md` §9.1).