status: approved by the founders on 2026-11-23 (decision D20: account emails carry Eulen's identity, are sent through the backend's own email service, and follow each student's language). Implemented in `eulen-backend`. Since 2026-12-03 every notification email uses the same design (D22, §7).
inputs: founder instruction of 2026-11-23, 06-color.md, 04-type.md, 16-brand.md, eulen-backend/EULEN_VOICE.md, eulen-backend `eulen/accounts/copy.py` (Arabic register), FRONTEND_TECH_STACK.md §3.15 and §8.2
unknowns: none for the design; delivery behavior in each mail client is checked on real clients when the sending domain is live
grounding: HIG-COLOR, HIG-TYPOGRAPHY, WCAG 1.4.1, 1.4.3, 2.4.4

# Account emails

The messages the sign-in server asks Eulen to send: confirming an address at sign-up, resetting a password, and every other account message the server can send in Eulen's configuration. They are the first thing a new student receives from Eulen, so they carry the identity and the student's language from the first line.

## 1. Delivery

- The sign-in server does not send these itself. It hands each message to the backend, which renders it and sends it through the same email service as Eulen's other mail.
- Each email has two parts: the designed HTML below, and a plain-text part with the same words, for clients that show only text.
- **No remote content:** no remote images, no web fonts, no tracking pixels, no open or click tracking. Click tracking would rewrite the links through a third party's domain and expose the one-time values inside them.

## 2. Language and direction

- The email is in the student's language: their saved preference if their Eulen account exists; otherwise the language the interface was in when they signed up (sent by the client as `locale`, §6); otherwise English, the backend's default. The sign-up language becomes the account's saved language when the account is created, so the student's emails do not switch language after their first sign-in.
- Arabic emails set `lang="ar"` and `dir="rtl"` on the document and on every layout table, and align text to the right; English sets `lang="en"`, `dir="ltr"` and aligns left. Email clients do not support logical properties reliably, so alignment is set per language when the email is rendered.
- "Eulen" stays in Latin script in both languages, isolated so it keeps its own direction (`<bdi>` in HTML, Unicode isolates in plain text).
- Links, email addresses and codes stay left-to-right inside Arabic text. A verification code keeps the digits the server issued, because the student types it as written.
- No letter-spacing, synthetic italics or case transforms on Arabic (`CLAUDE.md` §5).

## 3. Layout

One column on the one background, with no card or box around it (`06-color.md` §1):

1. The app icon (`brand/eulen-app-icon.svg`, an Ivory mascot on a Royal Blue tile), 48 × 48 px, embedded in the message as a PNG at twice that size, with `alt="Eulen"`. It is the only place Royal Blue appears, and the tile carries its own ground, so it reads on light and dark email backgrounds alike (`16-brand.md` §3).
2. The heading.
3. The body sentence.
4. The primary button, or for a code, the code set large.
5. The fallback line with the full link, for clients where the button does not work.
6. A hairline rule, then the footer sentence that says why the email arrived and what to do if it was not expected.

Email clients do not reliably support `rem`, so sizes are in px; mail clients' own text scaling still applies.

| Element | English | Arabic | Color (light · dark where supported) |
|---|---|---|---|
| Page | — | — | background `#FAF9F7` · `#171613` |
| Heading | 24 px / 32 px, weight 600 | 26 px / 40 px, weight 600 | `#1F1E1B` · `#FAF9F7` |
| Body | 16 px / 26 px | 17 px / 30 px | `#1F1E1B` · `#FAF9F7` |
| Button | 16 px, weight 600; at least 48 px tall; 14 px × 24 px padding; 12 px radius | 17 px, weight 600; same box | background `#1F1E1B`, label `#FAF9F7` · background `#FAF9F7`, label `#171613` |
| Code | 28 px / 36 px, weight 600, `dir="ltr"` | same | `#1F1E1B` · `#FAF9F7` |
| Fallback line and footer | 14 px / 22 px | 15 px / 26 px | `#5D5A56` · `#BAB7B2` |
| Rule | 1 px | 1 px | `#DEDCD8` · `#302F2C` |

- **Content width:** at most 560 px, centered. **Padding:** 32 px top and bottom, 24 px at the sides. **Gaps:** 24 px between blocks.
- **Fonts:** English `"Inter", -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`; Arabic `"Rubik", "Segoe UI", Tahoma, "Geeza Pro", Arial, sans-serif`. Nothing is downloaded: a reader who has the brand faces sees them, and everyone else gets the system face.
- **Dark appearance:** the document declares `color-scheme: light dark` and supplies the dark values under `prefers-color-scheme: dark` for clients that honor it. Clients that recolor messages on their own still keep the app icon readable, because the tile has its own ground.
- **The button is the text color, never Royal Blue**, as in the product (`06-color.md` §4, rule 3). It is a table-based button that works without images or CSS support for `border-radius`.
- **Contrast:** body text 15.84:1, secondary text 6.52:1, button label 15.84:1 in light; 17.20:1, 9.05:1 and 17.20:1 in dark (the token values in `06-color.md`).
- **Accessibility:** layout tables have `role="presentation"`; the heading is a heading; the button and the link read as what they do; the hidden preview text repeats the body sentence and nothing else.

## 4. Words

Eulen's voice, kept plain because these are functional messages. Every message follows §3 in this order: subject, heading, body, button (or code line), footer. Each one also gets the shared fallback line:

- English: "If the button doesn't work, copy this link into your browser:"
- Arabic: "إذا لم يعمل الزر، انسخ هذا الرابط في متصفحك:"

The Arabic matches the register of the backend's existing Arabic copy (`eulen/accounts/copy.py`).

### 4.1 Confirm your address (sign-up)

| | English | Arabic |
|---|---|---|
| Subject | Confirm your email for Eulen | أكِّد بريدك الإلكتروني لحسابك في Eulen |
| Heading | Confirm your email | أكِّد بريدك الإلكتروني |
| Body | Confirm this address to finish setting up your Eulen account. | أكِّد هذا العنوان لإكمال إعداد حسابك في Eulen. |
| Button | Confirm email | تأكيد البريد الإلكتروني |
| Footer | If you didn't sign up for Eulen, you can ignore this email. | إذا لم تُنشئ حسابًا في Eulen، يمكنك تجاهل هذه الرسالة. |

### 4.2 Reset your password

| | English | Arabic |
|---|---|---|
| Subject | Reset your Eulen password | إعادة تعيين كلمة المرور في Eulen |
| Heading | Reset your password | أعِد تعيين كلمة المرور |
| Body | Choose a new password for your Eulen account. | اختر كلمة مرور جديدة لحسابك في Eulen. |
| Button | Choose a new password | اختيار كلمة مرور جديدة |
| Footer | If you didn't ask to reset your password, you can ignore this email. Your password stays the same. | إذا لم تطلب إعادة تعيين كلمة المرور، يمكنك تجاهل هذه الرسالة، وستبقى كلمة مرورك كما هي. |

### 4.3 Other account messages the sign-in server can send

These exist only if the pinned server can send them under Eulen's configuration; the backend implementation verifies which ones are reachable and refuses the rest. Sign-in by email link stays enabled and supported (D21).

| Message | | English | Arabic |
|---|---|---|---|
| Sign-in link | Subject | Your Eulen sign-in link | رابط تسجيل الدخول إلى Eulen |
| | Heading | Sign in to Eulen | سجِّل الدخول إلى Eulen |
| | Body | Use this link to sign in to your account. | استخدم هذا الرابط لتسجيل الدخول إلى حسابك. |
| | Button | Sign in | تسجيل الدخول |
| | Footer | If you didn't try to sign in, you can ignore this email. | إذا لم تحاول تسجيل الدخول، يمكنك تجاهل هذه الرسالة. |
| New email address (sent to the new address) | Subject | Confirm your new email for Eulen | أكِّد بريدك الإلكتروني الجديد لحسابك في Eulen |
| | Heading | Confirm your new email | أكِّد بريدك الإلكتروني الجديد |
| | Body | Confirm this address to use it for your Eulen account. | أكِّد هذا العنوان لاستخدامه في حسابك في Eulen. |
| | Button | Confirm new email | تأكيد البريد الجديد |
| | Footer | If you didn't ask to change your email, you can ignore this email. | إذا لم تطلب تغيير بريدك الإلكتروني، يمكنك تجاهل هذه الرسالة. |
| Email change (sent to the current address) | Subject | Confirm the change to your email | أكِّد تغيير بريدك الإلكتروني |
| | Heading | Confirm the change to your email | أكِّد تغيير بريدك الإلكتروني |
| | Body | Your Eulen account's email is changing to {new_email}. Confirm the change from this address too. | سيتغيّر البريد الإلكتروني لحسابك في Eulen إلى {new_email}. أكِّد التغيير من هذا العنوان أيضًا. |
| | Button | Confirm the change | تأكيد التغيير |
| | Footer | If you didn't ask for this, don't confirm. Your email stays the same. | إذا لم تطلب ذلك، فلا تؤكِّد التغيير، وسيبقى بريدك الإلكتروني كما هو. |
| Verification code | Subject | Your Eulen verification code | رمز التحقق الخاص بك في Eulen |
| | Heading | Your verification code | رمز التحقق الخاص بك |
| | Body | Enter this code to continue: | أدخل هذا الرمز للمتابعة: |
| | Code | {code} | {code} |
| | Footer | If you didn't ask for a code, you can ignore this email. | إذا لم تطلب رمزًا، يمكنك تجاهل هذه الرسالة. |

No message states how long its link lasts: the lifetime is the sign-in server's setting, and repeating it in the copy would create a second source that can drift (`CLAUDE.md` §6, item 3).

## 5. Security and privacy

- The only values inserted into a message are its link, the new address (for an email change) and a code. All are escaped for HTML.
- The link is built from Eulen's configured client origin and the `/verify` route (`FRONTEND_TECH_STACK.md` §3.15), never from untrusted input.
- Links, codes and one-time values never appear in logs, error reports, monitoring or stored rows (`FRONTEND_TECH_STACK.md` §8.2). The email body is not stored.
- A message is sent only for a request the backend has verified came from the sign-in server.

## 6. Client contract

At sign-up, the client sends the interface language as `options.data.locale` (`"ar"` or `"en"`). Any other value is ignored. The backend uses it for emails sent before the student's Eulen account exists, and saves it as the account's language when the account is created, so every email the backend sends stays in that language until the student changes it (D23).

## 7. Notification emails

Every notification email uses this spec's design (D22, implemented 2026-12-03 in `eulen-backend` `eulen/accounts/email_layout.py`, one layout shared with the account emails): the same delivery (§1), language and direction (§2), layout, sizes, colors and dark appearance (§3), and the same rules for values (§5). They are sent only for the categories the student has left on for email, in their saved language (D23).

What differs from an account email:

- **The action** is always **Open Eulen**, leading to the client's origin (`<client origin>/`), with the shared fallback line and the link written out beneath it. The link comes from configuration, never from the notification. A deployment with no client origin sends the same words without a button.
- **The footer** names the email setting that sent the message and where to turn it off, one whole sentence per category (§7.2).
- **Values a person typed** (a task's name, an institution's name) are escaped and isolated with their own direction (`<bdi dir="auto">` in HTML, first-strong isolates in plain text). In Arabic, a left-to-right mark follows the price, so the `US$` that closes it is not drawn as `$US` before the Arabic word after it; the number stays first, as CLDR orders it.
- **Numbers, dates and prices** are formatted for the reader's language, in Arabic-Indic digits in Arabic (`FRONTEND_TECH_STACK.md` §5.4). A count agrees with its noun per Arabic plural category.
- No message names a plan or a price except the seat notice that discloses a charge, and none states a time it cannot keep.

### 7.1 Messages

The subject is the heading, except where the table gives both. The button is **Open Eulen** / **فتح Eulen** in every message.

| Message (when it is sent) | | English | Arabic |
|---|---|---|---|
| Streak milestone (a streak reaches 3, 7, 14, 30, 60, 100, 200 or 365 days) | Subject and heading | {days} days in a row | {days} أيام / يومًا / يوم على التوالي (by plural category) |
| | Body | You've studied with me every day for the last {days} days. | درست معي كل يوم طوال آخر {days} أيام / يومًا / يوم. |
| Task result (a scheduled task or its research run produced a result) | Subject and heading | Your task has a new result | لمهمتك نتيجة جديدة |
| | Body | Your task “{task}” has finished and has something for you. | انتهت مهمتك “{task}” ولديها ما تعرضه عليك. |
| Task could not finish (its target was unreachable, its research run failed, or Eulen's own error) | Subject and heading | Your task couldn't finish its latest run | لم تتمكن مهمتك من إكمال آخر تشغيل لها |
| | Body | Your task “{task}” couldn't finish its latest run, so I can't tell you whether anything has changed. | لم تتمكن مهمتك “{task}” من إكمال آخر تشغيل لها، لذلك لا أستطيع أن أخبرك إن كان قد تغيّر شيء. |
| Task paused (no result and no failed run to report) | Subject and heading | Your task is paused | مهمتك متوقفة مؤقتًا |
| | Body | Your task “{task}” is paused, so it won't run again until you resume it. | مهمتك “{task}” متوقفة مؤقتًا، ولن تعمل مجددًا حتى تستأنفها. |
| | Second paragraph, when a result or a failed run also paused it | I've paused it, so it won't run again until you resume it. | أوقفتُها مؤقتًا، فلن تعمل مجددًا حتى تستأنفها. |
| Council session ready | Subject and heading | Your Council session is ready | جلسة المجلس الخاصة بك جاهزة |
| | Body | Your Council session has finished, and its answer is ready for you to read. | انتهت جلسة المجلس الخاصة بك، وإجابتها جاهزة لتقرأها. |
| Weekly recap (a recap was made for a week that had something in it) | Subject and heading | Your week, summed up | ملخّص أسبوعك |
| | Body | Your recap for the week of {date} is ready. | ملخّص أسبوعك الذي بدأ في {date} جاهز. |
| Messages running low (once per descent) | Subject and heading | You're close to the end of your messages | أوشكت رسائلك على النفاد |
| | Body | You've used most of the messages in your current window. I'll let you know when it's full again. | استخدمت معظم الرسائل المتاحة في حصتك الحالية. سأخبرك حين تمتلئ من جديد. |
| Web searches running low | Subject and heading | You're close to the end of your web searches | أوشكت عمليات البحث في الويب على النفاد |
| | Body | You've used most of the web searches in your current window. Everything else still works, and I'll let you know when they're back. | استخدمت معظم عمليات البحث في الويب المتاحة في حصتك الحالية. كل شيء آخر ما زال يعمل، وسأخبرك حين تتجدد. |
| Messages refilled (the window a warning named is full again) | Subject and heading | Your messages have refilled | تجددت رسائلك |
| | Body | Your window for messages is full again, so you can pick up where you left off. | امتلأت حصة رسائلك من جديد، ويمكنك المتابعة من حيث توقفت. |
| Web searches refilled | Subject and heading | Your web searches have refilled | تجددت عمليات البحث في الويب |
| | Body | Your window for web searches is full again, so I can search the web for you. | امتلأت حصة البحث في الويب من جديد، ويمكنني البحث في الويب من أجلك. |
| Seat ending, saved card will continue the plan (seven days before) | Subject | Your seat through {institution} ends on {date} | ينتهي اشتراكك عبر {institution} في {date} |
| | Heading | Your seat ends on {date} | ينتهي اشتراكك في {date} |
| | Body (founder-approved, 2026-10-22) | Your seat through {institution} ends on {date}. If it isn't renewed, I'll charge your saved card {price} a month from then, so you keep your plan. | ينتهي اشتراكك عبر {institution} في {date}. إن لم يُجدَّد، سأخصم {price} شهريًا من بطاقتك المحفوظة ابتداءً من ذلك اليوم، لتبقى خطتك كما هي. |
| Seat ending, plan will pause | Subject and heading | as above | as above |
| | Body (founder-approved, 2026-10-22) | Your seat through {institution} ends on {date}. If it isn't renewed, your plan pauses then. Nothing is lost, and you can keep it going from billing settings. | ينتهي اشتراكك عبر {institution} في {date}. إن لم يُجدَّد، تتوقف خطتك مؤقتًا في ذلك اليوم ويبقى كل ما لديك محفوظًا، ويمكنك مواصلتها من إعدادات الفوترة. |

Dates are written as "23 November 2026" in English and "٢٣ نوفمبر ٢٠٢٦" in Arabic.

### 7.2 Footers

| Category | English | Arabic |
|---|---|---|
| Streak | You're getting this email because streak emails are on. You can turn them off in Eulen's notification settings. | وصلتك هذه الرسالة لأن رسائل أيام الدراسة المتتالية مفعّلة. يمكنك إيقافها من إعدادات الإشعارات في Eulen. |
| Tasks | You're getting this email because emails about your tasks are on. You can turn them off in Eulen's notification settings. | وصلتك هذه الرسالة لأن رسائل مهامك مفعّلة. يمكنك إيقافها من إعدادات الإشعارات في Eulen. |
| Council | You're getting this email because emails about Council sessions are on. You can turn them off in Eulen's notification settings. | وصلتك هذه الرسالة لأن رسائل جلسات المجلس مفعّلة. يمكنك إيقافها من إعدادات الإشعارات في Eulen. |
| Weekly recap | You're getting this email because weekly recap emails are on. You can turn them off in Eulen's notification settings. | وصلتك هذه الرسالة لأن رسائل الملخّص الأسبوعي مفعّلة. يمكنك إيقافها من إعدادات الإشعارات في Eulen. |
| Usage | You're getting this email because emails about your usage are on. You can turn them off in Eulen's notification settings. | وصلتك هذه الرسالة لأن رسائل الاستخدام مفعّلة. يمكنك إيقافها من إعدادات الإشعارات في Eulen. |
| Billing | You're getting this email because billing emails are on. You can turn them off in Eulen's notification settings. | وصلتك هذه الرسالة لأن رسائل الفوترة مفعّلة. يمكنك إيقافها من إعدادات الإشعارات في Eulen. |

The notification settings surface should name each category with the same words as its footer, so the footer points at a switch the student can find.

### 7.3 Not yet verified

Rendering in Gmail, Outlook and Apple Mail is checked with the account emails' acceptance tests (§8), before real delivery is enabled.

## 8. Going live

Account emails reach students only after this sequence, in this order (D24):

1. Deploy the backend with its four settings: the hook secret, the client origin, the email API key and the sender address. A production backend refuses to start without them.
2. Verify the backend is ready.
3. Update the auth server's configuration to hand its mail to the backend.
4. Remove the obsolete mail settings.

**Mandatory acceptance tests before real delivery is enabled.** All three must pass, and none is run before the first production deployment:

1. The emails render correctly in Gmail, Outlook and Apple Mail, in Arabic and English.
2. Real delivery through Resend works.
3. Link tracking is off, links arrive unrewritten, and no one-time value is exposed.
