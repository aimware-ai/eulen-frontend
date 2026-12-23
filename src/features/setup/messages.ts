import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * Setup's own words (47-setup.md §6), in English and Arabic. Kept apart from the app's catalog so they
 * load with setup, which most visits never show. Merged at run time by `SetupScreen`.
 */
const en = {
  "setup.progress": "Step {step, number} of {total, number}",
  "setup.progress.open": "Step {step, number}",
  "setup.back": "Back",
  "setup.continue": "Continue",
  "setup.skip": "Skip",
  "setup.finish": "Finish",
  "setup.skipFinish": "Skip and finish",
  "setup.saving": "Saving",
  "setup.failed": "Couldn’t save your answers. They’re still here: try again.",
  "setup.failed.connection":
    "Couldn’t reach Eulen. Check your connection, then try again. Your answers are still here.",
  "setup.country.title": "Where do you study or work?",
  "setup.country.lead": "It decides which universities I show you.",
  "setup.country.missing": "Choose a country to continue.",
  "setup.language.title": "Which language should I show?",
  "setup.language.lead":
    "Eulen’s screens and emails use it. You can still write to me in either one.",
  "setup.theme.title": "Light or dark?",
  "setup.theme.lead": "It changes as you choose, on this device.",
  "setup.name.title": "What should I call you?",
  "setup.name.lead": "Your name or a nickname. People in your groups see it too.",
  "setup.name.label": "Name or nickname",
  "setup.role.title": "What do you do?",
  "setup.role.lead": "It changes what I help you with.",
  "setup.role.missing": "Choose one to continue.",
  "setup.role.student.description": "I study courses and take exams.",
  "setup.role.lecturer.description": "I teach courses, and I write and mark their exams.",
  "setup.role.researcher.description": "I do research and write it up.",
  "setup.university.student.title": "Where do you study?",
  "setup.university.student.lead": "It decides which majors and courses I show you.",
  "setup.university.lecturer.title": "Where do you teach?",
  "setup.university.lecturer.lead": "It decides which courses I show you.",
  "setup.university.researcher.title": "Are you at a university?",
  "setup.university.researcher.lead": "Add it if it matters to your work, or skip it.",
  "setup.university.missing": "Choose your university to continue.",
  "setup.major.student.title": "What’s your major?",
  "setup.major.student.lead": "Your study plan’s courses come from it.",
  "setup.major.researcher.title": "What’s your field?",
  "setup.major.researcher.lead": "Pick the closest one, or skip it.",
  "setup.major.missing": "Choose your major to continue.",
  "setup.academic_year.title": "Which year are you in?",
  "setup.academic_year.lead": "Your courses open at this year.",
  "setup.academic_year.missing": "Choose your year to continue.",
} as const;

export type SetupMessageId = keyof typeof en;

const ar: Record<SetupMessageId, string> = {
  "setup.progress": "الخطوة {step, number} من {total, number}",
  "setup.progress.open": "الخطوة {step, number}",
  "setup.back": "رجوع",
  "setup.continue": "متابعة",
  "setup.skip": "تخطَّ",
  "setup.finish": "إنهاء",
  "setup.skipFinish": "تخطَّ وأنهِ",
  "setup.saving": "جارٍ الحفظ",
  "setup.failed": "تعذّر حفظ إجاباتك. ما زالت هنا: حاول مرة أخرى.",
  "setup.failed.connection":
    "تعذّر الوصول إلى Eulen. تحقّق من اتصالك، ثم حاول مرة أخرى. ما زالت إجاباتك هنا.",
  "setup.country.title": "أين تدرس أو تعمل؟",
  "setup.country.lead": "يحدّد هذا الجامعات التي أعرضها لك.",
  "setup.country.missing": "اختر دولة للمتابعة.",
  "setup.language.title": "بأي لغة أعرض Eulen؟",
  "setup.language.lead":
    "تظهر بها شاشات Eulen ورسائله البريدية. وما زال بإمكانك الكتابة إليّ بأيٍّ منهما.",
  "setup.theme.title": "فاتح أم داكن؟",
  "setup.theme.lead": "يتغيّر المظهر مع اختيارك، على هذا الجهاز.",
  "setup.name.title": "بماذا أناديك؟",
  "setup.name.lead": "اسمك أو لقب تفضّله. يراه أيضًا من معك في مجموعاتك.",
  "setup.name.label": "الاسم أو اللقب",
  "setup.role.title": "ما صفتك؟",
  "setup.role.lead": "يغيّر هذا ما أساعدك فيه.",
  "setup.role.missing": "اختر واحدة للمتابعة.",
  "setup.role.student.description": "أدرس المقررات وأتقدّم للامتحانات.",
  "setup.role.lecturer.description": "أدرّس المقررات، وأضع امتحاناتها وأصحّحها.",
  "setup.role.researcher.description": "أعمل في البحث وأكتب نتائجه.",
  "setup.university.student.title": "أين تدرس؟",
  "setup.university.student.lead": "يحدّد هذا التخصصات والمقررات التي أعرضها لك.",
  "setup.university.lecturer.title": "أين تدرّس؟",
  "setup.university.lecturer.lead": "يحدّد هذا المقررات التي أعرضها لك.",
  "setup.university.researcher.title": "هل تعمل في جامعة؟",
  "setup.university.researcher.lead": "أضِفها إن كانت تهم عملك، أو تخطَّ هذه الخطوة.",
  "setup.university.missing": "اختر جامعتك للمتابعة.",
  "setup.major.student.title": "ما تخصصك؟",
  "setup.major.student.lead": "منه تأتي مقررات خطتك الدراسية.",
  "setup.major.researcher.title": "ما مجالك؟",
  "setup.major.researcher.lead": "اختر الأقرب إليه، أو تخطَّ هذه الخطوة.",
  "setup.major.missing": "اختر تخصصك للمتابعة.",
  "setup.academic_year.title": "في أي سنة أنت؟",
  "setup.academic_year.lead": "تُفتح مقرراتك على هذه السنة.",
  "setup.academic_year.missing": "اختر سنتك للمتابعة.",
};

export type MessageId = AppMessageId | SetupMessageId;

export const SETUP_MESSAGES: Record<Locale, Record<SetupMessageId, string>> = { en, ar };
