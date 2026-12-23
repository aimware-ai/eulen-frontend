import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * The notifications' own words (27-notifications.md §5, §9), in English and Arabic. Each notification's
 * title and line mirror the email `eulen-backend` sends for it (`eulen/services/copy.py`), so a student
 * reads the same thing in both places. Kept apart from the app's catalog, as the Library's are, so they
 * load with the page and the live stream rather than with the first page (FRONTEND_TECH_STACK.md §8.1
 * D); the rail's "Notifications" and its count stay in the app's catalog. Nothing here imports that
 * catalog: a static import would draw it into this chunk.
 */
const en = {
  "notifications.settings": "Choose what you’re notified about",
  "notifications.list.label": "Your notifications",
  "notifications.new": "New",
  "notifications.empty.title": "Nothing yet",
  "notifications.empty.body":
    "When a task finishes, your week is summed up, or your plan needs your attention, you’ll see it here.",
  "notifications.failed.title": "We couldn’t load your notifications",
  "notifications.tryAgain": "Try again",
  "notifications.offline": "You’re offline. This list may not be up to date.",
  "notifications.loadingMore": "Loading more",
  "notifications.moreFailed": "We couldn’t load more.",
  "notifications.arrived": "New notification: {title}",
  "notifications.toast.open": "Open",
  "notifications.toast.see": "See notifications",

  "notifications.task.result.title": "Your task has a new result",
  "notifications.task.result.body": "Your task “{task}” has finished and has something for you.",
  "notifications.task.incomplete.title": "Your task couldn’t finish its latest run",
  "notifications.task.incomplete.body":
    "Your task “{task}” couldn’t finish its latest run, so I can’t tell you whether anything has changed.",
  "notifications.task.paused.title": "Your task is paused",
  "notifications.task.paused.body":
    "Your task “{task}” is paused, so it won’t run again until you resume it.",
  "notifications.task.nowPaused": "I’ve paused it, so it won’t run again until you resume it.",
  "notifications.council.title": "Your Council session is ready",
  "notifications.council.body":
    "Your Council session has finished, and its answer is ready for you to read.",
  "notifications.recap.title": "Your week, summed up",
  "notifications.recap.body": "Your recap for the week of {date} is ready.",
  "notifications.streak.title": "{days, plural, one {# day in a row} other {# days in a row}}",
  "notifications.streak.body":
    "{days, plural, one {You’ve studied with me today.} other {You’ve studied with me every day for the last # days.}}",
  "notifications.reminder.title": "Time to study",
  "notifications.reminder.body": "This is the study time you asked me to remind you of.",
  "notifications.reminder.cards":
    "{cards, plural, one {You have # card due for review.} other {You have # cards due for review.}}",
  "notifications.usage.general.approaching.title": "You’re close to the end of your messages",
  "notifications.usage.general.approaching.body":
    "You’ve used most of the messages in your current window. I’ll let you know when it’s full again.",
  "notifications.usage.general.refilled.title": "Your messages have refilled",
  "notifications.usage.general.refilled.body":
    "Your window for messages is full again, so you can pick up where you left off.",
  "notifications.usage.web_search.approaching.title":
    "You’re close to the end of your web searches",
  "notifications.usage.web_search.approaching.body":
    "You’ve used most of the web searches in your current window. Everything else still works, and I’ll let you know when they’re back.",
  "notifications.usage.web_search.refilled.title": "Your web searches have refilled",
  "notifications.usage.web_search.refilled.body":
    "Your window for web searches is full again, so I can search the web for you.",
  "notifications.billing.title": "Your seat ends on {date}",
  "notifications.billing.charge":
    "Your seat through {institution} ends on {date}. If it isn’t renewed, I’ll charge your saved card {price} a month from then, so you keep your plan.",
  "notifications.billing.pause":
    "Your seat through {institution} ends on {date}. If it isn’t renewed, your plan pauses then. Nothing is lost, and you can keep it going from billing settings.",
};

type NotificationMessageId = keyof typeof en;

