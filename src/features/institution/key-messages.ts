import type { Locale } from "../../lib/i18n/locales";

/**
 * The activation key's own words (36-institution.md §8.2), in English and Arabic: sign-up's optional
 * field, "Check your email" with a key, `/activate` and the "Read as" line both forms show. Kept apart
 * from the app's catalog so they load with sign-up and `/activate`, never with the first page
 * (FRONTEND_TECH_STACK.md §8.1 D), and apart from the admin page's words, which sign-up never needs.
 * Merged over the app's words at run time by `KeyI18n`. The refusals stay the plans pages' (`plan.key.*`).
 */
const en = {
  "key.disclosure": "Have an activation key?",
  "key.label": "Activation key",
  "key.signUpHint": "From your institution. You can also add it later.",
  "key.signUpReady": "Your key is ready. It’s used after your account is set up.",
  "key.checkEmail":
    "Open the link on this device and your key will be waiting. Somewhere else, you can enter it after you sign in.",
  "key.readAs": "Read as {key}",
  "key.lead": "It puts this account on your institution’s plan. Each key works once.",
  "key.filled": "Your key is filled in. Check it, then activate it.",
  "key.privacy":
    "Your institution’s administrator will see your email address and how much you use Eulen on this plan. They won’t see what you ask, write or upload.",
  "key.notNow": "Not now",
  "key.offline": "You’re offline. You can activate your key when you’re back online.",
  "key.success.title": "You’re on {plan}",
  "key.success.body": "Through {institution}, paid through {date}.",
  "key.success.bodyUndated": "Through {institution}.",
  "key.startChat": "Start a chat",
  "key.continue": "Continue",
  "key.seePlan": "See your plan",
};

export type KeyMessageId = keyof typeof en;

const ar: Record<KeyMessageId, string> = {
  "key.disclosure": "هل لديك مفتاح تفعيل؟",
  "key.label": "مفتاح التفعيل",
  "key.signUpHint": "من مؤسستك. يمكنك أيضًا إضافته لاحقًا.",
  "key.signUpReady": "مفتاحك جاهز. سيُستخدم بعد إعداد حسابك.",
  "key.checkEmail":
    "افتح الرابط على هذا الجهاز وسيكون مفتاحك بانتظارك. على جهاز آخر، يمكنك إدخاله بعد تسجيل الدخول.",
  "key.readAs": "يُقرأ هكذا: {key}",
  "key.lead": "يضع هذا المفتاح حسابك على خطة مؤسستك. يعمل كل مفتاح مرة واحدة.",
  "key.filled": "مفتاحك مُدخَل. راجِعه ثم فعّله.",
  "key.privacy":
    "سيرى مسؤول مؤسستك بريدك الإلكتروني ومقدار استخدامك لـEulen على هذه الخطة. لن يرى ما تسأل عنه أو تكتبه أو ترفعه.",
  "key.notNow": "ليس الآن",
  "key.offline": "أنت غير متصل بالإنترنت. يمكنك تفعيل مفتاحك عند عودة الاتصال.",
  "key.success.title": "أصبحت على خطة {plan}",
  "key.success.body": "عبر {institution}، مدفوعة حتى {date}.",
  "key.success.bodyUndated": "عبر {institution}.",
  "key.startChat": "ابدأ محادثة",
  "key.continue": "متابعة",
  "key.seePlan": "اعرض خطتك",
};

/** The key's own words, merged over the app's by `KeyI18n`. */
export const KEY_MESSAGES: Record<Locale, Record<KeyMessageId, string>> = { en, ar };
