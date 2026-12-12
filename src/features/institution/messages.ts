import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * The institution page's own words (36-institution.md §8.1), in English and Arabic, in the register of
 * AIMWARE_VOICE.md §5.8: warmth without wit, no procurement dialect. Kept apart from the app's catalog so
 * they load with the page, never with the first page (FRONTEND_TECH_STACK.md §8.1 D); merged over the
 * app's words at run time by `InstitutionI18n`. The rail's "Institution" is the app's (`institution.title`).
 */
const en = {
  "institution.loading": "Loading your institution",
  "institution.lead":
    "{plan} for {seats, plural, one {# seat} other {# seats}}, paid through {date}.",
  "institution.leadUndated": "{plan} for {seats, plural, one {# seat} other {# seats}}.",
  "institution.lapsed":
    "Your institution’s plan is on hold until it’s renewed. Keys that haven’t been used won’t work until then. Students who already joined keep {plan} until {date}.",
  "institution.lapsedUndated":
    "Your institution’s plan is on hold until it’s renewed. Keys that haven’t been used won’t work until then.",
  "institution.ended":
    "Your institution’s plan ended on {date}, and students’ seats ended with it.",
  "institution.renew": "To renew, email {email}.",
  "institution.privacy":
    "You can see each student’s email address and how much they use Eulen on their seat. You can’t see what they ask, write or upload.",
  "institution.admin": "To make someone else this page’s administrator, email {email}.",
  "institution.seats": "Seats",
  "institution.seats.summary": "{activated} of {seats} activated",
  "institution.seats.activated": "Activated",
  "institution.seats.unused": "Not activated yet",
  "institution.seats.count": "{count, plural, one {# seat} other {# seats}}",
  "institution.seats.total": "Seats bought",
  "institution.seats.none": "This plan has no seats.",
  "institution.keys": "Giving out keys",
  "institution.keys.how":
    "Each student needs one key from the list that came with your agreement. They enter it when they create their Eulen account, or you can send each key as a link like this:",
  "institution.keys.example": "the link, with a key in place of KEY",
  "institution.keys.once":
    "Each key works once. Eulen can’t show keys again, so keep your list somewhere safe. For more seats, or if the list is lost, email {email}.",
  "institution.students": "Students",
  "institution.actions": "Actions",
  "institution.credits": "Credits used",
  "institution.actions.hint":
    "An action is one thing Eulen does for a student, such as an answer, reading a file or a web search, so one message can count as more than one.",
  "institution.table": "Students on a seat",
  "institution.column.email": "Email",
  "institution.column.activated": "Activated",
  "institution.export": "Export students",
  "institution.export.busy": "Exporting",
  "institution.export.done": "Student list exported",
  "institution.export.failed": "The student list couldn’t be exported",
  "institution.export.offline": "You can export when you’re back online.",
  "institution.empty.title": "No seats activated yet",
  "institution.empty.description": "When a student uses a key, their email address appears here.",
  "institution.usageFailed": "How much students use couldn’t load, so it isn’t shown.",
  "institution.failed": "Your institution’s page couldn’t load.",
  "institution.offline": "You’re offline. What’s shown may not be the latest.",
  "institution.offlineEmpty":
    "You’re offline. Your institution’s page will load when you’re back online.",
  "institution.notAdmin.title": "This page is for an institution’s administrator",
  "institution.notAdmin.description":
    "Have an activation key from your institution? You can use it here.",
  "institution.notAdmin.useKey": "Use a key",
  "institution.notAdmin.toChat": "Go to chat",
};

export type InstitutionMessageId = keyof typeof en;

