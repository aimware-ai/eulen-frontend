# Consent: the Terms, the Privacy Policy and the consent the law asks for

status: built 2026-12-26 for the founders' decision F6 (`53-site-privacy-and-security.md` §1, D1), whose texts they approved that day. The step's words and its place are the agent's, for the founders to look at
inputs: `53-site-privacy-and-security.md` F4, F6, D1, O2 and §4; `54-site-legal-texts.md` L4; `47-setup.md`; `23-settings-account.md` §4.6; `eulen-backend` `eulen/accounts/consent.py`
unknowns: counsel's reading of the words in §3
grounding: WCAG 1.3.1, WCAG 2.4.3, WCAG 3.3.1, WCAG 3.3.2, WCAG 4.1.3

## 1. When it shows

In the workspace's place, before setup, while `GET /v1/me` says `consent.required`. One place covers every way in: email, a social sign-in, an institution's key, and an account from before the step existed. The backend refuses whatever creates or changes work until then (`consent_required`), so the step is a way to give consent, not the thing that enforces it.

A new version of the texts asks again. If it comes into force during a visit, the first refused request brings the step. The workspace is replaced: drafts in the composer and in Writer are kept, a file still being sent is not.

## 2. What it asks

Three boxes, none ticked in advance, and one button.

1. Accepting the Terms and the Privacy Policy, both linked, each opening beside the app in the language being read.
2. Agreeing to processing outside the Kingdom, and to passing the data to those who help provide Eulen: the approved Privacy Policy says both are asked for when the account is made (`site/src/pages/privacy-policy-words.ts`, "What you consented to"). Under it stands the statement that some of the countries involved give less protection: the law makes that statement a condition of the consent (Law No. 24 of 2023, Article 15(a)(5)).
3. Being 18 or over.

Agreeing with a box unticked marks each one left and moves focus to the first. If the version or the language changes while the step is open, nothing stays ticked. What is recorded is the version, the language the texts were shown in, and the server's time.

**What agreeing turns on.** The texts of 8 February 2027 turn web search on for whoever never chose (founder decision of 2026-12-31). While the version asked for does that for this person (`web_search_on_from`), the step says so above the boxes, with **Keep it off**: it saves "off" as their choice, which agreeing does not change, and the line then says that. Agreeing waits for that to be saved, and if it cannot be, the line and its button come back. Agreeing reads the account again, so Settings shows what is now on.

## 3. Words

`src/features/consent/messages.ts`, English and Arabic. Jordan is named, a founder-instructed exception to `CLAUDE.md` §6.2 (`53` §2).

## 4. Not agreeing, and taking it back

- **New account:** sign out, or delete the account.
- **Account with work in it:** open the work to read and export it. Settings still cancels a plan or deletes the account. Anything they try that is refused says so, with a way back to the step, as Settings has; what the app sends on its own (being active, the page last read) is refused in silence. An account counts as having work if it agreed before, went through setup, or is older than the version asked for.
- **Taking it back:** Settings, "Terms and privacy", names the version agreed to and its day. Eulen can't work without this consent, so taking it back is deleting the account (Privacy Policy 6.3), which is the next thing on that page. This answers `53` O2.

## 5. Order of release

The step links to `https://eulen.ai/terms` and `/privacy`. The backend's part must not go live before those pages are public: people would be asked to accept texts they can't open. The pages may not be public before the conditions in `54-site-legal-texts.md` §6 are met. Until the backend publishes `consent`, this app asks nothing and Settings shows nothing about it.

## 6. Verification

`features/shell/ConsentGate.test.tsx`, `e2e/app/consent.spec.ts` (the production image) and `e2e/backend/onboarding.spec.ts` (a real eulen-backend).
