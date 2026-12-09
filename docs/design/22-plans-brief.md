# Plans and subscription: design brief

- **Status:** written 2026-12-07 with its architecture, `21-plans-usage-billing-architecture.md`, and **approved by the founders on 2026-12-07**, with each recommendation of §11 adopted (P5 as (a), since G7 is built with this work). It decides why, how and what for the plans surfaces, how they are composed, every state and its words in English and Arabic, direction, accessibility, and the decisions this needs. Structure, contracts, confirmation and verification are the architecture document's, cited here as "A §n".
- **Builds on:** `01-brief.md` and `02-direction.md` ("Quiet Editorial"), whose identity this inherits without addition; `05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`; `20-chat.md` (the composer's block, §5.6; locked controls, C9); the approved component library (`00-index.md`, D33, D34). No new token and no new base component.
- **Sources:** `eulen-backend` at `42efb48f`: `EULEN_UX_BLUEPRINT.md` §10.1–§10.8, `EULEN_BACKEND_ARCHITECTURE.md` §18.7, §19, line 1993, `eulen/accounts/copy.py` (the backend's own billing words), `eulen/accounts/entitlements.py`; this repository's `src/lib/i18n/messages.ts` (the terms already in use: خطة, رصيد, عرض الخطط, the thinking levels' names).

## 1. Why, how, what

- **Why.** A student has just had an answer that helped, and asks the next question. On Idle that question is refused: Idle includes one free answer. On a paid plan, a long study session can run a pool dry before an exam. At both moments the student wants to keep going, and needs to know three things at once: what it costs, what they get, and that nothing happens to their money they didn't choose. Today Eulen can't answer any of them.
- **How.** State the price and what it buys plainly, from the backend's own numbers. Make one choice obvious without hiding the others. Hand the payment to a secure page and bring the student back to where they were, with their words still in the composer. Then say exactly what is known about the payment, no more and no less, until it is confirmed.
- **What.** Two pages and one transient address (A §3):
  - **Plans** (`/plans`): the paid plans compared, yearly or monthly, and choosing one.
  - **Plan and usage** (`/plan`): the student's plan and its state, their allowance, extra credits, billing settings, an institution's seat and its fallback card, and an activation key.
  - The return from the payment page, the confirmation, and the composer's block and its extra credits.

## 2. People and moments

| Moment | Who | What they need first |
|---|---|---|
| The free answer is used | a new student, mid-question, on any device, often a phone | that the next answer needs a plan; the prices; one clear way on |
| A pool runs dry | a paying student, mid-session, often before a deadline | when it comes back; whether extra credits would help now and what they cost; nothing else |
| Reached for a locked level or deep research | any student | which plans include it, without losing their place |
| Checking their plan | a paying student | how much is left; when the plan renews or ends; where to change or cancel it |
| Payment fell through, or the plan paused | a student whose card failed, or who cancelled | that nothing they made is lost; the one step that resumes it |
| Given a key by their institution | a student on a seat | where to type it; what it gave them, until when |

Languages: English and Arabic at full parity. Input: touch, pointer, keyboard, screen readers, voice control. Space: from a narrow phone to a wide desktop window, with text up to 200%.

## 3. Emotion, applied

**Trust that is earned by being plain.** The student should feel that Eulen told them the price, told them what it buys, and kept its word, with no pressure, no tricks and no surprises. This is `01-brief.md`'s quiet register applied to money:
- **Calm at the block.** The block states the reset time and the one remedy. No countdown, no "only today", no red beyond the warning tone the Banner already has.
- **Fair in the comparison.** Every number comes from the backend. The daily figure is a conversion, never a discount. No "most popular" claim exists without data to support it (`CLAUDE.md` §6.3).
- **Certain after paying.** The student is never left guessing. While Eulen waits, it says it is waiting. When the plan is confirmed, it says so once. If it can't confirm, it says that, without alarm and without inventing an outcome.

## 4. Composition

### 4.1 Plans (`/plans`)

In reading order (start to end; mirrored in Arabic):

1. **Title** "Plans" (`h1`, in the workspace bar like Settings).
2. **Lead line**, which depends on why the student came: the free answer used; a plan paused; or neutral (§9). One sentence, then the content.
3. **Billing period**: a segmented control, Yearly then Monthly, on the backend's `default_interval` (yearly, A §7.1). It switches the cards' prices in place.
4. **The paid plans**, in ladder order: Plus, Pro, Max (the order `plans` arrives in, A §7.1). Each is a Card with:
   - its name;
   - its price for the period, and under it "About {daily} a day";
   - its action;
   - what it includes (§5.1).

   The emphasized plan (§11, P1) has the filled Card, the primary button and the first place in reading order. The others have the outline Card and a secondary button. Emphasis comes from placement, fill and the button's weight, never from color alone.
5. **A line under the plans**: "Have an activation key?", linking to it on `/plan`. On Idle, one more line says what Idle includes ("Idle includes one free answer").
6. **The payment note**, once under the plans, not per card: "You'll pay on a secure page, then come back here."

**Columns** come from the space the content has (`05-layout.md` §5), not from the device. Three cards sit side by side when three fit at their minimum width with the spacing scale between them. Otherwise they stack in the same order. The threshold is settled in `visual-qa` against the tokens. No value is invented here.

### 4.2 Plan and usage (`/plan`)

Sections, each a heading and its content, grouped by spacing first (`CLAUDE.md` §4.2):

1. **Your plan**: the plan's name; its state line (renews, ends, paused, past due, through an institution); and **the view's one primary action**:
   - Idle: See plans
   - paused: Resume {plan}
   - past due: Open billing settings
   - active: none (billing settings is secondary)

   While a purchase is being confirmed, the confirmation takes this section's place (A §9.3).
2. **Allowance**: one Usage Meter per pool (messages, web searches), each with both windows (A §11.1). On Idle, the free answer's state instead.
3. **Extra credits**: only when there are some (A §11.1).
4. **Billing settings**: "Open billing settings" and one line on what it is for. Only where the account has a billing account (G2).
5. **Your institution**: on a seat only. The institution, paid through, and the fallback card's offer or consent (A §11.3).
6. **Activation key**: a Disclosure, closed by default (A §11.4).

### 4.3 The return

`/billing/return` shows the workspace frame with "Coming back to Eulen" for the moment before it replaces itself (A §8.3). Then the destination appears, with focus on its heading.

### 4.4 The composer's block

As in `20-chat.md` §5.6, with its action now leading somewhere, and two additions:
- "See plans" goes to `/plans`.
- "Add credits" leaves for the payment page and returns to this thread. The return is a full page load, so the block is rebuilt from the pending purchase, exactly as it was (A §8.1, §8.3), with the words still in the field.
- While credits are confirmed, the block says so in place, and lifts when they arrive.
- **Addition:** an action that needs more than any window holds (`exceeds_window`) keeps its failure Banner, which gains one action: "Add credits" when extra credits are offered, "See plans" otherwise (A §12). It refuses one action, so it never blocks the whole composer.
- **Amendment:** the free turn is called "free answer", not "free chat" (§10), and its words lose "for now" (A §19, D1).

## 5. Behavior, by area

### 5.1 What a plan includes

Rows are drawn from the backend's matrix (`tiers`) and G1, for every plan in the same order. A row appears only when its value differs between at least two plans, or when it is something every plan has that a student would look for. **Only what the student can use in the web app today is listed** (§11, P6). Today the rows are:

1. Messages (allowance, from G1)
2. Web searches (allowance, from G1)
3. Thinking (the levels, by the composer's names)
4. Deep research (none, or runs per 5 days from G1, or full)
5. When it's busy (queue priority)

A value the client has no words for leaves its row out for every plan (A §16.1). A row is never shown with a gap.

### 5.2 Choosing and leaving

Pressing Choose turns that button busy at once ("Opening…"), and leaves when the backend answers (A §8.2). A refusal appears under that card's button, in the backend's words, and the button is ready again. Only the pressed button is busy. The others stay usable but ignored until the answer arrives, so a second choice can't race the first.

### 5.3 Paying students on Plans

A student already paying sees the same comparison with "Your plan" on their plan's card and no Choose buttons. Instead there is one action under the plans: "To change your plan, open billing settings", with "Open billing settings". The backend refuses a second checkout (`already_subscribed`), and the billing settings are "where Stripe prorates" (A §7.2). Offering Choose would lead only to a refusal.

### 5.4 Coming back

Focus moves to the destination's heading. A cancelled payment says so in a Banner (information tone) at the top of the destination: "Payment cancelled. Nothing was charged." It closes with its button, and doesn't come back. Confirmation follows A §9.3. Its words are §9. It is a Banner in place, never a modal: the page stays usable throughout.

### 5.5 Activation key

1. "Have an activation key?" opens a field labelled "Activation key", with the hint "From your institution", and "Activate".
2. On success the disclosure closes and the plan section shows the new plan. A toast says what happened.
3. On a refusal the key stays in the field and the error sits under it. Focus moves to the field.
4. When rate-limited, "Activate" waits until the time the backend gave, and says when.

### 5.6 The fallback card

The server's wording is shown whole, as a paragraph: never shortened, never restyled into bullets, because the consent is to those words (A §11.3). Under it, "Agree and save a card". Once agreed, one line says what is in place, and "Turn off". Turning it off happens at once, with a toast, and needs no confirmation (A §18).

## 6. The components this needs

All exist and are approved (`00-index.md`):
- Card (outline and filled)
- Button, ButtonLink and the async button
- Tabs (segmented, for the billing period)
- Badge ("Your plan")
- Banner (information, warning)
- Usage Meter
- Input, with its field parts
- Disclosure
- Toast
- State message
- Placeholder
- Reference ID
- Composer (its block)

**Nothing new is built.** A plan card is a Card composed by the feature module, not a new base component. The billing period uses the Tabs because it switches views of the same content in place (`components/Tabs.md`). Prices change with the Tabs' panel, and the Tabs' indicator glides as it already does.

## 7. Motion

Only what the components already do (`09-motion.md`):
- the Tabs' indicator gliding;
- the async button's spinner;
- a Banner arriving and closing;
- the Disclosure opening.

Prices switching between yearly and monthly may use the existing rolling number. A confirmed plan's name changes in place, with no celebration animation. Under reduced motion, every one of these is instant.

## 8. Sound

Under `15-sound.md`, one cue per moment:
- a confirmed plan or credits: `success`;
- an activation key accepted: `success`;
- a refusal: `error`;
- turning the fallback card off: the toast's own cue.

A cancelled payment plays nothing: nothing happened.

## 9. States and their words

Every string becomes a whole-message key with named placeholders (`CLAUDE.md` §5). Placeholders are filled and formatted as follows:
- `{plan}`: the plan's name, isolated (§12).
- `{amount}`, `{daily}`: `formatMoney` (`src/lib/i18n/money.ts`): `Intl.NumberFormat` with `style: "currency"` and the backend's `currency`, in the interface's digits; in Arabic ending with a left-to-right mark so `US# Plans and subscription: design brief

- **Status:** written 2026-12-07 with its architecture, `21-plans-usage-billing-architecture.md`, and **approved by the founders on 2026-12-07**, with each recommendation of §11 adopted (P5 as (a), since G7 is built with this work). It decides why, how and what for the plans surfaces, how they are composed, every state and its words in English and Arabic, direction, accessibility, and the decisions this needs. Structure, contracts, confirmation and verification are the architecture document's, cited here as "A §n".
- **Builds on:** `01-brief.md` and `02-direction.md` ("Quiet Editorial"), whose identity this inherits without addition; `05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`; `20-chat.md` (the composer's block, §5.6; locked controls, C9); the approved component library (`00-index.md`, D33, D34). No new token and no new base component.
- **Sources:** `eulen-backend` at `42efb48f`: `EULEN_UX_BLUEPRINT.md` §10.1–§10.8, `EULEN_BACKEND_ARCHITECTURE.md` §18.7, §19, line 1993, `eulen/accounts/copy.py` (the backend's own billing words), `eulen/accounts/entitlements.py`; this repository's `src/lib/i18n/messages.ts` (the terms already in use: خطة, رصيد, عرض الخطط, the thinking levels' names).

## 1. Why, how, what

- **Why.** A student has just had an answer that helped, and asks the next question. On Idle that question is refused: Idle includes one free answer. On a paid plan, a long study session can run a pool dry before an exam. At both moments the student wants to keep going, and needs to know three things at once: what it costs, what they get, and that nothing happens to their money they didn't choose. Today Eulen can't answer any of them.
- **How.** State the price and what it buys plainly, from the backend's own numbers. Make one choice obvious without hiding the others. Hand the payment to a secure page and bring the student back to where they were, with their words still in the composer. Then say exactly what is known about the payment, no more and no less, until it is confirmed.
- **What.** Two pages and one transient address (A §3):
  - **Plans** (`/plans`): the paid plans compared, yearly or monthly, and choosing one.
  - **Plan and usage** (`/plan`): the student's plan and its state, their allowance, extra credits, billing settings, an institution's seat and its fallback card, and an activation key.
  - The return from the payment page, the confirmation, and the composer's block and its extra credits.

## 2. People and moments

| Moment | Who | What they need first |
|---|---|---|
| The free answer is used | a new student, mid-question, on any device, often a phone | that the next answer needs a plan; the prices; one clear way on |
| A pool runs dry | a paying student, mid-session, often before a deadline | when it comes back; whether extra credits would help now and what they cost; nothing else |
| Reached for a locked level or deep research | any student | which plans include it, without losing their place |
| Checking their plan | a paying student | how much is left; when the plan renews or ends; where to change or cancel it |
| Payment fell through, or the plan paused | a student whose card failed, or who cancelled | that nothing they made is lost; the one step that resumes it |
| Given a key by their institution | a student on a seat | where to type it; what it gave them, until when |

Languages: English and Arabic at full parity. Input: touch, pointer, keyboard, screen readers, voice control. Space: from a narrow phone to a wide desktop window, with text up to 200%.

## 3. Emotion, applied

**Trust that is earned by being plain.** The student should feel that Eulen told them the price, told them what it buys, and kept its word, with no pressure, no tricks and no surprises. This is `01-brief.md`'s quiet register applied to money:
- **Calm at the block.** The block states the reset time and the one remedy. No countdown, no "only today", no red beyond the warning tone the Banner already has.
- **Fair in the comparison.** Every number comes from the backend. The daily figure is a conversion, never a discount. No "most popular" claim exists without data to support it (`CLAUDE.md` §6.3).
- **Certain after paying.** The student is never left guessing. While Eulen waits, it says it is waiting. When the plan is confirmed, it says so once. If it can't confirm, it says that, without alarm and without inventing an outcome.

## 4. Composition

### 4.1 Plans (`/plans`)

In reading order (start to end; mirrored in Arabic):

1. **Title** "Plans" (`h1`, in the workspace bar like Settings).
2. **Lead line**, which depends on why the student came: the free answer used; a plan paused; or neutral (§9). One sentence, then the content.
3. **Billing period**: a segmented control, Yearly then Monthly, on the backend's `default_interval` (yearly, A §7.1). It switches the cards' prices in place.
4. **The paid plans**, in ladder order: Plus, Pro, Max (the order `plans` arrives in, A §7.1). Each is a Card with:
   - its name;
   - its price for the period, and under it "About {daily} a day";
   - its action;
   - what it includes (§5.1).

   The emphasized plan (§11, P1) has the filled Card, the primary button and the first place in reading order. The others have the outline Card and a secondary button. Emphasis comes from placement, fill and the button's weight, never from color alone.
5. **A line under the plans**: "Have an activation key?", linking to it on `/plan`. On Idle, one more line says what Idle includes ("Idle includes one free answer").
6. **The payment note**, once under the plans, not per card: "You'll pay on a secure page, then come back here."

**Columns** come from the space the content has (`05-layout.md` §5), not from the device. Three cards sit side by side when three fit at their minimum width with the spacing scale between them. Otherwise they stack in the same order. The threshold is settled in `visual-qa` against the tokens. No value is invented here.

### 4.2 Plan and usage (`/plan`)

Sections, each a heading and its content, grouped by spacing first (`CLAUDE.md` §4.2):

1. **Your plan**: the plan's name; its state line (renews, ends, paused, past due, through an institution); and **the view's one primary action**:
   - Idle: See plans
   - paused: Resume {plan}
   - past due: Open billing settings
   - active: none (billing settings is secondary)

   While a purchase is being confirmed, the confirmation takes this section's place (A §9.3).
2. **Allowance**: one Usage Meter per pool (messages, web searches), each with both windows (A §11.1). On Idle, the free answer's state instead.
3. **Extra credits**: only when there are some (A §11.1).
4. **Billing settings**: "Open billing settings" and one line on what it is for. Only where the account has a billing account (G2).
5. **Your institution**: on a seat only. The institution, paid through, and the fallback card's offer or consent (A §11.3).
6. **Activation key**: a Disclosure, closed by default (A §11.4).

### 4.3 The return

`/billing/return` shows the workspace frame with "Coming back to Eulen" for the moment before it replaces itself (A §8.3). Then the destination appears, with focus on its heading.

### 4.4 The composer's block

As in `20-chat.md` §5.6, with its action now leading somewhere, and two additions:
- "See plans" goes to `/plans`.
- "Add credits" leaves for the payment page and returns to this thread. The return is a full page load, so the block is rebuilt from the pending purchase, exactly as it was (A §8.1, §8.3), with the words still in the field.
- While credits are confirmed, the block says so in place, and lifts when they arrive.
- **Addition:** an action that needs more than any window holds (`exceeds_window`) keeps its failure Banner, which gains one action: "Add credits" when extra credits are offered, "See plans" otherwise (A §12). It refuses one action, so it never blocks the whole composer.
- **Amendment:** the free turn is called "free answer", not "free chat" (§10), and its words lose "for now" (A §19, D1).

## 5. Behavior, by area

### 5.1 What a plan includes

Rows are drawn from the backend's matrix (`tiers`) and G1, for every plan in the same order. A row appears only when its value differs between at least two plans, or when it is something every plan has that a student would look for. **Only what the student can use in the web app today is listed** (§11, P6). Today the rows are:

1. Messages (allowance, from G1)
2. Web searches (allowance, from G1)
3. Thinking (the levels, by the composer's names)
4. Deep research (none, or runs per 5 days from G1, or full)
5. When it's busy (queue priority)

A value the client has no words for leaves its row out for every plan (A §16.1). A row is never shown with a gap.

### 5.2 Choosing and leaving

Pressing Choose turns that button busy at once ("Opening…"), and leaves when the backend answers (A §8.2). A refusal appears under that card's button, in the backend's words, and the button is ready again. Only the pressed button is busy. The others stay usable but ignored until the answer arrives, so a second choice can't race the first.

### 5.3 Paying students on Plans

A student already paying sees the same comparison with "Your plan" on their plan's card and no Choose buttons. Instead there is one action under the plans: "To change your plan, open billing settings", with "Open billing settings". The backend refuses a second checkout (`already_subscribed`), and the billing settings are "where Stripe prorates" (A §7.2). Offering Choose would lead only to a refusal.

### 5.4 Coming back

Focus moves to the destination's heading. A cancelled payment says so in a Banner (information tone) at the top of the destination: "Payment cancelled. Nothing was charged." It closes with its button, and doesn't come back. Confirmation follows A §9.3. Its words are §9. It is a Banner in place, never a modal: the page stays usable throughout.

### 5.5 Activation key

1. "Have an activation key?" opens a field labelled "Activation key", with the hint "From your institution", and "Activate".
2. On success the disclosure closes and the plan section shows the new plan. A toast says what happened.
3. On a refusal the key stays in the field and the error sits under it. Focus moves to the field.
4. When rate-limited, "Activate" waits until the time the backend gave, and says when.

### 5.6 The fallback card

The server's wording is shown whole, as a paragraph: never shortened, never restyled into bullets, because the consent is to those words (A §11.3). Under it, "Agree and save a card". Once agreed, one line says what is in place, and "Turn off". Turning it off happens at once, with a toast, and needs no confirmation (A §18).

## 6. The components this needs

All exist and are approved (`00-index.md`):
- Card (outline and filled)
- Button, ButtonLink and the async button
- Tabs (segmented, for the billing period)
- Badge ("Your plan")
- Banner (information, warning)
- Usage Meter
- Input, with its field parts
- Disclosure
- Toast
- State message
- Placeholder
- Reference ID
- Composer (its block)

**Nothing new is built.** A plan card is a Card composed by the feature module, not a new base component. The billing period uses the Tabs because it switches views of the same content in place (`components/Tabs.md`). Prices change with the Tabs' panel, and the Tabs' indicator glides as it already does.

## 7. Motion

Only what the components already do (`09-motion.md`):
- the Tabs' indicator gliding;
- the async button's spinner;
- a Banner arriving and closing;
- the Disclosure opening.

Prices switching between yearly and monthly may use the existing rolling number. A confirmed plan's name changes in place, with no celebration animation. Under reduced motion, every one of these is instant.

## 8. Sound

Under `15-sound.md`, one cue per moment:
- a confirmed plan or credits: `success`;
- an activation key accepted: `success`;
- a refusal: `error`;
- turning the fallback card off: the toast's own cue.

A cancelled payment plays nothing: nothing happened.

## 9. States and their words

Every string becomes a whole-message key with named placeholders (`CLAUDE.md` §5). Placeholders are filled and formatted as follows:
- `{plan}`: the plan's name, isolated (§12).
 is not drawn as `$US` inside a sentence (`FRONTEND_TECH_STACK.md` §5.4, 2026-12-09).
- `{date}`: `Intl.DateTimeFormat`, `dateStyle: "long"`.
- `{time}`: in the device's time zone. When the reset is today, the time alone (`hour: "numeric"`, `minute: "2-digit"`, as Chat formats it today, `ChatComposer.tsx:518-520`). Otherwise the day and the time (`dateStyle: "medium"`, `timeStyle: "short"`). The 5-day window's reset can be days away, so a time alone would name the wrong day (A §19, D4).
- `{hours}`, `{days}`: the windows' lengths, as numbers through `Intl`, so no digit is typed into a string.
- `{multiple}`: a whole number from G1, the smaller of the two windows' ratios to Plus, rounded down, so it never overstates (P3).
- `{institution}`: the backend's text, isolated with `dir="auto"`.
- `{reference}`: the Reference ID component.
- `{minutes}` and every count: ICU plural, with all six Arabic categories in the catalog.

Arabic follows `FRONTEND_TECH_STACK.md` §5.4: simple, clear Modern Standard Arabic, the grammatically unmarked second person, and Arabic-Indic digits through the formatters. **Where the backend sends its own words** (every billing refusal, `copy.py`), they are shown, and the catalog's words below are the fallback for a response without them (A §7.2).

### 9.1 Plans (`/plans`)

| State | English | Arabic |
|---|---|---|
| Title | Plans | الخطط |
| Lead: Idle, free answer used | You’ve used your free answer. Choose a plan to keep going. | استخدمت إجابتك المجانية. اختر خطة لتتابع. |
| Lead: Idle, free answer unused | You have one free answer. Here’s what each plan includes. | لديك إجابة مجانية واحدة. إليك ما تتضمنه كل خطة. |
| Lead: paused | Your {plan} plan is paused. Resume it to pick up where you left off. | خطة {plan} متوقفة مؤقتًا. استأنفها لتتابع من حيث توقفت. |
| Lead: paying | You’re on {plan}. To change your plan, open billing settings. | أنت على خطة {plan}. لتغيير خطتك، افتح إعدادات الفوترة. |
| Lead: on an institution’s plan (P5 (a), once G7 is fixed) | You’re on {plan} through {institution}. A plan of your own replaces it while you pay for it, and your institution’s plan comes back when yours ends. | أنت على خطة {plan} عبر {institution}. إذا اشتركت في خطة خاصة بك، فإنها تحلّ محلها طوال مدة اشتراكك، وتعود خطة مؤسستك عند انتهاء خطتك. |
| Lead: on an institution’s plan (P5 (c), until then) | You’re on {plan} through {institution}. | أنت على خطة {plan} عبر {institution}. |
| Billing period (accessible name) | Billing period | مدة الفوترة |
| Yearly / Monthly | Yearly / Monthly | سنويًا / شهريًا |
| Price, yearly | {amount} a year | {amount} في السنة |
| Price, monthly | {amount} a month | {amount} في الشهر |
| Daily equivalent | About {daily} a day | نحو {daily} في اليوم |
| Choose | Choose {plan} | اختيار {plan} |
| Resume (the held plan, paused) | Resume {plan} | استئناف {plan} |
| Leaving (busy) | Opening… | جارٍ الفتح… |
| The student’s own plan (badge) | Your plan | خطتك |
| Not offered for this period, yearly | Not available yearly right now. | غير متاحة بالدفع السنوي حاليًا. |
| Not offered for this period, monthly | Not available monthly right now. | غير متاحة بالدفع الشهري حاليًا. |
| Payment note | You’ll pay on a secure page, then come back here. | ستدفع في صفحة آمنة، ثم تعود إلى هنا. |
| Idle line | Idle includes one free answer, with the files it reads. | تتضمن خطة Idle إجابة مجانية واحدة، مع الملفات التي تقرؤها. |
| Key link | Have an activation key? | هل لديك مفتاح تفعيل؟ |
| Action, paying | Open billing settings | فتح إعدادات الفوترة |
| Loading (announced) | Loading plans | جارٍ تحميل الخطط |
| No plans for sale (`plans` empty) | Plans can’t be bought right now. Try again later. | لا يمكن شراء الخطط حاليًا. حاول مرة أخرى لاحقًا. |
| Failed to load | Plans couldn’t load. / Try again / Reference {reference} | تعذّر تحميل الخطط. / إعادة المحاولة / المرجع {reference} |
| Offline | You’re offline. Plans will appear when you’re back online. | أنت غير متصل بالإنترنت. ستظهر الخطط عند عودة الاتصال. |
| Can’t connect while leaving | Can’t connect. Check your connection and try again. | يتعذّر الاتصال. تحقّق من اتصالك وحاول مرة أخرى. |
| Refused (fallback for `billing_unavailable`) | Payment isn’t available right now. Nothing was charged. Try again shortly. | الدفع غير متاح حاليًا. لم يُخصم أي مبلغ. حاول مرة أخرى بعد قليل. |
| Refused (fallback for `already_subscribed`) | You already have a plan. Change it from billing settings. Nothing was charged. | لديك خطة بالفعل. غيّرها من إعدادات الفوترة. لم يُخصم أي مبلغ. |

**What a plan includes** (§5.1):

| Row | English | Arabic |
|---|---|---|
| Messages (P3, recommended) | {multiple}× Plus’s allowance / on Plus: “Plus’s allowance” | {multiple, plural, two {ضعف رصيد Plus} few {# أضعاف رصيد Plus} many {# ضعفًا من رصيد Plus} other {# ضعف رصيد Plus}} / في Plus: «رصيد Plus» |
| Web searches (P3) | {multiple}× Plus’s web searches | {multiple, plural, two {ضعف عمليات بحث Plus على الويب} few {# أضعاف عمليات بحث Plus على الويب} many {# ضعفًا من عمليات بحث Plus على الويب} other {# ضعف عمليات بحث Plus على الويب}} |
| Thinking | Thinking: {levels} (a list of the composer’s level names, `Intl.ListFormat`: “Quick, Light, Deep and Deepest”) | التفكير: {levels} («سريع وخفيف وعميق والأعمق») |
| Deep research, none | Deep research: not included | البحث المعمّق: غير مشمول |
| Deep research, runs (G1) | Deep research: {runs, plural, one {# run} other {# runs}} every {days, plural, one {day} other {# days}} | البحث المعمّق: {runs, plural, one {عملية واحدة} two {عمليتان} few {# عمليات} many {# عملية} other {# عملية}} كل {days, plural, one {يوم} two {يومين} few {# أيام} many {# يومًا} other {# يوم}} |
| Deep research, full | Deep research: within your allowance | البحث المعمّق: ضمن رصيدك |
| When it’s busy: standard | When it’s busy: your messages wait their turn | عند الازدحام: تنتظر رسائلك دورها |
| When it’s busy: priority | When it’s busy: your messages go ahead of Idle’s | عند الازدحام: تتقدّم رسائلك على رسائل Idle |
| When it’s busy: highest | When it’s busy: your messages go first | عند الازدحام: تأتي رسائلك أولًا |

`{runs}` is never zero: a plan without deep research uses the "not included" row. Every number in these rows goes through the formatter, so Arabic shows Arabic-Indic digits.

### 9.2 Plan and usage (`/plan`)

| State | English | Arabic |
|---|---|---|
| Title; account menu item | Plan and usage | الخطة والاستخدام |
| Plan name line | {plan} | {plan} |
| Idle, free answer unused | You’re on Idle. You have one free answer. / See plans | أنت على خطة Idle. لديك إجابة مجانية واحدة. / عرض الخطط |
| Idle, free answer used | You’re on Idle. You’ve used your free answer. / See plans | أنت على خطة Idle. استخدمت إجابتك المجانية. / عرض الخطط |
| Active, renewing (G2) | Billed {interval, select, year {yearly} other {monthly}}. Renews on {date}. | تُدفع {interval, select, year {سنويًا} other {شهريًا}}. تتجدّد في {date}. |
| Active, set to end (G2) | Ends on {date}. You keep it until then. | تنتهي في {date}، وتبقى لك حتى ذلك اليوم. |
| Past due | Your last payment didn’t go through. You keep {plan} while it’s tried again. Update your card in billing settings. / Open billing settings | لم تنجح عملية الدفع الأخيرة. تبقى على خطة {plan} أثناء إعادة المحاولة. حدّث بطاقتك من إعدادات الفوترة. / فتح إعدادات الفوترة |
| Paused | Your {plan} plan is paused. Everything you made is kept, and picks up where it left off when you resume. / Resume {plan} | خطة {plan} متوقفة مؤقتًا. كل ما أنشأته محفوظ، ويُستأنف من حيث توقف عند استئناف الخطة. / استئناف {plan} |
| Institutional (G2) | {plan} through {institution}. Paid through {date}. | خطة {plan} عبر {institution}. مدفوعة حتى {date}. |
| Allowance heading | Allowance | الرصيد |
| Pools | Messages / Web searches | الرسائل / عمليات البحث على الويب |
| Windows | Last {hours, plural, one {hour} other {# hours}} / Last {days, plural, one {day} other {# days}} | {hours, plural, one {آخر ساعة} two {آخر ساعتين} few {آخر # ساعات} many {آخر # ساعة} other {آخر # ساعة}} / {days, plural, one {آخر يوم} two {آخر يومين} few {آخر # أيام} many {آخر # يومًا} other {آخر # يوم}} |
| Left | {percent} left | يتبقّى {percent} |
| Near (backend `near`; existing words) | You’ve used most of your messages for now. | استخدمت معظم رسائلك المتاحة حاليًا. |
| Out (messages) | Out until {time} | نفدت حتى {time} |
| Out (web searches) | Out until {time} | نفدت حتى {time} |
| Extra credits (P4) | Extra credits: {credits} | الأرصدة الإضافية: {credits} |
| Billing settings heading | Billing settings | إعدادات الفوترة |
| Billing settings line | Change your plan, update your card, or cancel. | غيّر خطتك، أو حدّث بطاقتك، أو ألغِ الاشتراك. |
| Billing settings action | Open billing settings | فتح إعدادات الفوترة |
| Institution heading | Your institution | مؤسستك |
| Fallback heading | Keep your plan with your own card | احتفظ بخطتك ببطاقتك الخاصة |
| Fallback body | the server’s `wording`, whole | نص الخادم كما هو |
| Fallback action | Agree and save a card | الموافقة وحفظ بطاقة |
| Fallback agreed, card on file (G4) | Your card will keep {plan} if your institution’s plan isn’t renewed. / Turn off | ستُبقي بطاقتك خطة {plan} إذا لم يُجدَّد اشتراكك عبر مؤسستك. / إيقاف |
| Fallback agreed, no card yet (G4) | You agreed, but no card is saved yet, so nothing will be charged. / Save a card | وافقت، لكن لم تُحفظ أي بطاقة بعد، لذا لن يُخصم أي مبلغ. / حفظ بطاقة |
| Fallback turned off (toast) | Turned off. Nothing more is charged after any month already paid. | أُوقف. لن يُخصم أي مبلغ بعد أي شهر مدفوع مسبقًا. |
| Loading (announced) | Loading your plan | جارٍ تحميل خطتك |
| Failed | Your plan couldn’t load. / Try again / Reference {reference} | تعذّر تحميل خطتك. / إعادة المحاولة / المرجع {reference} |
| Offline | You’re offline. Your plan will appear when you’re back online. | أنت غير متصل بالإنترنت. ستظهر خطتك عند عودة الاتصال. |

### 9.3 The return and confirmation (A §8.3, §9.3)

| State | English | Arabic |
|---|---|---|
| The transient return | Coming back to Eulen | جارٍ العودة إلى Eulen |
| Cancelled | Payment cancelled. Nothing was charged. | أُلغي الدفع. لم يُخصم أي مبلغ. |
| Fallback card not saved | No card was saved. | لم تُحفظ أي بطاقة. |
| Confirming (plan) | Confirming your payment. You can keep using Eulen meanwhile. | جارٍ تأكيد الدفع. يمكنك متابعة استخدام Eulen في هذه الأثناء. |
| Confirming (credits, in the block) | Adding your extra credits… | جارٍ إضافة أرصدتك الإضافية… |
| Taking longer (plan, after one minute) | Still confirming your payment. Your plan will update here as soon as it’s confirmed. | ما زال تأكيد الدفع جاريًا. ستتحدّث خطتك هنا فور تأكيده. |
| Taking longer (credits, after one minute) | Still confirming your payment. Your extra credits will appear as soon as it’s confirmed. | ما زال تأكيد الدفع جاريًا. ستظهر أرصدتك الإضافية فور تأكيده. |
| Not confirmed yet (plan) | Your payment isn’t confirmed yet. If you were charged, your plan will update as soon as it is. / Check again / Reference {reference} | لم يُؤكَّد الدفع بعد. إذا خُصم المبلغ، ستتحدّث خطتك فور تأكيده. / التحقق مرة أخرى / المرجع {reference} |
| Not confirmed yet (credits, in the block) | Your payment isn’t confirmed yet. If you were charged, your extra credits will appear as soon as it is. / Check again / Reference {reference} | لم يُؤكَّد الدفع بعد. إذا خُصم المبلغ، ستظهر أرصدتك الإضافية فور تأكيده. / التحقق مرة أخرى / المرجع {reference} |
| Checking again (busy) | Checking… | جارٍ التحقق… |
| Can’t check right now (offline) | You’re offline. Checking again when you’re back online. | أنت غير متصل بالإنترنت. سيُعاد التحقق عند عودة الاتصال. |
| Can’t check right now (online, three failed reads) | Can’t check right now. Trying again. | يتعذّر التحقق الآن. تُعاد المحاولة. |
| Confirmed, plan (banner, toast elsewhere) | You’re on {plan} now. | أصبحت على خطة {plan}. |
| Confirmed, credits | Your extra credits are added. | أُضيفت أرصدتك الإضافية. |
| Back from billing settings, plan changed | Your plan is now {plan}. | أصبحت خطتك {plan}. |

### 9.4 Activation key (A §11.4)

| State | English | Arabic |
|---|---|---|
| Disclosure | Have an activation key? | هل لديك مفتاح تفعيل؟ |
| Label / hint | Activation key / From your institution | مفتاح التفعيل / من مؤسستك |
| Action / busy | Activate / Activating… | تفعيل / جارٍ التفعيل… |
| Empty | Enter your activation key. | أدخل مفتاح التفعيل. |
| Success (toast and plan section) | You’re on {plan} through {institution}, paid through {date}. | أصبحت على خطة {plan} عبر {institution}، مدفوعة حتى {date}. |
| Invalid (fallback; backend words first) | That key didn’t work. Check it with whoever gave it to you. | لم ينجح هذا المفتاح. راجِعه مع الجهة التي زوّدتك به. |
| Rate limited (`Retry-After`, rounded up to whole minutes, so never zero) | Too many tries. Try again in {minutes, plural, one {# minute} other {# minutes}}. | محاولات كثيرة. حاول مرة أخرى بعد {minutes, plural, one {دقيقة واحدة} two {دقيقتين} few {# دقائق} many {# دقيقة} other {# دقيقة}}. |
| Can’t connect | Can’t connect. Your key wasn’t used. Try again when you’re back online. | يتعذّر الاتصال. لم يُستخدم مفتاحك. حاول مرة أخرى عند عودة الاتصال. |

"Can't connect" is shown only after A §11.4's read confirms the plan did not change, so "your key wasn't used" is known, not assumed.

### 9.5 The composer's block (`20-chat.md` §5.6, now with somewhere to go)

| State | English | Arabic |
|---|---|---|
| Free answer used (replaces the catalog's current words, A §19, D1; amends `20-chat.md` §5.6's "the free chat is used") | You’ve used your free answer. / See plans | استخدمت إجابتك المجانية. / عرض الخطط |
| Out, with extra credits offered | (existing words, with the reset as `{time}` above) / Add credits | (النص الحالي مع وقت العودة كما في `{time}`) / إضافة أرصدة |
| Out, none offered | (existing words) / See plans | (النص الحالي) / عرض الخطط |
| Restored after the return (A §8.3) | the same block as before leaving, rebuilt from the pending purchase | الحظر نفسه كما كان قبل المغادرة |
| An action that needs more than any window holds (`exceeds_window`, its Banner, A §12), extra credits offered | This needs more than your plan’s allowance holds. Extra credits can cover it. / Add credits | يحتاج هذا إلى أكثر مما يتسع له رصيد خطتك. يمكن أن تغطيه الأرصدة الإضافية. / إضافة أرصدة |
| Extra credits refused (fallback for `overage_unavailable`) | Extra credits can’t be bought on this account. Contact support if this looks wrong. | لا يمكن شراء أرصدة إضافية على هذا الحساب. تواصل مع الدعم إذا بدا لك هذا خطأً. |
| Cancelled, back in the thread | Payment cancelled. Nothing was charged. | أُلغي الدفع. لم يُخصم أي مبلغ. |

## 10. Words: one term for each thing

| Thing | English | Arabic | Never |
|---|---|---|---|
| a plan | plan | خطة | subscription tier, package |
| the comparison page | Plans | الخطط | Pricing, Upgrade |
| the student's own page | Plan and usage | الخطة والاستخدام | Account, Subscription |
| what a plan allows over time | allowance | رصيد | quota, credits |
| what is bought at a block | extra credits | أرصدة إضافية | overage, top-up |
| the portal | billing settings | إعدادات الفوترة | portal, Stripe, the billing provider |
| the payment page | a secure page | صفحة آمنة | Stripe, checkout |
| the key | activation key | مفتاح التفعيل | code, licence |
| the seat | your institution's plan; "seat" only inside the backend's own words | اشتراكك عبر مؤسستك (as the approved emails and the consent wording say it, `AuthEmail.md` §7, `copy.py:866-868`) | licence |
| Idle's one free turn | free answer | إجابة مجانية | free chat (it is one question and its answer, `capabilities.py:232-239`), free trial |

D5 (A §19) records where the approved emails call the allowance «حصة»; changing approved email copy is the founders' call.

No string names Stripe, a provider, webhooks or confirmation mechanics (`CLAUDE.md` §6.1). The payment page itself is Stripe's, outside Eulen's words.

## 11. Decisions

**Lead decisions** (open to review):
- two pages, outside the rail (A §3);
- one primary action per view (§4);
- paying students see the comparison without Choose (§5.3);
- only what the web app offers today is listed (with P6);
- the Tabs for the billing period;
- no new component;
- the fallback's wording shown whole;
- no confirmation for turning the fallback off;
- banners in place, never a modal, for every outcome.

**Founder decisions** (decided 2026-12-07: the recommendation in each row was adopted).

| # | Question | Options and consequences | Recommendation |
|---|---|---|---|
| P1 | **"Plus visually central"** (blueprint §10.1) was written for Idle, Plus and Pro, where Plus is the middle of three. The paid plans are now Plus, Pro and Max, and in ladder order Pro is in the middle. | **(a)** Ladder order, Plus emphasized by fill, primary button and first place in reading order. Keeps order, conventions and RTL mirroring coherent. **(b)** Reorder to Pro, Plus, Max, so Plus is literally in the middle. Breaks the ladder: a student reads "more" in no consistent direction, and in RTL the mirrored order reads Max, Plus, Pro. **(c)** Show Idle, Plus, Pro, and Max apart. Contradicts "all paid plans together". | (a) |
| P2 | Where plans live | **(a)** `/plans` and `/plan`, reached from the account menu (A §3). **(b)** A section of Settings. Mixes this browser's appearance with the account's money, and has no address for "See plans". | (a) |
| P3 | How the difference in allowance is said (G1) | **(a)** Whole multiples of Plus, rounded down, the smaller of the two windows' ratios ("2× Plus's allowance" for Pro at today's configuration: 200/88 and 653/289). True and comparable, but abstract. **(b)** "About N messages every 5 hours", from the typical cost per message that `GET /v1/capabilities` already publishes for each thinking level (`costs[].typical_credits`). Easier to picture, but it varies with thinking level and files, so it needs a stated basis the student can check. **(c)** Raw credits. Meaningless to a student. | (a); (b) only with a stated basis the founders accept |
| P4 | Extra credits' unit | **(a)** "credits" with the number. **(b)** A share of the student's allowance. Changes as the plan changes. | (a) |
| P5 | A student on an institution's seat, offered personal plans? | **(a)** Only plans above the seat's, with the line that the seat resumes when the plan ends. **Depends on G7:** as the backend is written, a seat holder's personal plan whose first payment is not immediate can be charged and never applied (A §15). **(b)** All plans. A same-tier purchase pays twice for nothing. **(c)** None. Hides an option the backend allows, but charges no one for nothing. | (c) until G7 is fixed, then (a) |
| P6 | List capabilities not yet in the web app (Council, Dashboard, Writer, tasks, weekly recap)? | **(a)** No; each row appears when its surface ships. Every claim can be checked today. **(b)** Yes. A student would pay for something they can't find (`CLAUDE.md` §6.3). | (a) |
| P7 | A yearly-savings line | **(a)** None, only the daily equivalent. **(b)** "Save N%". A discount framing the blueprint rejects (§10.1). | (a) |
| P8 | Plan names in Arabic | **(a)** Latin script, isolated: «خطة Plus». **(b)** Transliterated (بلس، برو، ماكس). Would diverge from the identifiers `CLAUDE.md` §1 fixes. | (a) |
| P9 | The words for the deep research rows (§9.1) depend on G1 publishing runs per 5 days; without it, "Limited" has nothing a student can picture | **(a)** Ship with G1. **(b)** Ship without the row. | (a) |

## 12. Direction and mixed text

- **Mirroring.** The whole layout mirrors in Arabic: card order, the Tabs, the Banner's icon and action, the Disclosure's chevron. Not mirrored: the lock, the check, the logo, the Usage Meter's direction of fill relative to its own reading direction, which follows the component's own RTL rule (`components/UsageMeter.md`).
- **Isolation.** These are always in their own direction:
  - `{plan}` (Latin in Arabic), in `<bdi>`;
  - `{institution}` (the backend's text, either script), in `dir="auto"`;
  - `{reference}`, LTR;
  - the activation key field, `dir="ltr"`.
- **Numbers.** Prices, daily amounts, dates, percentages, counts and the windows' lengths (`{hours}`, `{days}`) all go through `Intl`, so Arabic shows Arabic-Indic digits and the locale's currency pattern. No digit is typed into a string.
- **Arabic typography.** No letter-spacing, no case transform, no synthetic italic. Prices and names keep the type roles of `04-type.md`, checked at Arabic sizes and line heights in `visual-qa`.

## 13. Accessibility (`CLAUDE.md` §4.4)

- **The plans:** a list (`ul`) of cards. Each card's title is a heading, its price is read as one phrase ("89 dollars a year, about 24 cents a day": $89 ÷ 365, rounded half-up to the cent by the backend), and its button's name includes the plan ("Choose Plus"). Emphasis never relies on color: the emphasized plan is also first, filled and has the primary button.
- **The billing period:** the Tabs' keyboard model (arrows, Home and End). The panel's change is announced through the selected tab.
- **Outcomes:** every confirmation state is a polite live announcement, once, never repeated per poll. "Not confirmed yet" is a status message (WCAG 4.1.3), not an alert. No time limit is imposed on the student (WCAG 2.2.1): polling waits, the student never has to.
- **Focus:**
  - after the return, on the destination's heading;
  - after a refusal, on the field or the button it concerns;
  - after a successful key, on the plan section's heading.
- **Targets:** every control is at least 44×44 CSS px (`CLAUDE.md` §4.2).
- **Display settings:** large text reflows to one column with nothing clipped at 200%. Forced colors and increased contrast use the components' existing treatments. Under reduced motion everything is instant (§7).

## 14. Approval

Reviewed with `21-plans-usage-billing-architecture.md`. Approval covers this brief's composition, behavior and words, and the answers to P1–P9. Building waits for the founders' instruction. When built, the slice is verified as A §16 sets out, and through `visual-qa`.

## 15. Backend changes this relies on

A §15: G1 (what separates the plans: allowances and deep research runs), G2 (the account's billing facts, and the "Billing settings" alignment of D3), G4 (a card on file for the fallback), G5 (test only), G6 (a first payment that never completes must not leave a "paused" plan the student never had), and G7 if P5 is (a). G3 (the extra credits' price) is recommended. With it, "Add credits" can say "Add credits ({amount})" before the student leaves.

## 16. Success signals

No new analytics. Two signals need new log lines through the existing logging (`FRONTEND_TECH_STACK.md` §3.16), and are marked; the rest come from the backend's own records:
- **No student reaches the free answer's end without a way on:** every `free_allowance_exhausted` shown carries "See plans". Checked by tests, not measured.
- **Confirmations end in the fast phase** (new log lines): the "taking longer" and "not confirmed yet" states each log once, with their reference. Each occurrence is investigated. How often they occur is not yet known: hosted latency is unmeasured until A §16.4 records it.
- **No double charge from a double press or a retry:** one checkout session per idempotency key at Stripe.
- **Support contacts asking "did my payment go through?":** none that the interface could have answered.

## 17. Not in this brief, by design

- Institutional purchasing (sales-led, `billing/router.py:21-24`).
- Usage history (a backend enhancement, `components/UsageMeter.md`).
- The Dashboard's usage widget (its own brief).
- Onboarding's mention of plans (its brief; and no prompt at sign-up, blueprint §10.7).
- The payment page's own design (it is Stripe's).
- Comparison rows for surfaces not yet built (P6).
