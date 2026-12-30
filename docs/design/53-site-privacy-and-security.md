# The marketing site's Privacy and security page

status: built 2026-12-25; approved by the founders 2026-12-26; served at `/privacy-and-security`, `/ar/privacy-and-security`. **The site is not to be deployed before §6 is met and counsel has read this page.** Being in `main` publishes nothing
inputs: `38-site-structure.md` §5 and its wireframe (since removed); `36-institution.md` I7, I9, I10; `23-settings-account.md` (Memory, deleting, other devices); `eulen-backend` as read at `chore/weekly-updates` `30f3bad`; the app as on `main` at `fa54786`; the laws of Jordan listed in §4, each read in its own Arabic text
unknowns: final copy (`site/src/pages/privacy-words.ts`); the points in §7
grounding: WCAG 1.3.1, WCAG 1.4.1, WCAG 1.4.10, WCAG 2.4.1, WCAG 2.4.3, WCAG 2.4.7, WCAG 2.5.8

## 1. The founders' decisions (2026-12-25)

Given in consultation before anything was built. The page follows each exactly.

| # | Question | Decision |
|---|---|---|
| F1 | Who answers for the data | Aimware Labs, a company registered in Jordan. The page names it as the Controller (المسؤول). Its legal name, registration number and address, given by the founders after the page was built, are stated on it: مسار الهدف للبرمجيات (Masar Al-Hadaf for Software), 84584, الأردن، عمّان، تلاع العلي، تلاع العلي-17، بناية 1، طابق 5، شقة 7. The English address is our rendering of the Arabic |
| F2 | Data protection officer and the Unit's register | **Decided on counsel's advice: neither is required for this case.** The page claims no officer and no registration. Neither is missing, and neither is a blocker |
| F3 | The address people write to | `privacy@eulen.ai` |
| F4 | Age | 18 and over only. Sign-up asks the person to confirm it |
| F5 | Erasure | On request only. Deleting an account hides it at once; what is held is erased when the person writes to `privacy@eulen.ai`, within the 15 working days the law gives. The page says exactly that |
| F6 | Consent at sign-up | One recorded step: the person accepts the Terms and the privacy notice, agrees to processing outside the Kingdom, and confirms they are 18 or over; the backend stores the version, the language and the time. The page says consent is asked at sign-up |
| F7 | Training of models | Not confirmed, so the page says nothing about it |
| F8 | Which language governs | Arabic. One sentence says the Arabic text prevails if the two differ. This answers `38-site-structure.md` Q11 for this page |

## 2. Founder-instructed exceptions to `CLAUDE.md` §6

Recorded so neither is mistaken for a defect (`CLAUDE.md` §6, "Founder-instructed exceptions"). Both come from the founders' instruction of 2026-12-25: "always lean the legal angle in eulen's favor while still respecting every active law in jordan—name 'em directly", and "try not to name-drop any third-party companies under any circumstances, except the ones we're legally required to mention in jordan—and only if any."

- **Jordan's laws are named**, each by its name, number and year, and the Kingdom is named where the law makes it matter (where the company is registered, processing outside it). This is against §6.2's rule on region. It is confined to this page and the legal texts.
- **The kinds of company that work for Eulen are described** (hosting, answering, searching, paying, email, signing in, protecting and counting, tools a person connects). This is against §6.1's rule on disclosure. The law asks that a person know who handles their data (Article 9(d), Article 14(a)(2)), so the page says what each kind does, in the user's terms. **No company is named**, on the page or in its tests.

No provision of Jordanian law read for this page requires a public page to name a processor or a recipient. The Council's own prior-consent form asks a controller to "name the partners or the categories, if possible", and its example is categories: affiliates, the providers of its information technology, public bodies as the law requires. Names go to the person only in one case: when they ask for erasure and Eulen cannot confirm that a company has erased its copy, Eulen gives them that company's contact details (Regulation No. 68 of 2025, Article 4(c)). The page says so. Public bodies are named: the Personal Data Protection Unit, the Ministry of Digital Economy and Entrepreneurship, the National Cyber Security Center.

