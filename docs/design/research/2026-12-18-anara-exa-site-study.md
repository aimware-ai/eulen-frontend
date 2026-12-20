# Study: anara.com and exa.ai, read for the marketing site's structure

status: complete 2026-12-18; §6, §7 and §9 amended 2026-12-19 for the founders' instructions of that day (a large menu and alternating moments taken; the admin section removed)
inputs: anara.com (home; `/product`, `/pricing`, `/benchmarks`, `/updates`, `/security`, `/faqs`, `/contact-sales`, `/love`, `/blog`; its Resources and language menus; the home page again in Arabic, chosen from its language menu) and exa.ai (home; `/pricing`, `/about`, `/customers`, `/products/websets`, `/research`, `/careers`, `/blog`, `/security`; its Products, Solutions and Resources menus), each opened on 2026-12-18 in Chromium (Playwright 1.65) at 1440 × 900 and, for both home pages and both pricing pages, at 390 × 844 as a phone. Every page was scrolled through to load what it loads late, then captured screen by screen and whole, with its text and an outline of its landmarks, headings, links, buttons and images with their positions on the page. Exa's cookie notice was refused before capturing, so that it covered nothing.
unknowns: **Logged-out views only; no source code was read.** Motion was seen in still frames, and nothing was interacted with beyond opening menus and choosing Anara's Arabic. Exa's live search demonstration did not run in the automated browser ("We couldn't verify your browser"), so only its frame was observed. Both sites change often; this is what they showed on 2026-12-18.

Evidence behind `38-site-structure.md` and its wireframes (`site-wireframes/`). The pages' content was read as data, and nothing was copied. Eulen takes "patterns yes, identity no" from Anara (`FRONTEND_TECH_STACK.md` §6.1); the same applies to Exa.

## 1. What was read

| Page (1440 px wide) | Height | Words | Parts, top to bottom |
|---|---|---|---|
| anara.com | 11,287 px | 1,787 | 14 |
| anara.com/pricing | 7,898 px | 892 | 10 |
| anara.com/product | 8,188 px | 1,382 | 12 |
| exa.ai | 10,072 px | 1,633 | 13 |
| exa.ai/pricing | 6,811 px | 1,374 | 13 |
| exa.ai/products/websets | 7,826 px | 1,825 | 10 |
| exa.ai/about | 4,476 px | 441 | 7 |

The other pages were long-form or grid pages, described in §2 and §3. At 390 px, the home pages were 16,195 px (Anara) and 10,035 px (Exa) tall, and the pricing pages 10,696 px and 14,568 px.

## 2. anara.com, observed

**Home**, in order:

1. **Header**: the name; six links (Product, Pricing, Benchmarks, Updates, Resources as a menu, Contact); at the end, a language menu, Log in and Sign up. It stays at the top, gaining a hairline once the page scrolls.
2. **Hero**: the headline at the start (two lines), the supporting sentence at the end, level with its second line; Sign up and Contact sales under the headline. Faint text fills the margins.
3. **A product window**: the full app (a sidebar of folders, a table of papers, a chat answering with its progress: "Thought", "Searched the web", "Searching PubMed…"), as wide as the content.
4. **Logos**: seven universities and companies.
5. **A statement**: one large paragraph, its first sentence darker than the rest.
6. **Three capabilities**, each a small piece of the interface above a title and one sentence.
7. **Benchmarks**: "the most accurate AI for science", a list of measures at the start, bars comparing Anara with named competitors at the end, and "See all benchmarks".
8. **Five numbered features** (01–05), each the same: number, title, one sentence, Learn more, and a grid of six sub-features at the start; a large piece of the interface at the end, running off the page's edge.
9. **API**: a ruled panel with feature pairs and code samples in three languages.
10. **Testimonials**: a three-column wall of quotes with first names and roles; View more.
11. **Security and integrations**: certifications as a grid, then some 23 integrations as a grid of logos.
12. **What's new**: three dated updates on a line; See all updates.
13. **Closing**: a centered headline with Sign up and Contact sales.
14. **Footer**: the name and a line, then six groups of links (Workspace, API platform, Resources, Company, Legal, Socials), certifications and the copyright.

The content is 1,168 px wide (136 px margins). Each part holds one idea; text is one or two sentences per item and the interface carries the explanation.

**Inner pages** share one frame: the same header, then either a single reading column (Updates, with dates in the margin; Security, with a contents box; FAQs, one long list of questions) or a grid (Blog, with category filters; the wall of love), and every page ends with the home page's closing and footer. Contact sales is split: three reasons at the start, the form at the end. Benchmarks repeats the home page's comparison per measure.

**Pricing**: the headline at the start with Monthly and Yearly at the end ("Save 20%"); four plans (Free, Plus, Pro marked "Popular", Max with a 5× and 20× switch), each a price, "Everything in X, plus:" and a list, its button at the bottom; "View all plans and features"; the logos, testimonials, benchmarks and a ten-question FAQ again; then a comparison table whose row of plan names and buttons stays in view, with grouped rows whose names are underlined with dots (each explains itself).