const ar: Record<NotificationMessageId, string> = {
  "notifications.settings": "اختر ما تريد أن تُشعَر به",
  "notifications.list.label": "إشعاراتك",
  "notifications.new": "جديد",
  "notifications.empty.title": "لا شيء بعد",
  "notifications.empty.body":
    "عندما تنتهي مهمة، أو يُلخَّص أسبوعك، أو تحتاج خطتك إلى انتباهك، ستجد ذلك هنا.",
  "notifications.failed.title": "تعذّر تحميل إشعاراتك",
  "notifications.tryAgain": "حاول مرة أخرى",
  "notifications.offline": "أنت غير متصل. قد لا تكون هذه القائمة محدَّثة.",
  "notifications.loadingMore": "جارٍ تحميل المزيد",
  "notifications.moreFailed": "تعذّر تحميل المزيد.",
  "notifications.arrived": "إشعار جديد: {title}",
  "notifications.toast.open": "فتح",
  "notifications.toast.see": "عرض الإشعارات",

  "notifications.task.result.title": "لمهمتك نتيجة جديدة",
  "notifications.task.result.body": "انتهت مهمتك “{task}” ولديها ما تعرضه عليك.",
  "notifications.task.incomplete.title": "لم تتمكن مهمتك من إكمال آخر تشغيل لها",
  "notifications.task.incomplete.body":
    "لم تتمكن مهمتك “{task}” من إكمال آخر تشغيل لها، لذلك لا أستطيع أن أخبرك إن كان قد تغيّر شيء.",
  "notifications.task.paused.title": "مهمتك متوقفة مؤقتًا",
  "notifications.task.paused.body": "مهمتك “{task}” متوقفة مؤقتًا، ولن تعمل مجددًا حتى تستأنفها.",
  "notifications.task.nowPaused": "أوقفتُها مؤقتًا، فلن تعمل مجددًا حتى تستأنفها.",
  "notifications.council.title": "جلسة المجلس الخاصة بك جاهزة",
  "notifications.council.body": "انتهت جلسة المجلس الخاصة بك، وإجابتها جاهزة لتقرأها.",
  "notifications.recap.title": "ملخّص أسبوعك",
  "notifications.recap.body": "ملخّص أسبوعك الذي بدأ في {date} جاهز.",
  "notifications.streak.title":
    "{days, plural, zero {# يوم على التوالي} one {يوم واحد على التوالي} two {يومان على التوالي} few {# أيام على التوالي} many {# يومًا على التوالي} other {# يوم على التوالي}}",
  "notifications.streak.body":
    "{days, plural, zero {درست معي كل يوم طوال آخر # يوم.} one {درست معي اليوم.} two {درست معي كل يوم طوال آخر يومين.} few {درست معي كل يوم طوال آخر # أيام.} many {درست معي كل يوم طوال آخر # يومًا.} other {درست معي كل يوم طوال آخر # يوم.}}",
  "notifications.reminder.title": "حان وقت الدراسة",
  "notifications.reminder.body": "هذا وقت الدراسة الذي طلبت مني تذكيرك به.",
  "notifications.reminder.cards":
    "{cards, plural, zero {لديك # بطاقة حان وقت مراجعتها.} one {لديك بطاقة واحدة حان وقت مراجعتها.} two {لديك بطاقتان حان وقت مراجعتهما.} few {لديك # بطاقات حان وقت مراجعتها.} many {لديك # بطاقة حان وقت مراجعتها.} other {لديك # بطاقة حان وقت مراجعتها.}}",
  "notifications.usage.general.approaching.title": "أوشكت رسائلك على النفاد",
  "notifications.usage.general.approaching.body":
    "استخدمت معظم الرسائل المتاحة في رصيدك الحالي. سأخبرك حين يمتلئ من جديد.",
  "notifications.usage.general.refilled.title": "تجددت رسائلك",
  "notifications.usage.general.refilled.body":
    "امتلأ رصيد رسائلك من جديد، ويمكنك المتابعة من حيث توقفت.",
  "notifications.usage.web_search.approaching.title": "أوشكت عمليات البحث في الويب على النفاد",
  "notifications.usage.web_search.approaching.body":
    "استخدمت معظم عمليات البحث في الويب المتاحة في رصيدك الحالي. كل شيء آخر ما زال يعمل، وسأخبرك حين تتجدد.",
  "notifications.usage.web_search.refilled.title": "تجددت عمليات البحث في الويب",
  "notifications.usage.web_search.refilled.body":
    "امتلأ رصيد البحث في الويب من جديد، ويمكنني البحث في الويب من أجلك.",
  "notifications.billing.title": "ينتهي اشتراكك في {date}",
  "notifications.billing.charge":
    "ينتهي اشتراكك عبر {institution} في {date}. إن لم يُجدَّد، سأخصم {price} شهريًا من بطاقتك المحفوظة ابتداءً من ذلك اليوم، لتبقى خطتك كما هي.",
  "notifications.billing.pause":
    "ينتهي اشتراكك عبر {institution} في {date}. إن لم يُجدَّد، تتوقف خطتك مؤقتًا في ذلك اليوم ويبقى كل ما لديك محفوظًا، ويمكنك مواصلتها من إعدادات الفوترة.",
};

/** Every message id the notifications' code can show: the app's and their own. */
export type MessageId = AppMessageId | NotificationMessageId;

export const NOTIFICATION_MESSAGES: Record<Locale, Record<NotificationMessageId, string>> = {
  en,
  ar,
};
