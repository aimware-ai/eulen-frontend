import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";
import { ALLOWANCE_MESSAGES, type AllowanceMessageId } from "../billing/allowance-messages";

/**
 * The Dashboard's own words (33-dashboard.md §8), in English and Arabic. Kept apart from the app's
 * catalog so they load with the Dashboard, not with the first page (FRONTEND_TECH_STACK.md §8.1 D);
 * merged with the app's at run time by `DashboardI18n`, with the allowance's words, which Plan and usage
 * shares (D5). Nothing here imports the app's catalog.
 *
 * Eulen speaks in the first person, the student in the second; no exclamation marks, no feeling about a
 * number, no pressure about a day not yet studied (CLAUDE.md §6.3; `EULEN_VOICE.md`).
 */
const en = {
  "dashboard.loading": "Loading your dashboard",
  "dashboard.failed": "Your dashboard couldn’t load.",
  "dashboard.offline": "You’re offline. Your dashboard will load when you’re back online.",
  "dashboard.offline.stale": "You’re offline. This is how things stood at {time}.",
  "dashboard.notInPlan.title": "The Dashboard isn’t in your plan",
  "dashboard.notInPlan.body":
    "It brings together what’s due for review, the conversations to pick up, the days you’ve studied and a recap of each week. See which plans include it.",
  "dashboard.paused.title": "Your Dashboard is paused with your plan",
  "dashboard.paused.body":
    "Nothing in it is lost. Your days and recaps are here again when your plan resumes.",

  "dashboard.empty.title": "Your studying, in one place",
  "dashboard.empty.body":
    "Ask your first question and this fills in: the conversations to pick up, the days you’ve studied and, at the start of each week, a recap of the one before.",
  "dashboard.empty.start": "Start a conversation",

  "dashboard.next": "Up next",
  "dashboard.cards.due":
    "{count, plural, one {# card is due for review} other {# cards are due for review}}",
  "dashboard.cards.body": "From your sets, mixed together so you practice telling them apart.",
  "dashboard.cards.review": "Review",
  "dashboard.cards.reviewLabel": "Review due cards",
  "dashboard.cards.session": "Start a study session",
  "dashboard.cards.session.title": "Have a few minutes?",
  "dashboard.cards.session.body": "Study what matters most now, in one session.",
  "dashboard.deadlines": "Coming up",
  "dashboard.deadline.due": "Due {when}",
  "dashboard.exam.of": "{course}: {exam}",
  "dashboard.exam.when": "{day} · {away}",
  "dashboard.deadline.course": "{course}, due {when}",
  "dashboard.cards.courses": "Due in each course",
  "dashboard.cards.courseDue": "{count, plural, one {# card due} other {# cards due}}",
  "dashboard.findings": "Found by your tasks",
  "dashboard.finding.found": "Found {when}",
  "dashboard.tasks.title": "Hand off work that keeps going",
  "dashboard.tasks.body":
    "A task watches a page, prepares you for a deadline or researches a question, and puts what it finds in a conversation. What’s coming up and what it finds show here.",
  "dashboard.tasks.setUp": "Set up a task",

  "dashboard.continue": "Pick up where you left off",
  "dashboard.continue.label": "Your recent conversations",
  "dashboard.continue.when": "Last active {when}",

  "dashboard.courses": "Courses you’re working in",
  "dashboard.courses.when": "Last worked on {when}",

  "dashboard.study": "Your study days",
  "dashboard.streak.days": "{days, plural, one {# day in a row} other {# days in a row}}",
  "dashboard.streak.today": "Including today.",
  "dashboard.streak.yesterday": "Through yesterday.",
  "dashboard.streak.last": "You last studied on {date}.",
  "dashboard.streak.rule":
    "A day counts when you get an answer to a message, review flashcards or read three pages of your files.",
  "dashboard.record.longest": "Longest run",
  "dashboard.record.total": "Days studied in all",
  "dashboard.record.milestones": "Milestones you’ve reached",
  "dashboard.weeks.title": "Days you studied, by week",
  "dashboard.weeks.total": "Days in these 8 weeks",
  "dashboard.weeks.week": "Week of {date}",
  "dashboard.weeks.current": "This week, so far",
  "dashboard.weeks.empty": "No study days in these 8 weeks.",

  "dashboard.recap": "Your week",
  "dashboard.recap.facts": "What this recap is drawn from",
  "dashboard.recap.daysStudied": "Days studied",
  "dashboard.recap.daysStudied.value": "{days, number} of {total, number}",
  "dashboard.recap.turns": "Messages answered",
  "dashboard.recap.cards": "Flashcards reviewed",
  "dashboard.recap.pages": "Pages read",
  "dashboard.recap.streak": "In a row at the week’s end",
  "dashboard.recap.courses": "Courses",
  "dashboard.recap.topics": "Topics",
  "dashboard.recap.findings": "Found by your tasks",
  "dashboard.recap.milestones": "Milestones",
  "dashboard.recap.none":
    "At the start of each week, a recap of the week before appears here, for any week you studied in.",
  "dashboard.recap.earlier": "Earlier weeks",
  "dashboard.recap.earlier.loading": "Loading earlier weeks",
  "dashboard.recap.earlier.none": "No earlier recaps yet.",
  "dashboard.recap.earlier.failed": "Earlier weeks couldn’t load.",
  "dashboard.recap.earlier.more": "Show more",

  "dashboard.share.open": "Share this week",
  "dashboard.share.title": "Share your week",
  "dashboard.share.body":
    "A picture of your week in numbers. Your conversations, your courses and the recap’s words aren’t on it.",
  "dashboard.share.card": "My study week",
  "dashboard.share.save": "Save image",
  "dashboard.share.send": "Share",
  "dashboard.share.failed": "I couldn’t make the picture. Close this and try again.",
  "dashboard.share.sendFailed": "I couldn’t share the picture. You can save it instead.",

  "dashboard.allowance.open": "Plan and usage",
  "dashboard.allowance.failed": "Your allowance couldn’t load.",
};