## 3. The page

`site/src/components/privacy/Privacy.tsx`, its words in `site/src/pages/privacy-words.ts`, placed on its address by `site/src/pages/PrivacyAndSecurityPage.tsx`.

1. **Head.** Eulen, the heading "What happens to your work" with the pen's underline under its last words, two short lines, and "Last updated" with the day in the language's own form and digits.
2. **In short.** Six answers (`38-site-structure.md` §5): what I keep; what I remember, and how you change it; export and delete; if your institution provides your plan; paying; asking me about your data. Each answer's name is a link that opens its full part.
3. **In full.** Fourteen parts in one reading column, with the page's contents beside it (a closed row above it when narrow). Each part says the thing in plain words first, and ends with **"In the law"**: the provisions it rests on.
4. **The legal texts.** Links to `/privacy` and `/terms`.

It ends there. This page sells nothing, so it has no closing band and no sign-up action.

| Part | Address | What it says |
|---|---|---|
| Who is responsible | `#who` | Aimware Labs, the Controller; what "I" means on this page; its legal name, registration number and address; where to write |
| What I keep, and why | `#keep` | Six kinds of data; five purposes with their legal ground; no sale, no advertising; emails; sensitive information |
| What I remember | `#memory` | How facts are made, listed, changed and forgotten; replaced facts; what memory is used for |
| Who sees it | `#who-sees` | People you share with; the Eulen team; the kinds of company; outside the Kingdom; authorities |
| How long I keep it | `#how-long` | While the account exists; what goes sooner; what is put away; after deletion; records the law requires |
| Export and delete | `#export-and-delete` | Export per item; a full copy on request; what deleting does and does not do; erasure on request and its period; what stays |
| If your institution provides your plan | `#institution` | The three things an administrator sees; the download; what it never sees; the institution's own duties |
| Paying | `#paying` | The payment page; what never reaches Eulen; what the payment record can hold |
| How it is protected | `#protection` | Eight measures the code bears out; the breach duties; where to report a weakness |
| On your device | `#device` | No cookies; what the browser keeps; no location, camera, microphone or browser notifications; the time zone |
| Your rights, and asking me about your data | `#rights` | The law's eight rights; how to ask; the period; complaints, the Unit and the courts |
| Age | `#age` | 18 or over |
| The laws this page follows | `#laws` | Twelve laws, each with its official Arabic title on the English page |
| Changes, and which text prevails | `#changes` | Notice of changes; Arabic prevails; the Privacy Policy and the Terms prevail over this page |

The addresses are fixed: other pages and the legal texts link to them.

**Voice.** Eulen speaks as "I" (`38-site-structure.md` Q3). One sentence in the first part fixes what that means in law: Eulen as Aimware Labs runs it, and Aimware Labs answers for it.

**Contents.** The "On this page" contents is now a shared component (`site/src/components/contents/`), taken out of Product so both pages use one. Product looks and behaves as before.

**In Arabic.** Written on its own in the law's terms: المسؤول, الشخص المعني, الموافقة المسبقة, المحو, الإخفاء, التشخيص, المتلقي. An institution's administrator is مشرف, never مسؤول, which is the law's word for the Controller. Digits are Arabic-Indic.

## 4. The law each statement rests on

Every provision the page cites was read in the law's own Arabic text during this work, from the copies below. Where the copy is secondary, counsel should read the provision in the Official Gazette before the page is published.

