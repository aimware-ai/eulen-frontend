import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * The Courses section's own words (46-courses.md §8), in English and Arabic. Kept apart from the app's
 * catalog, as the Library's are, so they load with the section; the rail's "Courses" and the composer's
 * course words stay in the app's catalog. Merged at run time by `CoursesI18n`.
 */
const en = {
  "courses.mine.title": "Your courses",
  "courses.mine.from": "From the study plan of {major} at {university}.",
  "courses.mine.unpicked.title": "Choose your university and major",
  "courses.mine.unpicked.body": "Your study plan’s courses show here once your profile names both.",
  "courses.mine.unpicked.action": "Open your profile",
  "courses.mine.empty.title": "No courses are listed for your major yet",
  "courses.mine.empty.body": "You can still find any course below.",
  "courses.mine.failed": "Couldn’t load your courses",
  "courses.term": "Year {year, number}, semester {semester, number}",
  "courses.year": "Year {year, number}",
  "courses.term.other": "Other courses",
  "courses.search.title": "Find any course",
  "courses.search.label": "Search courses",
  "courses.search.hint": "By name or code, in English or Arabic, from any university.",
  "courses.search.none": "No course matches “{query}”.",
  "courses.search.failed": "Couldn’t search the courses",
  "courses.search.count":
    "{count, plural, =0 {No courses match} one {# course matches} other {# courses match}}",
  "courses.withdrawn": "No longer offered",
  "courses.tryAgain": "Try again",
  "courses.more": "Show more",
  "courses.moreFailed": "Couldn’t load more.",
  "courses.course.back": "All courses",
  "courses.course.missing.title": "This course isn’t in the catalogue",
  "courses.course.missing.body":
    "It may have been taken out. Your own work is still in your Library.",
  "courses.course.failed": "Couldn’t open this course",
  "courses.course.withdrawn": "This course is no longer offered. What you filed here stays.",
  "courses.course.ask": "Ask about this course",
  "courses.materials.title": "Your materials",
  "courses.materials.hint": "Lecture notes, slides or readings: the files your Library takes.",
  "courses.materials.empty":
    "Add your lecture notes, slides or readings. When you ask about this course, I read them.",
  "courses.materials.unavailable": "Adding files isn’t available right now.",
  "courses.materials.failed": "Couldn’t load your materials",
  "courses.uploads.title": "On their way",
  "courses.uploads.existing": "{name} was already in your Library, and is filed here now.",
  "courses.uploads.open": "Open",
  "courses.cards.title": "Flashcards",
  "courses.cards.due": "{count, plural, one {# card is due} other {# cards are due}}",
  "courses.cards.review": "Review due cards",
  "courses.cards.new": "New set",
  "courses.cards.empty": "Sets you make for this course show here.",
  "courses.cards.count": "{count, plural, one {# card} other {# cards}}",
  "courses.cards.failed": "Couldn’t load the sets",
  "courses.chats.title": "Conversations",
  "courses.chats.empty": "Conversations about this course show here.",
  "courses.chats.untitled": "Untitled conversation",
  "courses.chats.failed": "Couldn’t load the conversations",
  "courses.prep.title": "Exam preparation",
  "courses.prep.body":
    "Set your exam date, and I prepare you for it ahead of time from this course.",
  "courses.prep.new": "Prepare for an exam",
  "courses.prep.notInPlan": "Exam preparation is part of Max.",
  "courses.prep.dormant": "Your plan is paused, so exam preparation is paused too.",
  "courses.prep.seePlans": "See plans",
  "courses.prep.exam": "Exam on {date}",
  "courses.prep.failed": "Couldn’t load your exam preparation",
} as const;

export type CoursesMessageId = keyof typeof en;