type DashboardMessageId = keyof typeof en;

const ar: Record<DashboardMessageId, string> = {
  "dashboard.loading": "جارٍ تحميل لوحة المتابعة",
  "dashboard.failed": "تعذّر تحميل لوحة المتابعة.",
  "dashboard.offline": "أنت غير متصل بالإنترنت. ستُحمَّل لوحة المتابعة عند عودة الاتصال.",
  "dashboard.offline.stale": "أنت غير متصل بالإنترنت. هذا ما كانت عليه الأمور في {time}.",
  "dashboard.notInPlan.title": "لوحة المتابعة ليست ضمن خطتك",
  "dashboard.notInPlan.body":
    "تجمع لك ما حان وقت مراجعته، والمحادثات التي تتابعها، والأيام التي درست فيها، وملخّصًا لكل أسبوع. اطّلع على الخطط التي تشملها.",
  "dashboard.paused.title": "لوحة المتابعة متوقفة مؤقتًا مع خطتك",
  "dashboard.paused.body": "لن يضيع منها شيء. تعود أيامك وملخّصاتك عند استئناف خطتك.",

  "dashboard.empty.title": "دراستك في مكان واحد",
  "dashboard.empty.body":
    "اطرح سؤالك الأول وستمتلئ هذه الصفحة: المحادثات التي تتابعها، والأيام التي درست فيها، وفي بداية كل أسبوع ملخّص للأسبوع الذي قبله.",
  "dashboard.empty.start": "ابدأ محادثة",

  "dashboard.next": "التالي",
  "dashboard.cards.due":
    "{count, plural, zero {لا بطاقات مستحقة للمراجعة} one {بطاقة واحدة مستحقة للمراجعة} two {بطاقتان مستحقتان للمراجعة} few {# بطاقات مستحقة للمراجعة} many {# بطاقة مستحقة للمراجعة} other {# بطاقة مستحقة للمراجعة}}",
  "dashboard.cards.body": "من مجموعاتك، ممزوجة معًا لتتدرّب على التمييز بينها.",
  "dashboard.cards.review": "راجِع",
  "dashboard.cards.reviewLabel": "راجِع البطاقات المستحقة",
  "dashboard.cards.session": "ابدأ جلسة دراسة",
  "dashboard.cards.session.title": "لديك بضع دقائق؟",
  "dashboard.cards.session.body": "ادرس الأهم الآن في جلسة واحدة.",
  "dashboard.deadlines": "قريبًا",
  "dashboard.deadline.due": "الموعد {when}",
  "dashboard.exam.of": "{course}: {exam}",
  "dashboard.exam.when": "{day} · {away}",
  "dashboard.deadline.course": "{course}، الموعد {when}",
  "dashboard.cards.courses": "المستحق في كل مقرر",
  "dashboard.cards.courseDue":
    "{count, plural, zero {لا بطاقات مستحقة} one {بطاقة واحدة مستحقة} two {بطاقتان مستحقتان} few {# بطاقات مستحقة} many {# بطاقة مستحقة} other {# بطاقة مستحقة}}",
  "dashboard.findings": "ما وجدته مهامك",
  "dashboard.finding.found": "وُجد {when}",
  "dashboard.tasks.title": "سلّم عملًا يستمر من تلقاء نفسه",
  "dashboard.tasks.body":
    "تراقب المهمة صفحة، أو تجهّزك لموعد نهائي، أو تبحث في سؤال، وتضع ما تجده في محادثة. يظهر هنا ما يقترب موعده وما تجده.",
  "dashboard.tasks.setUp": "أنشئ مهمة",

  "dashboard.continue": "تابِع من حيث توقفت",
  "dashboard.continue.label": "محادثاتك الأخيرة",
  "dashboard.continue.when": "آخر نشاط {when}",

  "dashboard.courses": "مقرراتك الحالية",
  "dashboard.courses.when": "آخر عمل {when}",

  "dashboard.study": "أيام دراستك",
  "dashboard.streak.days":
    "{days, plural, zero {# يوم على التوالي} one {يوم واحد على التوالي} two {يومان على التوالي} few {# أيام على التوالي} many {# يومًا على التوالي} other {# يوم على التوالي}}",
  "dashboard.streak.today": "بما في ذلك اليوم.",
  "dashboard.streak.yesterday": "حتى يوم أمس.",
  "dashboard.streak.last": "آخر يوم درست فيه: {date}.",
  "dashboard.streak.rule":
    "يُحتسب اليوم عندما تحصل على إجابة عن رسالة، أو تراجع بطاقات تعليمية، أو تقرأ ثلاث صفحات من ملفاتك.",
  "dashboard.record.longest": "أطول أيام متتالية",
  "dashboard.record.total": "مجموع أيام الدراسة",
  "dashboard.record.milestones": "الإنجازات التي بلغتها",
  "dashboard.weeks.title": "الأيام التي درست فيها، أسبوعًا بأسبوع",
  "dashboard.weeks.total": "الأيام خلال هذه الأسابيع الثمانية",
  "dashboard.weeks.week": "أسبوع {date}",
  "dashboard.weeks.current": "هذا الأسبوع حتى الآن",
  "dashboard.weeks.empty": "لا أيام دراسة خلال هذه الأسابيع الثمانية.",

  "dashboard.recap": "أسبوعك",
  "dashboard.recap.facts": "ما بُني عليه هذا الملخّص",
  "dashboard.recap.daysStudied": "أيام الدراسة",
  "dashboard.recap.daysStudied.value": "{days, number} من {total, number}",
  "dashboard.recap.turns": "الرسائل التي أُجيب عنها",
  "dashboard.recap.cards": "البطاقات التي راجعتها",
  "dashboard.recap.pages": "الصفحات التي قرأتها",
  "dashboard.recap.streak": "على التوالي في نهاية الأسبوع",
  "dashboard.recap.courses": "المقررات",
  "dashboard.recap.topics": "الموضوعات",
  "dashboard.recap.findings": "ما وجدته مهامك",
  "dashboard.recap.milestones": "الإنجازات",
  "dashboard.recap.none": "في بداية كل أسبوع يظهر هنا ملخّص للأسبوع الذي قبله، لكل أسبوع درست فيه.",
  "dashboard.recap.earlier": "أسابيع سابقة",
  "dashboard.recap.earlier.loading": "جارٍ تحميل الأسابيع السابقة",
  "dashboard.recap.earlier.none": "لا ملخّصات سابقة بعد.",
  "dashboard.recap.earlier.failed": "تعذّر تحميل الأسابيع السابقة.",
  "dashboard.recap.earlier.more": "عرض المزيد",

  "dashboard.share.open": "شارك هذا الأسبوع",
  "dashboard.share.title": "شارك أسبوعك",
  "dashboard.share.body": "صورة لأسبوعك بالأرقام. لا تظهر فيها محادثاتك ولا مقرراتك ولا نص الملخّص.",
  "dashboard.share.card": "أسبوعي الدراسي",
  "dashboard.share.save": "حفظ الصورة",
  "dashboard.share.send": "مشاركة",
  "dashboard.share.failed": "لم أتمكن من إنشاء الصورة. أغلق هذه النافذة وحاول مرة أخرى.",
  "dashboard.share.sendFailed": "لم أتمكن من مشاركة الصورة. يمكنك حفظها بدلًا من ذلك.",

  "dashboard.allowance.open": "الخطة والاستخدام",
  "dashboard.allowance.failed": "تعذّر تحميل رصيدك.",
};

/** Any message the Dashboard can show: the app's, the allowance's and its own. */
export type MessageId = AppMessageId | AllowanceMessageId | DashboardMessageId;

/** The Dashboard's own words with the allowance's, merged over the app's by `DashboardI18n`. */
export const DASHBOARD_MESSAGES: Record<
  Locale,
  Record<DashboardMessageId | AllowanceMessageId, string>
> = {
  en: { ...ALLOWANCE_MESSAGES.en, ...en },
  ar: { ...ALLOWANCE_MESSAGES.ar, ...ar },
};
