import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * The consent step's own words (docs/design/55-consent.md §3), in English and Arabic. Kept apart from the
 * app's catalog so they load with the step, which an account sees once for each version of the texts.
 *
 * Jordan is named because the law asks for this consent and for what is said beside it (Personal Data
 * Protection Law No. 24 of 2023, Article 15(a)(5)): a founder-instructed exception to CLAUDE.md §6.2
 * (docs/design/53-site-privacy-and-security.md §2).
 */
const en = {
  "consent.new.title": "Before we start",
  "consent.new.lead":
    "Please read the <terms>Terms</terms> and the <privacy>Privacy Policy</privacy>. I need your agreement to work with you.",
  "consent.existing.title": "One thing I need from you",
  "consent.existing.lead":
    "Please read the <terms>Terms</terms> and the <privacy>Privacy Policy</privacy>. I need your agreement to go on working with you. Everything you’ve made is still here.",
  "consent.outdated.title": "The Terms and Privacy Policy have changed",
  "consent.outdated.lead":
    "You agreed to the version of {accepted}. The version of {version} applies now. Please read the <terms>Terms</terms> and the <privacy>Privacy Policy</privacy> again. Everything you’ve made is still here.",
  "consent.webSearch":
    "I search the web when I look for sources. You can turn that off now, or at any time in Settings.",
  "consent.webSearch.keepOff": "Keep it off",
  "consent.webSearch.kept": "I won’t search the web. You can turn it on in Settings.",
  "consent.texts": "I accept the Terms and the Privacy Policy.",
  "consent.abroad":
    "I agree to my data being processed outside the Hashemite Kingdom of Jordan, and passed to those who help provide Eulen.",
  "consent.abroad.note":
    "Eulen can’t work without this. Some of the countries involved don’t give personal data the level of protection that Jordanian law sets.",
  "consent.adult": "I’m 18 or over.",
  "consent.missing": "Tick this to continue.",
  "consent.accept": "Agree and continue",
  "consent.accepting": "Saving",
  "consent.failed": "Couldn’t save your agreement. Try again.",
  "consent.failed.connection": "Couldn’t reach Eulen. Check your connection, then try again.",
  "consent.changed":
    "The texts changed while this page was open. Please read them and agree again.",
  "consent.otherwise": "If you don’t agree",
  "consent.otherwise.new": "You can sign out and come back to this later, or delete your account.",
  "consent.otherwise.existing":
    "You can still open and export what you’ve made. In Settings you can cancel your plan or delete your account. You can’t add or change anything until you agree.",
  "consent.look": "Open my work",
} as const;

const ar: Record<keyof typeof en, string> = {
  "consent.new.title": "قبل أن نبدأ",
  "consent.new.lead":
    "اقرأ من فضلك <terms>الشروط</terms> و<privacy>سياسة الخصوصية</privacy>. أحتاج إلى موافقتك لأعمل معك.",
  "consent.existing.title": "أحتاج منك إلى أمر واحد",
  "consent.existing.lead":
    "اقرأ من فضلك <terms>الشروط</terms> و<privacy>سياسة الخصوصية</privacy>. أحتاج إلى موافقتك لأواصل العمل معك. وكل ما أنجزته ما زال هنا.",
  "consent.outdated.title": "تغيّرت الشروط وسياسة الخصوصية",
  "consent.outdated.lead":
    "وافقت على نسخة {accepted}، والنسخة السارية الآن هي نسخة {version}. اقرأ من فضلك <terms>الشروط</terms> و<privacy>سياسة الخصوصية</privacy> من جديد. وكل ما أنجزته ما زال هنا.",
  "consent.webSearch":
    "أبحث في الويب حين أبحث عن مصادر. يمكنك إيقاف ذلك الآن، أو في أي وقت من الإعدادات.",
  "consent.webSearch.keepOff": "إبقاؤه متوقفًا",
  "consent.webSearch.kept": "لن أبحث في الويب. يمكنك تفعيل ذلك من الإعدادات.",
  "consent.texts": "أقبل الشروط وسياسة الخصوصية.",
  "consent.abroad":
    "أوافق على معالجة بياناتي خارج المملكة الأردنية الهاشمية، وعلى نقلها إلى من يساعد في تقديم Eulen.",
  "consent.abroad.note":
    "لا يمكن أن يعمل Eulen دون ذلك. وبعض الدول المعنية لا توفّر للبيانات الشخصية مستوى الحماية الذي يحدده القانون الأردني.",
  "consent.adult": "عمري ١٨ عامًا أو أكثر.",
  "consent.missing": "حدّد هذا المربع للمتابعة.",
  "consent.accept": "أوافق وأتابع",
  "consent.accepting": "جارٍ الحفظ",
  "consent.failed": "تعذّر حفظ موافقتك. حاول مرة أخرى.",
  "consent.failed.connection": "تعذّر الوصول إلى Eulen. تحقّق من اتصالك، ثم حاول مرة أخرى.",
  "consent.changed": "تغيّرت النصوص وهذه الصفحة مفتوحة. اقرأها من فضلك ووافق عليها من جديد.",
  "consent.otherwise": "إن لم توافق",
  "consent.otherwise.new": "يمكنك تسجيل الخروج والعودة إلى هذا لاحقًا، أو حذف حسابك.",
  "consent.otherwise.existing":
    "ما زال بإمكانك فتح ما أنجزته وتصديره. ومن الإعدادات يمكنك إلغاء خطتك أو حذف حسابك. ولا يمكنك إضافة شيء أو تغييره حتى توافق.",
  "consent.look": "افتح أعمالي",
};

export const CONSENT_MESSAGES: Record<Locale, Record<keyof typeof en, string>> = { en, ar };
export type MessageId = AppMessageId | keyof typeof en;
