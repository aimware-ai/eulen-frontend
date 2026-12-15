/**
 * The Council trail's words (components/CouncilTrail.md, PerspectiveRow.md), in English and Arabic.
 * Kept beside the component rather than in the app's catalog, so they load with it, on demand, and never
 * with the first page (FRONTEND_TECH_STACK.md §8.1 D); `CouncilTrailI18n` merges them over the app's.
 *
 * What the trail names is the deliberation in the student's terms: four views of their question, each
 * view's one-sentence conclusion and review as the backend gives them. Never how Eulen does it, never a
 * "model", an "agent" or a "panelist" (CLAUDE.md §6 item 1). A withheld sentence is said neutrally,
 * never filled in (§6 item 3).
 */
const en = {
  "council.trail.starting": "Bringing the views together",
  "council.trail.forming": "Forming independent views",
  "council.trail.reviewing": "Reviewing each other’s views",
  "council.trail.writing": "Writing the answer",
  "council.trail.reconnecting": "Reconnecting. Council goes on meanwhile.",
  "council.trail.watching": "The answer will appear here when it’s ready.",
  "council.trail.steps": "Council’s views",
  "council.trail.show": "Show the views",
  "council.trail.hide": "Hide the views",
  "council.trail.summary":
    "{count, plural, =0 {No view formed.} one {One view formed.} other {{reviewed, select, yes {Weighed {count, number} views and their reviews.} other {Weighed {count, number} views.}}}}",
  "council.trail.unkept": "The steps of this Council weren’t kept.",
  "council.view.precision": "The precise view",
  "council.view.lateral": "The lateral view",
  "council.view.practical": "The practical view",
  "council.view.skeptic": "The skeptical view",
  "council.view.plain": "View {position, number}",
  "council.view.forming": "Taking shape",
  "council.view.formed": "Formed.",
  "council.view.unformed": "Didn’t take shape.",
  "council.view.reviewing": "Reviewing the other views",
  "council.view.reviewed": "Reviewed the other views.",
  "council.view.reviewLabel": "On review",
  "council.view.read": "Read the full view<hidden>: {view}</hidden>",
  "council.view.loading": "Opening the view",
  "council.view.failed": "This view couldn’t be opened.",
  "council.view.retry": "Try again",
  "council.view.missing": "This view wasn’t kept.",
  "council.announce.formed": "{view} is formed.",
  "council.announce.many": "{count, plural, one {# view formed} other {# views formed}}: {views}",
} as const;

export type CouncilTrailMessageId = keyof typeof en;

const ar: Record<CouncilTrailMessageId, string> = {
  "council.trail.starting": "جمع الآراء",
  "council.trail.forming": "تكوين آراء مستقلة",
  "council.trail.reviewing": "مراجعة كل رأي للآراء الأخرى",
  "council.trail.writing": "كتابة الإجابة",
  "council.trail.reconnecting": "جارٍ إعادة الاتصال. يستمر المجلس في هذه الأثناء.",
  "council.trail.watching": "ستظهر الإجابة هنا عندما تجهز.",
  "council.trail.steps": "آراء المجلس",
  "council.trail.show": "إظهار الآراء",
  "council.trail.hide": "إخفاء الآراء",
  "council.trail.summary":
    "{count, plural, =0 {لم يكتمل أي رأي.} one {اكتمل رأي واحد.} two {{reviewed, select, yes {وازن المجلس بين رأيين ومراجعاتهما.} other {وازن المجلس بين رأيين.}}} few {{reviewed, select, yes {وازن المجلس بين {count, number} آراء ومراجعاتها.} other {وازن المجلس بين {count, number} آراء.}}} many {{reviewed, select, yes {وازن المجلس بين {count, number} رأيًا ومراجعاتها.} other {وازن المجلس بين {count, number} رأيًا.}}} other {{reviewed, select, yes {وازن المجلس بين {count, number} رأي ومراجعاتها.} other {وازن المجلس بين {count, number} رأي.}}}}",
  "council.trail.unkept": "لم تُحفظ خطوات هذا المجلس.",
  "council.view.precision": "الرأي الدقيق",
  "council.view.lateral": "الرأي غير المألوف",
  "council.view.practical": "الرأي العملي",
  "council.view.skeptic": "الرأي المتشكك",
  "council.view.plain": "الرأي {position, number}",
  "council.view.forming": "قيد التكوين",
  "council.view.formed": "اكتمل.",
  "council.view.unformed": "لم يكتمل.",
  "council.view.reviewing": "يراجع الآراء الأخرى",
  "council.view.reviewed": "راجع الآراء الأخرى.",
  "council.view.reviewLabel": "بعد المراجعة",
  "council.view.read": "قراءة الرأي كاملًا<hidden>: {view}</hidden>",
  "council.view.loading": "جارٍ فتح الرأي",
  "council.view.failed": "تعذّر فتح هذا الرأي.",
  "council.view.retry": "إعادة المحاولة",
  "council.view.missing": "لم يُحفظ هذا الرأي.",
  "council.announce.formed": "اكتمل {view}.",
  "council.announce.many":
    "{count, plural, zero {لم يكتمل أي رأي} one {اكتمل رأي واحد} two {اكتمل رأيان} few {اكتملت # آراء} many {اكتمل # رأيًا} other {اكتمل # رأي}}: {views}",
};

export const COUNCIL_TRAIL_MESSAGES = { en, ar } as const;