| Law | Read from | Used for |
|---|---|---|
| Personal Data Protection Law No. 24 of 2023 | the ministry's official bilingual copy | everything below |
| Regulation No. 68 of 2025 Organising the Rights of the Data Subject | the ministry's Arabic copy of the Official Gazette pages. Its English translation was not used: it differs from the Arabic ("10 working days" for a complaint where the Arabic gives ten days, and other enabling articles) | periods, requests, complaints, the contract ground |
| Regulation No. 28 of 2025 on the Disclosure of Data | the ministry's copy of the Official Gazette pages, read as images (page 2260) | disclosure to authorities (Article 3) and to processors and recipients (Article 4) |
| Regulation No. 95 of 2025 Organising the Work of the Personal Data Protection Unit | the ministry's copy of the Official Gazette pages, read as images (page 6709) | that the Unit receives complaints, on paper or electronically (Article 4) |
| Instructions on Security, Technical and Organisational Measures of 2025 | the ministry's copy | erasure and concealment, and what may be kept (Article 7); contracts with processors (Article 8) |
| Cybersecurity Law No. 16 of 2019 | the ministry's copy, read as images | reporting incidents to the Center (Article 8) |
| Cybercrimes Law No. 17 of 2023 | **secondary**: two legal sites' copies of the text. The copy on the ministry's site was the repealed law of 2015 and was not used | orders of a prosecutor or a court (Article 33) |
| Electronic Transactions Law No. 15 of 2015 | the telecommunications regulator's copy | the effect of electronic records and consent |
| Commercial Law No. 12 of 1966 | the trade ministry's copy | books kept ten years (Article 19) |
| Income Tax Law No. 34 of 2014 | the tax department's Arabic text | records kept four years (Article 23(a)) |
| Civil Code No. 43 of 1976 | **secondary**: a legal site's copy of the text | full capacity at 18 (Article 43) |
| The Constitution | the ministry's copy | private life and communications (Articles 7, 18) |

**The positions the page takes, and why each favours Eulen while keeping to the law.**

- **The contract is the main ground.** Processing "necessary to carry out work in performance of a contract to which the data subject is a party" is lawful without prior consent and without prior notice (Regulation No. 68, Article 6(a), which is the regulation Article 6(a)(7) of the Law refers to). Providing Eulen rests on it. Two consequences favour Eulen: withdrawing a consent does not stop it, and Article 10(a)'s erasure on request does not reach it (Article 10(b)).
- **Consent only where the law asks.** For processing outside the Kingdom, where protection may be lower (Article 15(a)(5)), and for passing data to others (Article 14). The page states plainly that some of the countries involved do not give the level of protection Jordanian law sets: Article 15(a)(5) makes that statement a condition of the consent being valid.
- **Reservations the law gives are kept.** Identity is checked before a request is acted on; the 15 working days can be extended once by the same period, with reasons (Regulation No. 68, Article 3(b)); withdrawal does not undo what was done and does not stop what rests on another ground (Article 7, "without prejudice to its rights"); records the law requires are kept (Commercial Law Article 19, Income Tax Law Article 23); what no longer identifies a person may be kept (the Instructions, Article 7(b)); "erase or make anonymous" are alternatives in the law, and the page keeps both.
- **Authorities.** The page promises disclosure only where Jordanian law requires or allows it, and only as much as is asked. It does not promise "only with a court order": the disclosure regulation allows disclosure without consent for judicial procedures or security purposes, to comply with legislation in force, under treaties binding on the Kingdom, and to protect a person's life or vital interests (Article 3(b)).
- **An institution carries its own duties.** It is a Recipient, and Article 14(d) puts the Controller's duties on it for what it receives.
- **Payments abroad.** Article 15(a)(6) excepts banking operations and the transfer of funds from the rule on transfers.
- **Breach.** The 24-hour and 72-hour duties of Article 20 are stated as what Eulen does, since the law imposes them in any case.

## 5. What the product does today, and what the page says of it

Each sentence about the product was checked in the code. Where the code does less than a person might assume, the page says what is true.