const ar: Record<CoursesMessageId, string> = {
  "courses.mine.title": "مقرراتك",
  "courses.mine.from": "من الخطة الدراسية لتخصص {major} في {university}.",
  "courses.mine.unpicked.title": "اختر جامعتك وتخصصك",
  "courses.mine.unpicked.body": "تظهر مقررات خطتك الدراسية هنا حين يذكر ملفك الشخصي كليهما.",
  "courses.mine.unpicked.action": "افتح ملفك الشخصي",
  "courses.mine.empty.title": "لا توجد مقررات لتخصصك في القائمة بعد",
  "courses.mine.empty.body": "ما زال بإمكانك البحث عن أي مقرر في الأسفل.",
  "courses.mine.failed": "تعذّر تحميل مقرراتك",
  "courses.term": "السنة {year, number}، الفصل {semester, number}",
  "courses.year": "السنة {year, number}",
  "courses.term.other": "مقررات أخرى",
  "courses.search.title": "ابحث عن أي مقرر",
  "courses.search.label": "ابحث في المقررات",
  "courses.search.hint": "بالاسم أو الرمز، بالعربية أو الإنجليزية، من أي جامعة.",
  "courses.search.none": "لا يوجد مقرر يطابق «{query}».",
  "courses.search.failed": "تعذّر البحث في المقررات",
  "courses.search.count":
    "{count, plural, =0 {لا توجد مقررات مطابقة} one {مقرر واحد مطابق} two {مقرران مطابقان} few {# مقررات مطابقة} many {# مقررًا مطابقًا} other {# مقرر مطابق}}",
  "courses.withdrawn": "لم يعد يُدرَّس",
  "courses.tryAgain": "أعد المحاولة",
  "courses.more": "عرض المزيد",
  "courses.moreFailed": "تعذّر تحميل المزيد.",
  "courses.course.back": "كل المقررات",
  "courses.course.missing.title": "هذا المقرر غير موجود في القائمة",
  "courses.course.missing.body": "ربما أُزيل منها. ما زال عملك محفوظًا في مكتبتك.",
  "courses.course.failed": "تعذّر فتح هذا المقرر",
  "courses.course.withdrawn": "لم يعد هذا المقرر يُدرَّس. يبقى ما حفظته هنا.",
  "courses.course.ask": "اسأل عن هذا المقرر",
  "courses.materials.title": "موادك",
  "courses.materials.hint": "ملاحظات المحاضرات أو الشرائح أو القراءات: الملفات التي تقبلها مكتبتك.",
  "courses.materials.empty":
    "أضِف ملاحظات محاضراتك أو شرائحها أو قراءاتها. حين تسأل عن هذا المقرر أقرؤها.",
  "courses.materials.unavailable": "إضافة الملفات غير متاحة الآن.",
  "courses.materials.failed": "تعذّر تحميل موادك",
  "courses.uploads.title": "قيد الإضافة",
  "courses.uploads.existing": "كان {name} في مكتبتك من قبل، وصار محفوظًا هنا الآن.",
  "courses.uploads.open": "افتح",
  "courses.cards.title": "البطاقات التعليمية",
  "courses.cards.due":
    "{count, plural, one {بطاقة واحدة حان موعدها} two {بطاقتان حان موعدهما} few {# بطاقات حان موعدها} many {# بطاقة حان موعدها} other {# بطاقة حان موعدها}}",
  "courses.cards.review": "راجع البطاقات المستحقة",
  "courses.cards.new": "مجموعة جديدة",
  "courses.cards.empty": "تظهر هنا المجموعات التي تصنعها لهذا المقرر.",
  "courses.cards.count":
    "{count, plural, one {بطاقة واحدة} two {بطاقتان} few {# بطاقات} many {# بطاقة} other {# بطاقة}}",
  "courses.cards.failed": "تعذّر تحميل المجموعات",
  "courses.chats.title": "المحادثات",
  "courses.chats.empty": "تظهر هنا المحادثات حول هذا المقرر.",
  "courses.chats.untitled": "محادثة بلا عنوان",
  "courses.chats.failed": "تعذّر تحميل المحادثات",
  "courses.prep.title": "الاستعداد للامتحان",
  "courses.prep.body": "حدّد موعد امتحانك، وأجهّزك له قبله بوقت كافٍ من هذا المقرر.",
  "courses.prep.new": "استعد لامتحان",
  "courses.prep.notInPlan": "الاستعداد للامتحان جزء من خطة Max.",
  "courses.prep.dormant": "خطتك متوقفة مؤقتًا، لذا توقف الاستعداد للامتحان أيضًا.",
  "courses.prep.seePlans": "اطّلع على الخطط",
  "courses.prep.exam": "الامتحان في {date}",
  "courses.prep.failed": "تعذّر تحميل استعدادك للامتحان",
};

export type MessageId = AppMessageId | CoursesMessageId;

export const COURSES_MESSAGES: Record<Locale, Record<CoursesMessageId, string>> = { en, ar };
