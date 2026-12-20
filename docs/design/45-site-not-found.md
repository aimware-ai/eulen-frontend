# The marketing site's Not found page

status: built 2026-12-20 on the agent's initiative, from the structure the founders approved (`38-site-structure.md` §4, §5; wireframe sheet 09); for the founders' review; on its review address only (`/preview/not-found`, `/ar/preview/not-found`), not yet served with the 404
inputs: `38-site-structure.md` §4, §5, §10; wireframe sheet 09; `44-site-header.md`; `39-site-hero-and-footer.md` §5; `site/server/Caddyfile`; TanStack Start's pre-rendering
unknowns: final copy (working copy below); a screen reader
grounding: WCAG 2.4.1, WCAG 2.4.2, WCAG 2.4.4, WCAG 2.5.8, WCAG 1.4.10, WCAG 3.1.1

Today the server answers an address with no page with a bare status line ("404 Not Found"). Doc 38 asks for a page in each language instead, "one sentence and the way on, with the full header and footer" (§5, §10). This builds that page.

## 1. The page (`site/src/components/not-found/NotFound.tsx`)

**What it holds, in order** (sheet 09):
- **The heading:** one sentence saying there is no page at this address. It is the page's only `h1`.
- **The way on:**
  - Home, the page's one emphasized action, in ink (`primary`);
  - Product and Pricing, the two pages most looked for, as quiet `outline` buttons.

All three are the site's ways in (`Action`), so they keep the app's button states and wrap their labels at the largest text sizes (`44-site-header.md` §5).

**Around it.** The full header and footer, so every other page is one step away: the bar with Product's panel, the narrow menu, the skip link, and the footer with its signature band.

**How it is set:**
- **The heading** is in Home's heading voice: the wordmark's serif in English, the interface face in Arabic, which takes no letter-spacing.
- **Its place** is the hero's: clear of the header that lies over the page's top, at the reading start.
- **The section** holds most of the first screen, so the footer comes after a pause rather than straight under one line.
- **Ground:** the page's own Ivory. No field and no Eulen here: the footer's Eulen is the page's only figure.

## 2. Words (working copy, `site/src/preview/NotFoundReview.tsx`)

| | English | Arabic |
|---|---|---|
| Heading | There's no page at this address. | لا توجد صفحة على هذا العنوان. |
| Home | Go to Home | اذهب إلى الصفحة الرئيسية |
| Product | Product | المنتج |
| Pricing | Pricing | الأسعار |

**Why these words:**
- **The sentence** says what happened in the visitor's terms: an address with no page. It does not guess why (mistyped, moved), and it does not apologize at length.
- **"Go to Home"** names where the button leads. It says "Go", not "Back", because a visitor who followed a link from elsewhere has never seen Home.
- **Product and Pricing** carry the same labels as in the header, so the same destination reads the same everywhere.

## 3. Serving it with the 404: not yet, and how

**Why it isn't served yet.** Its header, its footer and its way on link to Product, Pricing, Institutions, About, Privacy and security and the legal pages. None of these exists yet, so served today the page would lead to more of itself. Pre-rendering also follows every link it finds and fails the build on a missing page (TanStack Start's `prerender`: a response that is not OK throws while `failOnError` is on). That is why the header and footer are drawn on review pages only so far (`44-site-header.md`). The page goes live with them, once those pages exist.

**How it is served then:**
1. **Pre-rendering.** Each language's page is pre-rendered from a route that answers 200, as `/404.html` and `/ar/404.html` (`autoSubfolderIndex: false` for those two). A route that throws `notFound()` cannot be used: it answers 404, and pre-rendering refuses it.
2. **The server.** `site/server/Caddyfile` answers a 404 with the page of the address's language:
   - in `handle_errors 404`, an address under `/ar` is rewritten to `/ar/404.html` and any other to `/404.html`;
   - `file_server` then serves it with `status 404` and `Cache-Control: no-store`, so it is never cached as a page;
   - the two files' own addresses answer 404 too, so the page is never indexed as a page of its own;
   - every other error keeps the bare status line.
3. **The content policy.** The policy's script and style hashes come from every `.html` file the build writes (`site/build-tools/server-artifacts.ts`, `htmlFiles`), so the two pages are covered without a change there.
4. **The page's title** says the same as the heading, in its language (WCAG 2.4.2).

## 4. Verified, and not

**Rendered and inspected:** English and Arabic, at 1440 and 390 px. Nothing runs past the screen, and the console is clean.

**Behavior, scripted in Chromium, WebKit and Firefox:**
- The skip link is first and moves focus to `main`. WebKit Tabs to links only when the device's setting asks it to (`44-site-header.md` §6).
- The header's and the footer's language links go to the same page in the other language.
- The three ways on lead where their labels say.

**Not verified:** a screen reader; a real phone. Serving it with the 404 (§3) is not built.


Screen-reader, real-phone and low-end-device checks are not required for the site (`38-site-structure.md` §9.1).