| Fact | Where | On the page |
|---|---|---|
| Deleting an account sets a mark and hides everything; it removes only the picture, reference-manager connections, presence and study-group membership | `eulen-backend` `eulen/accounts/service.py` (`soft_delete`), `eulen/main.py` (the departures it runs) | "Deleting your account doesn't by itself erase what I hold" |
| Forgetting a fact is a real delete; facts Eulen replaces itself are kept and not listed | `eulen/memory/service.py` | Both said |
| Memory has no off switch | app and backend | Said |
| An archived conversation, a deleted message, a removed file and a deleted document are kept | backend | "put away and not erased" |
| A card set, an exam date, a rating are really deleted; an export file goes after 7 days | backend | Said |
| An administrator sees email, activation time, actions and credits used; each export is recorded | `eulen/accounts/institution_admin.py` | Said in full, as I7 requires |
| Payment events are stored as the payment company sends them | `eulen/billing/models.py` | "can include … the kind of card, and its last four digits" |
| Web search is off until the person turns it on. From the version of 2027-02-08 it is on, once they accept that version, unless they turn it off (`54` §9) | `eulen/accounts/models.py` | Said, each version its own |
| File links last 300 seconds, after an ownership check | `config/base.py` | "a few minutes" |
| No cookies, no advertising or tracking code, no location, camera, microphone or browser notifications | the app and the site | Said |

**Not said, because the code alone does not prove it:** that stored data is encrypted at rest, that there is a written incident plan, that a security assessment is done each year, that each provider's level of protection was checked before use (Article 15(b)). Each can be added once the founders confirm it (§7).

## 6. What must be true before this page is published

The page describes Eulen as it is on the day it is published. When it was written, four things it says were not built. They are now, and the page was published with the site; the last column says what each rests on.