**Menus**: Resources is a plain list of eight, outside links marked with an arrow. The language menu lists 32 languages, Arabic among them.

**At 390 px**: Log in, Sign up and a menu button stay in the bar. In the hero the actions move above the supporting sentence. The product window shrinks to its chat. The comparison table scrolls sideways, about one and a half plan columns visible at a time.

**How it persuades**: an outcome and its proof ("shows its work"), numbers ("4× more accurate", "300M papers"), competitors named in its benchmarks, logos, testimonials and certifications.

## 3. exa.ai, observed

**Home**, in order:

1. **An announcement bar** (a funding round), dismissible.
2. **Header**: the name at the start, five links in the middle (Products, Solutions and Resources as large menus; Docs; Pricing), Sign in, Contact sales and Sign up at the end. Over the hero's colored field at first, then on white.
3. **Hero** on a full-width field of color: a centered serif headline, one sentence, one action, and a live search (six categories as tabs, a field, Search or Agent, a speed setting, the code behind it).
4. **Customers**: one centered sentence with a user count, then a 6 × 2 grid of logos, some linking to stories.
5. **"All the data"**: the headline, a paragraph and an action at the start; a cloud of website thumbnails at the end; then the kinds of data as a list, two large numbers and a code sample.
6. **"All-in-one search API"**: a centered headline and action; three features as a ruled list at the start, a highlighted document at the end.
7. **Research at scale**: the headline; a full-width field with live counters ("searches completed today") over a network drawing; a paragraph and three large numbers.
8. **Security**: a band of color with six certifications and agreements, each a drawn badge and a sentence.
9. **Benchmarks**: four tabs and a cost-against-quality chart with named competitors.
10. **A thesis**: a projection chart of searches by agents against people, to 2030.
11. **Testimonials**: a carousel, a quote and a story link at the start, video at the end, "01/06".
12. **Questions**: the heading at the start, ten questions at the end, each answer ending in a link.
13. **Closing**: AI companies' marks above "Give your agent the world's data" over an animated globe; then a footer band with a statement, four groups of links (in brackets), a newsletter field, the copyright and social icons.

The layout runs full width (24 px margins). Numbers appear in nearly every part.

**Inner pages**: Pricing has a promotion above its headline, use cases as links, a 4-plan grid whose cards name their audience ("FOR INDIVIDUALS") with full-width buttons and "Everything in X, plus:", rows of what every plan includes and works with, a startup band, product prices, detailed price tables and grants. About opens with a letter from the chief executive, then the company's figures, team and investors. Customers is a grid of quotes with "Read case study". Websets, a product page, alternates text and pictures from side to side, then offers use cases as tabs, integrations, a pricing summary and questions. Research and Blog are grids of image cards; Careers lists roles under filters; Security is a long policy in one column.

**Menus**: each a panel of items, every item with an icon and a one-line description; Resources adds a featured article with its image.

**At 390 px**: the name and a menu button only. The hero's headline moves to the start and the action above the sentence. The logos become two columns, security an accordion, price tables lists of labels and values, and the footer's groups accordions.

**How it persuades**: scale in numbers (documents, developers, petaflops, live counters), customers, investors, benchmarks against named competitors and a thesis about the future. A link to `llms.txt` invites AI agents to read the site.

## 4. What both do

- A claim, then the product proving it, straight away: a full app window (Anara), a live search (Exa).
- Social proof early (logos), and again later (testimonials, stories).
- Numbers as evidence, and benchmarks that name competitors.
- Certifications as a trust block.
- Questions near the end, as disclosure rows.
- One closing band and footer on every page, the footer doubling as the site map.
- One template for long-form pages.
- Pricing as four plans side by side, each "everything in the one before, plus", with a billing period control or audience labels, then a long comparison.

## 5. Anara in Arabic

Arabic was chosen from Anara's language menu. The address stays `anara.com/` (`anara.com/ar` returns 404), so the Arabic page has no address of its own to link to or to be found by. The document becomes `lang="ar" dir="rtl"`, and the header and hero mirror correctly. But the product screens are the English interface flipped: English titles are cut at the wrong end ("…roblast cultures by defined factors"), and the margins' decorative text stays English. In the numbered features, the piece of interface that runs off the end edge in English runs over the text column in Arabic, cutting the Arabic sentences under it.

What it shows Eulen: Arabic pages need addresses of their own, demonstrations written in Arabic, and layouts drawn for both directions rather than flipped.

## 6. Taken, and how Eulen writes it