const ar: Record<InstitutionMessageId, string> = {
  "institution.loading": "جارٍ تحميل بيانات مؤسستك",
  "institution.lead":
    "خطة {plan}، {seats, plural, zero {لا مقاعد} one {مقعد واحد} two {مقعدان} few {# مقاعد} many {# مقعدًا} other {# مقعد}}، مدفوعة حتى {date}.",
  "institution.leadUndated":
    "خطة {plan}، {seats, plural, zero {لا مقاعد} one {مقعد واحد} two {مقعدان} few {# مقاعد} many {# مقعدًا} other {# مقعد}}.",
  "institution.lapsed":
    "خطة مؤسستك متوقفة إلى حين تجديدها. لن تعمل المفاتيح غير المستخدمة حتى ذلك الحين. يحتفظ الطلاب الذين انضموا بخطة {plan} حتى {date}.",
  "institution.lapsedUndated":
    "خطة مؤسستك متوقفة إلى حين تجديدها. لن تعمل المفاتيح غير المستخدمة حتى ذلك الحين.",
  "institution.ended": "انتهت خطة مؤسستك في {date}، وانتهت معها مقاعد الطلاب.",
  "institution.renew": "للتجديد، راسل {email}.",
  "institution.privacy":
    "يمكنك رؤية البريد الإلكتروني لكل طالب ومقدار استخدامه لـEulen على مقعده. لا يمكنك رؤية ما يسأل عنه أو يكتبه أو يرفعه.",
  "institution.admin": "لتعيين شخص آخر مسؤولًا عن هذه الصفحة، راسل {email}.",
  "institution.seats": "المقاعد",
  "institution.seats.summary": "المقاعد المفعّلة: {activated} من {seats}",
  "institution.seats.activated": "مُفعَّلة",
  "institution.seats.unused": "لم تُفعَّل بعد",
  "institution.seats.count":
    "{count, plural, zero {لا مقاعد} one {مقعد واحد} two {مقعدان} few {# مقاعد} many {# مقعدًا} other {# مقعد}}",
  "institution.seats.total": "المقاعد المشتراة",
  "institution.seats.none": "لا تتضمن هذه الخطة مقاعد.",
  "institution.keys": "توزيع المفاتيح",
  "institution.keys.how":
    "يحتاج كل طالب إلى مفتاح واحد من القائمة التي وصلتك مع الاتفاق. يُدخله عند إنشاء حسابه في Eulen، أو يمكنك إرسال كل مفتاح رابطًا بهذا الشكل:",
  "institution.keys.example": "الرابط، مع المفتاح مكان KEY",
  "institution.keys.once":
    "يعمل كل مفتاح مرة واحدة. لا يستطيع Eulen عرض المفاتيح مرة أخرى، فاحفظ القائمة في مكان آمن. لمقاعد إضافية، أو إن فُقدت القائمة، راسل {email}.",
  "institution.students": "الطلاب",
  "institution.actions": "الإجراءات",
  "institution.credits": "الأرصدة المستخدمة",
  "institution.actions.hint":
    "الإجراء هو عمل واحد يؤديه Eulen للطالب، مثل إجابة أو قراءة ملف أو بحث في الويب، لذا قد تُحتسب الرسالة الواحدة أكثر من إجراء.",
  "institution.table": "الطلاب على المقاعد",
  "institution.column.email": "البريد الإلكتروني",
  "institution.column.activated": "تاريخ التفعيل",
  "institution.export": "تصدير قائمة الطلاب",
  "institution.export.busy": "جارٍ التصدير",
  "institution.export.done": "تم تصدير قائمة الطلاب",
  "institution.export.failed": "تعذّر تصدير قائمة الطلاب",
  "institution.export.offline": "يمكنك التصدير عند عودة الاتصال.",
  "institution.empty.title": "لم يُفعَّل أي مقعد بعد",
  "institution.empty.description": "عندما يستخدم طالب مفتاحًا، يظهر بريده الإلكتروني هنا.",
  "institution.usageFailed": "تعذّر تحميل مقدار استخدام الطلاب، لذا لا يظهر.",
  "institution.failed": "تعذّر تحميل صفحة مؤسستك.",
  "institution.offline": "أنت غير متصل بالإنترنت. قد لا يكون المعروض هو الأحدث.",
  "institution.offlineEmpty": "أنت غير متصل بالإنترنت. ستظهر صفحة مؤسستك عند عودة الاتصال.",
  "institution.notAdmin.title": "هذه الصفحة لمسؤول المؤسسة",
  "institution.notAdmin.description": "هل لديك مفتاح تفعيل من مؤسستك؟ يمكنك استخدامه هنا.",
  "institution.notAdmin.useKey": "استخدم مفتاحًا",
  "institution.notAdmin.toChat": "انتقل إلى المحادثة",
};

/** Any message the institution page can show: the app's and its own. */
export type MessageId = AppMessageId | InstitutionMessageId;

/** The institution page's own words, merged over the app's by `InstitutionI18n`. */
export const INSTITUTION_MESSAGES: Record<Locale, Record<InstitutionMessageId, string>> = {
  en,
  ar,
};