| # | What | Why |
|---|---|---|
| D1 | **Built** (#154). **The recorded sign-up step** (F6): accept the Terms and the privacy notice, agree to processing outside the Kingdom, confirm 18 or over; the backend stores version, language and time. Backend and app | The page says consent is asked at sign-up, and that age is confirmed there. Sign-up asks both |
| D2 | **Built** (`eulen-backend`, `OPERATIONS.md`, *Erasing a deleted account, when its owner asks*). **A tool that erases a whole account** on request (F5), including replaced memory facts, and that asks each processor to erase. Backend | The page promises erasure within 15 working days |
| D3 | **Watched** (founders, 2026-12-27). **The mailbox `privacy@eulen.ai`**, with a way to give a complaint a reference number and to send a request form holding at least what the Council's forms hold (Decision No. 1 of 2025) | Every request and complaint goes there, and the periods run from the day after it arrives |
| D4 | **The Privacy Policy and the Terms** at `/privacy` and `/terms`. Written and approved (`54-site-legal-texts.md`); published with the site, 2026-12-27 | The page links to them and says they prevail |
| D5 | **Done**: the controller's legal name, registration number and address are on the page (F1). The Privacy Policy and the Terms must state the same | Before publishing, check them letter by letter against the registration certificate, with how the name Aimware Labs relates to the registered name |
| D6 | **Deployed** 2026-12-28: the backend, its databases and the app run in the Netherlands. **Open:** each outside provider's own settings, which the founders confirm | The page says processing is outside the Kingdom |

D1 and D2 are the two backend changes the founders' choices called for (`eulen-backend` #235 and #236). The step records which version of the texts a person accepted.

## 7. Open points for the founders and counsel

| # | Point | Recommendation |
|---|---|---|
| O1 | **Article 6(b)** of the Law, and Article 7(a)(2) of the Instructions: data is not kept after its purpose ends, and is erased when the period of processing ends, unless legislation provides otherwise. Erasure on request only (F5) leaves a closed account's data in place when its owner never asks. The page gives the purpose (misuse can still be looked into, and the law met) | Set a period after which a closed account is erased without being asked, and state it on the page |
| O2 | **Withdrawing consent** must be no harder than giving it (Regulation No. 68, Article 7(b)). Consent is given by one step at sign-up and withdrawn by email | Add a way to withdraw in Settings when D1 is built |
| O3 | Whether Articles 9(d) and 14(a)(2) could be read to require each processor's name | The page's position is in §2; counsel to confirm |
| O4 | Statements about practice, not code, that the founders confirm by approving the page: "I don't sell your data"; people at Aimware Labs open an account only when the work needs it; an account found to belong to someone under 18 is closed; security weaknesses are reported to `privacy@eulen.ai` | Confirm, or say which to change |
| O5 | The security statements left out (§5) | Confirm each that is true, and it is added |
| O6 | The Unit's address for complaints is not on the page: the only address found was given for breach reports | Add it once confirmed |
| O7 | **Done**: the Consumer Protection Law was read for the Terms (`54-site-legal-texts.md` §5) | — |
| O8 | **Contracts with each company that processes data.** The Law (Article 12) and the Instructions (Articles 7(c)(2) and 8) expect the security measures, and the erasure of data held outside the Kingdom, to be written into the contract; Article 15(b) expects a recipient's level of protection to be checked before a transfer | Counsel reads each provider's agreement against these before D6, and a record of the check is kept |
| O9 | **What a student is told about their institution** (`36-institution.md` I7). Article 14(a) asks that a person know the recipient and the purpose before data passes to it. A student learns it from this page and from the privacy notice accepted at sign-up (D1), not at activation | Counsel to confirm that is enough, or one line returns at activation |

## 8. Problems found along the way

Resolved here (`CLAUDE.md` §8.1):

- **Home said more than is true** (`site/src/pages/home-words.ts`): "Everything I remember … is listed", "Export your work … delete your account", "it sees how much you use me", "I never store [card details]", and "you can export or delete your work at any time". Each now says what the product does, in both languages.
- **Product said "Every fact I keep about you is listed"** (`site/src/pages/product-words.ts`). Now "The facts I use about you are listed".
- **The app's Arabic for deleting an account was stronger than its English**: the English says everything disappears "from view", the Arabic said it disappears. The Arabic now says عن الأنظار (`src/lib/i18n/messages.ts`, `settings.delete.body`).

Reported for the backend work in §6:

- The assistant's own guide sends data requests to the support address, not to `privacy@eulen.ai` (`eulen/inference/guide.py`).
- Exam dates are documented as deleted with the account and are not.
- A deleted holder's internal id still appears on an institution's seat.

## 9. Verification

Run on 2026-12-25, in Chromium, against the development server.

| Check | Result |
|---|---|
| axe, WCAG 2.2 AA, both languages, at 1440 px and at 320 px with text at 200% | no violations |
| Sideways scroll at 1440, 390 and 320 px with text at 200% | none |
| Keyboard: order follows the page; every link shows a focus ring | pass |
| An answer in short opens its part clear of the header; the contents marks the part being read | pass |
| Narrow: the contents is a closed row; it opens, and choosing a part closes it and goes there | pass |
| Reduced motion and forced colours | the page draws, no errors |
| axe with the page scrolled to its end | one report, on the English page only: a contents link counted as partly covered while it passes the top of the window at that scroll position, as any line does. Not a defect: the scan is clean at the top of the page and at each part |
| The pen's underline | measured under the marked words in both languages (it was drawn too short until the page's own stylesheet stopped narrowing the drawing) |
| Each law's Arabic title on the English page | under its English name, at the same edge, at 1440 and 390 px |
| Product with the shared contents, both languages | axe clean, no sideways scroll, the same two forms |
| Words: parity of both languages part by part, placeholders, digits, no company named in Arabic, each law's Arabic title (`privacy-words.test.ts`) | 9 tests pass |
| The site's unit tests | 21 files, 146 tests pass |
| The app's Arabic sentence about deleting an account (`src/lib/i18n`) | 3 files, 8 tests pass |
| Type check, oxlint, stylelint, Prettier | clean |

Not verified: nothing further in the browser: since 2026-12-26 the end-to-end suite covers the page in Chromium, Firefox and WebKit, increased contrast was looked at, and an independent review read it in both languages. Not owed for the site (`CLAUDE.md` §4.4): a screen reader, a real phone, frame times on a low-end device. **No lawyer has read this page**: it is an engineer's reading of the law's text, for counsel to check.