- **The product, straight after the promise** (both): the Home hero's demonstration, one exchange from question to cited passage, written separately for each language. It is the proof, standing where both sites put numbers and logos.
- **The closing band and the footer as a site map, on every page** (both): the shared parts G2 and G3 (sheet 01).
- **One template for long-form pages, with contents** (Anara's Security and FAQs, Exa's Security): Privacy and security and the legal pages (sheet 08).
- **Plans side by side, "everything in the one before, and", a period control, a comparison whose header row stays in view** (Anara): Pricing (sheet 04), each value from `GET /v1/plans`.
- **Comparison as lists at narrow widths** (Exa): Pricing's narrow comparison, never a sideways scroll.
- **Questions as disclosure rows, each answer with a link onward** (Exa): Home, Pricing and Institutions.
- **The product described part by part** (Anara's Product page, Exa's product pages): one Product page in chapters, each with its own address.
- **A separate path for buyers** (both: "Contact sales"): the Institutions page, whose primary action is Contact.
- **A large menu with descriptions** (Exa), taken at the founders' instruction on 2026-12-19 after §7 had left it out: Product opens one panel of items grouped in columns, each item a name and a one-line purpose, with one featured item and its picture (Exa's featured article becomes a still of Home's demonstration). An icon per item is left to the visual design. Pricing and Institutions stay plain links, and the panel is a disclosure of ordinary links (`38-site-structure.md` §3, §8; sheet 01).
- **Text and pictures alternating from side to side** (Exa's Websets), taken for Home's moments at the founders' instruction on 2026-12-19: the rows alternate sides through logical start and end, so Arabic mirrors the zig-zag (sheet 02).

## 7. Not taken, and why

- **Logo walls, "trusted by", and testimonials**: no university-logo strip is the brief's own exclusion (`01-brief.md`, out of scope). No testimonials exist to show, and none may be invented (`CLAUDE.md` §6.3). A section can be added once real words can be attributed (open, `38-site-structure.md` §9).
- **Numbers as persuasion** (accuracy, index size, user counts, live counters): Eulen's claims policy allows no number but price, plan and reset time (`EULEN_VOICE.md` §2.3, §3).
- **Benchmarks against named competitors**: no named-competitor comparison (`EULEN_VOICE.md` §2.4).
- **Certification badges**: Eulen holds none, and nothing may suggest it does.
- **"Popular" and "Save 20%"**: no savings framing (P7 in `22-plans-brief.md`); a popularity mark needs data that would support it.
- **Announcement bars and promotions above the headline** (Exa): they create urgency, and there is no news to carry at launch.
- **API panels, code samples and `llms.txt`**: Eulen has no public API.
- **A menu of 32 languages** (Anara): Eulen has two languages, so a single link to the other language is enough. Exa's large menus with descriptions were left out here on 2026-12-18 and are now taken, at the founders' instruction of 2026-12-19 (§6).
- **Changing language at the same address** (Anara): each language has its own pre-rendered address.
- **Either site's visual identity, layout signatures and copy**: not taken (`FRONTEND_TECH_STACK.md` §6.1). The sheets decide no visual design.
- **Updates, a blog, research, careers, investors, a team photograph**: not at launch. Each needs someone to keep it true, or is the founders' choice (open, `38-site-structure.md` §9).

## 8. Found on the way

- **Which plan is emphasized has two answers.** `22-plans-brief.md` P1 (the founders, 2026-12-07) emphasizes Plus, and the app does (`src/features/billing/compare.ts`, `EMPHASIZED_TIER = "plus"`). `EULEN_UX_BLUEPRINT.md` §10.1, rewritten on 2026-12-08 (`eulen-backend` ba589576), says "Pro visually central as the decided middle plan". The backend's `PlansResponse` docstring still speaks of "all three tiers together with Plus visually central". The site and the app need one rule; escalated (`38-site-structure.md` §9, Q1).
- **`GET /v1/plans` publishes no price for extra credits and none for seats in volume.** The site describes both without amounts until the founders decide where those prices come from (§9, Q4 and Q5).
- **Most of the way from a plan to paying exists.** Sign-up and sign-in keep a `next` path (`src/routes/-public.ts`), kept through a provider's sign-in (`src/lib/auth/redirect.ts`), and `/plans` keeps its period in its address (`src/features/billing/search.ts`). A paid plan's Choose can therefore reach `/plans` with its period. An email sign-up's confirmation link lands on `/verify` without `next` (`src/lib/auth/auth.ts`), so that path loses it (`38-site-structure.md` §9, Q12). Choosing the plan itself in advance is not supported.
- **The site answers an unknown address with a bare status line** (`site/server/Caddyfile`, `handle_errors`). The Not-found page (sheet 09) needs a pre-rendered page in each language served with the 404.

## 9. What Eulen adds

- **Moments instead of features**: the Home page speaks to situations a student is in (`CLAUDE.md` §6.2, blueprint §2.1), each showing the parts of Eulen it uses.
- **"How Eulen answers"**: behaviors a visitor can check in the demonstrations, in place of benchmarks.
- **Languages shown side by side**: the same exchange in English and in Arabic.
- **Which plans include each part**, on the Product page, read from the backend's matrix and never written into the page.
- **A state for every price**: loading, failed, nothing priced, a period missing, offline and no scripting, wherever a price appears (sheet 05).
- **What an institution's admin sees and never sees**, once stated on the page buyers read; removed at the founders' instruction on 2026-12-19: the student is told on `/activate`, before the key is used (`36-institution.md` I7), and on the site it belongs in the privacy policy (`38-site-structure.md` §5).
- **One reading order in both directions**: text at the start side and the demonstration at the end side, mirrored in Arabic; Home's moments alternate sides (2026-12-19), and in every row the text still comes first in reading and focus order.
