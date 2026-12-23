import type { Locale } from "../../lib/i18n/locales";

/**
 * The words for what a document holds besides text (32-writer.md §5.7, §5.8): tables, code, formulas,
 * citations and the bibliography. Part of the Writer's catalog (`messages.ts`).
 */
const en = {
  "writer.insert": "Insert",
  "writer.insert.table": "Table",
  "writer.insert.formula": "Formula…",
  "writer.insert.code": "Code",
  "writer.insert.cite": "Citation…",
  "writer.insert.bibliography": "Bibliography",
  "writer.insert.style": "Citation style",

  "writer.table": "Table",
  "writer.table.rowAbove": "Add row above",
  "writer.table.rowBelow": "Add row below",
  "writer.table.columnBefore": "Add column before",
  "writer.table.columnAfter": "Add column after",
  "writer.table.header": "First row is a heading",
  "writer.table.removeRow": "Delete row",
  "writer.table.removeColumn": "Delete column",
  "writer.table.remove": "Delete table",
  "writer.refused.tableTooLarge":
    "A table has more than {rows, number} rows or {columns, number} columns. Delete some, or split it in two.",
  "writer.refused.codeTooLong":
    "A block of code is longer than {max, number} characters. Split it in two.",

  "writer.formula.title": "Formula",
  "writer.formula.edit": "Edit formula: {tex}",
  "writer.formula.tex": "Formula in LaTeX",
  "writer.formula.help": "For example, {example}",
  "writer.formula.preview": "Preview",
  "writer.formula.display": "On its own line",
  "writer.formula.missing": "Enter a formula.",
  "writer.formula.insert": "Insert",
  "writer.formula.save": "Save",
  "writer.formula.remove": "Delete formula",
  "writer.cancel": "Cancel",

  "writer.cite.title": "Cite a reference",
  "writer.cite.search": "Search your references",
  "writer.cite.list": "References",
  "writer.cite.style": "Citation style",
  "writer.cite.listOnly": "Only list it in the bibliography",
  "writer.cite.listOnlyHelp": "For something you read and don’t cite in the text.",
  "writer.cite.missing": "Choose a reference.",
  "writer.cite.insert": "Cite",
  "writer.cite.insertListed": "Add to bibliography",
  "writer.cite.failed": "We couldn’t write this citation. Try again.",
  "writer.cite.gone": "This reference isn’t in your Library anymore.",
  "writer.cite.tooMany": "A document can hold up to {max, number} references.",
  "writer.cite.styleFailed": "We couldn’t change the citation style.",
  "writer.cite.kept":
    "{count, plural, one {# reference isn’t in your Library anymore, so it keeps the wording it had.} other {# references aren’t in your Library anymore, so they keep the wording they had.}}",
  "writer.bibliography.heading": "References",
  "writer.bibliography.empty": "References you cite are listed here.",
  "writer.bibliography.place": "Bibliography",

  "writer.pick.search": "Search your Library",
  "writer.pick.list": "Library",
  "writer.pick.empty.references":
    "You have no references yet. Add one in your Library, then cite it here.",
  "writer.pick.empty.readable": "There’s nothing in your Library that Eulen can read yet.",
  "writer.pick.none": "Nothing in your Library matches that.",
  "writer.pick.failed": "We couldn’t load your Library.",
  "writer.pick.library": "Open Library",
} as const;

export type ObjectsMessageId = keyof typeof en;

