# Consent: the Terms, the Privacy Policy and the consent the law asks for

status: built 2026-12-26 for the founders' decision F6 (`53-site-privacy-and-security.md` §1, D1), whose texts they approved that day. The step's words and its place are the agent's, for the founders to look at
inputs: `53-site-privacy-and-security.md` F4, F6, D1, O2 and §4; `54-site-legal-texts.md` L4; `47-setup.md`; `23-settings-account.md` §4.6; `eulen-backend` `eulen/accounts/consent.py`
unknowns: counsel's reading of the words in §3
grounding: WCAG 1.3.1, WCAG 2.4.3, WCAG 3.3.1, WCAG 3.3.2, WCAG 4.1.3

## 1. When it shows

In the workspace's place, before setup, while `GET /v1/me` says `consent.required`. One place covers every way in: email, a social sign-in, an institution's key, and an account from before the step existed. The backend refuses whatever creates or changes work until then (`consent_required`), so the step is a way to give consent, not the thing that enforces it.

A new version of the texts asks again. If it comes into force during a visit, the first refused request brings the step.

## 2. What it asks

Three boxes, none ticked in advance, and one button.

1. Accepting the Terms and the Privacy Policy, both linked, each opening beside the app in the language being read.
2. Agreeing to processing outside the Kingdom. Under it stands the statement that some of the countries involved give less protection: the law makes that statement a condition of the consent (Law No. 24 of 2023, Article 15(a)(5)).
3. Being 18 or over.

Agreeing with a box unticked marks each one left and moves focus to the first. What is recorded is the version, the language the texts were shown in, and the server's time.

## 3. Words

`src/features/consent/messages.ts`, English and Arabic. Jordan is named, a founder-instructed exception to `CLAUDE.md` §6.2 (`53` §2).

## 4. Not agreeing, and taking it back

- **New account:** sign out, or delete the account.
- **Account with work in it:** open the work to read and export it. Settings still cancels a plan or deletes the account. Anything refused says so, with a way back to the step.
- **Taking it back:** Settings, "Terms and privacy", names the version agreed to and its day. Eulen can't work without this consent, so taking it back is deleting the account (Privacy Policy 6.3), which is the next thing on that page. This answers `53` O2.

## 5. Verification

`features/shell/ConsentGate.test.tsx`, `e2e/app/consent.spec.ts` (the production image) and `e2e/backend/onboarding.spec.ts` (a real eulen-backend).
