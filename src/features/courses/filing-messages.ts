import type { Locale } from "../../lib/i18n/locales";

/**
 * The words of filing something under a course (46-courses.md §4.3.1), shared by the Library, Flashcards
 * and a course's page so a move is said the same way wherever it is made. Data only, so each section's
 * catalog can take them without drawing another section's code.
 */
const en = {
  "filing.add": "Add to a course",
  "filing.move": "Move to another course",
  "filing.takeOut": "Take out of the course",
  "filing.takeOut.several": "Take out of a course",
  "filing.filter.label": "Course",
  "filing.filter.all": "All courses",
  "filing.filter.unnamed": "Another course",
  "filing.dialog.title": "Choose a course for {title}",
  "filing.dialog.now": "It’s in {course} now. Moving it takes it out of there.",
  "filing.dialog.here": "Already in this course",
  "filing.dialog.search": "Search courses",
  "filing.dialog.hint": "By name or code, from any university.",
  "filing.dialog.list": "Courses",
  "filing.dialog.active": "Courses you’re working in",
  "filing.dialog.plan": "Your study plan",
  "filing.dialog.found": "Found",
  "filing.dialog.none": "No course matches that.",
  "filing.dialog.empty": "Search for the course by its name or code.",
  "filing.dialog.loading": "Loading courses",
  "filing.dialog.failed": "Couldn’t load the courses",
  "filing.dialog.confirm.move": "Move",
  "filing.dialog.confirm.add": "Add",
  "filing.moved": "Moved {title} from {from} to {to}",
  "filing.added": "Added {title} to {to}",
  "filing.takenOut": "Took {title} out of {from}",
  "filing.kept.library": "It’s still in your Library.",
  "filing.kept.cards": "It’s still in Flashcards.",
  "filing.kept.writer": "It’s still in the Writer.",
  "filing.unnamed": "another course",
  "filing.failed": "Couldn’t change the course of {title}",
  "filing.undo": "Undo",
  "filing.undoing": "Undoing…",
  "filing.undone": "{title} is back where it was",
  "filing.undo.failed": "Couldn’t undo that",
};

export type FilingMessageId = keyof typeof en;

const ar: Record<FilingMessageId, string> = {
  "filing.add": "أضِف إلى مقرر",
  "filing.move": "انقل إلى مقرر آخر",
  "filing.takeOut": "أخرِج من المقرر",
  "filing.takeOut.several": "أخرِج من مقرر",
  "filing.filter.label": "المقرر",
  "filing.filter.all": "كل المقررات",
  "filing.filter.unnamed": "مقرر آخر",
  "filing.dialog.title": "اختر مقررًا لـ {title}",
  "filing.dialog.now": "هو الآن في {course}، ونقله يُخرجه منه.",
  "filing.dialog.here": "موجود في هذا المقرر",
  "filing.dialog.search": "ابحث في المقررات",
  "filing.dialog.hint": "بالاسم أو الرمز، من أي جامعة.",
  "filing.dialog.list": "المقررات",
  "filing.dialog.active": "مقررات تعمل عليها",
  "filing.dialog.plan": "خطتك الدراسية",
  "filing.dialog.found": "نتائج البحث",
  "filing.dialog.none": "لا يوجد مقرر مطابق.",
  "filing.dialog.empty": "ابحث عن المقرر باسمه أو رمزه.",
  "filing.dialog.loading": "جارٍ تحميل المقررات",
  "filing.dialog.failed": "تعذّر تحميل المقررات",
  "filing.dialog.confirm.move": "انقل",
  "filing.dialog.confirm.add": "أضِف",
  "filing.moved": "نُقل {title} من {from} إلى {to}",
  "filing.added": "أُضيف {title} إلى {to}",
  "filing.takenOut": "أُخرج {title} من {from}",
  "filing.kept.library": "ما زال في مكتبتك.",
  "filing.kept.cards": "ما زالت المجموعة في البطاقات التعليمية.",
  "filing.kept.writer": "ما زال بين مستنداتك.",
  "filing.unnamed": "مقرر آخر",
  "filing.failed": "تعذّر تغيير مقرر {title}",
  "filing.undo": "تراجع",
  "filing.undoing": "جارٍ التراجع…",
  "filing.undone": "عاد {title} إلى مكانه",
  "filing.undo.failed": "تعذّر التراجع",
};

export const FILING_MESSAGES: Record<Locale, Record<FilingMessageId, string>> = { en, ar };