const ar: Record<ObjectsMessageId, string> = {
  "writer.insert": "إدراج",
  "writer.insert.table": "جدول",
  "writer.insert.formula": "معادلة…",
  "writer.insert.code": "شيفرة برمجية",
  "writer.insert.cite": "استشهاد…",
  "writer.insert.bibliography": "قائمة المراجع",
  "writer.insert.style": "أسلوب التوثيق",

  "writer.table": "الجدول",
  "writer.table.rowAbove": "أضف صفًا فوقه",
  "writer.table.rowBelow": "أضف صفًا تحته",
  "writer.table.columnBefore": "أضف عمودًا قبله",
  "writer.table.columnAfter": "أضف عمودًا بعده",
  "writer.table.header": "الصف الأول عناوين",
  "writer.table.removeRow": "احذف الصف",
  "writer.table.removeColumn": "احذف العمود",
  "writer.table.remove": "احذف الجدول",
  "writer.refused.tableTooLarge":
    "في أحد الجداول أكثر من {rows, plural, one {صف واحد} two {صفّين} few {# صفوف} many {# صفًا} other {# صف}} أو {columns, plural, one {عمود واحد} two {عمودين} few {# أعمدة} many {# عمودًا} other {# عمود}}. احذف بعضها، أو قسّمه إلى جدولين.",
  "writer.refused.codeTooLong":
    "أحد مقاطع الشيفرة أطول من {max, plural, one {حرف واحد} two {حرفين} few {# أحرف} many {# حرفًا} other {# حرف}}. قسّمه إلى مقطعين.",

  "writer.formula.title": "معادلة",
  "writer.formula.edit": "حرّر المعادلة: {tex}",
  "writer.formula.tex": "المعادلة بصيغة LaTeX",
  "writer.formula.help": "مثلًا: {example}",
  "writer.formula.preview": "معاينة",
  "writer.formula.display": "في سطر مستقل",
  "writer.formula.missing": "أدخل معادلة.",
  "writer.formula.insert": "أدرج",
  "writer.formula.save": "احفظ",
  "writer.formula.remove": "احذف المعادلة",
  "writer.cancel": "إلغاء",

  "writer.cite.title": "استشهد بمرجع",
  "writer.cite.search": "ابحث في مراجعك",
  "writer.cite.list": "المراجع",
  "writer.cite.style": "أسلوب التوثيق",
  "writer.cite.listOnly": "أدرجه في قائمة المراجع فقط",
  "writer.cite.listOnlyHelp": "لما قرأته ولم تستشهد به في النص.",
  "writer.cite.missing": "اختر مرجعًا.",
  "writer.cite.insert": "استشهد",
  "writer.cite.insertListed": "أضف إلى قائمة المراجع",
  "writer.cite.failed": "تعذّرت كتابة هذا الاستشهاد. حاول مرة أخرى.",
  "writer.cite.gone": "لم يعد هذا المرجع في مكتبتك.",
  "writer.cite.tooMany":
    "يمكن أن يضم المستند {max, plural, one {مرجعًا واحدًا} two {مرجعين} few {# مراجع} many {# مرجعًا} other {# مرجع}} على الأكثر.",
  "writer.cite.styleFailed": "تعذّر تغيير أسلوب التوثيق.",
  "writer.cite.kept":
    "{count, plural, zero {كل المراجع في مكتبتك.} one {مرجع واحد لم يعد في مكتبتك، لذا يبقى بصياغته السابقة.} two {مرجعان لم يعودا في مكتبتك، لذا يبقيان بصياغتهما السابقة.} few {# مراجع لم تعد في مكتبتك، لذا تبقى بصياغتها السابقة.} many {# مرجعًا لم تعد في مكتبتك، لذا تبقى بصياغتها السابقة.} other {# مرجع لم تعد في مكتبتك، لذا تبقى بصياغتها السابقة.}}",
  "writer.bibliography.heading": "المراجع",
  "writer.bibliography.empty": "تظهر هنا المراجع التي تستشهد بها.",
  "writer.bibliography.place": "قائمة المراجع",

  "writer.pick.search": "ابحث في مكتبتك",
  "writer.pick.list": "المكتبة",
  "writer.pick.empty.references": "لا مراجع لديك بعد. أضف مرجعًا في مكتبتك، ثم استشهد به هنا.",
  "writer.pick.empty.readable": "لا شيء في مكتبتك يمكن لـ Eulen قراءته بعد.",
  "writer.pick.none": "لا شيء في مكتبتك يطابق ذلك.",
  "writer.pick.failed": "تعذّر تحميل مكتبتك.",
  "writer.pick.library": "افتح المكتبة",
};

export const OBJECTS_MESSAGES: Record<Locale, Record<ObjectsMessageId, string>> = { en, ar };
