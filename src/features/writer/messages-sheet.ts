/**
 * The sheet editor's own words (31-writer-architecture.md §17.3, §17.5, §17.6), in English and Arabic,
 * merged into the Writer's catalog (`messages.ts`). Kept apart so each editor's words sit beside it.
 * Cell addresses (`{address}`, `{range}`) arrive isolated left to right, in Western digits (W21).
 */
const en = {
  "writer.sheet.name": "Sheet “{name}”",
  "writer.sheet.bar.label": "Content of cell {address}",
  "writer.sheet.cell.label": "Cell {address}",
  "writer.sheet.formula": "Formula",
  "writer.sheet.formula.note": "Calculated when the file is opened in a spreadsheet app.",
  "writer.sheet.paste.tooLarge":
    "What you pasted would go past the sheet’s last row or column. Paste it nearer the first cell.",
  "writer.sheet.tabs.label": "Sheets",
  "writer.sheet.tab.add": "Add sheet",
  "writer.sheet.tab.menu": "More for “{name}”",
  "writer.sheet.tab.rename": "Rename sheet",
  "writer.sheet.tab.renameLabel": "Sheet name",
  "writer.sheet.tab.delete": "Delete sheet",
  "writer.sheet.tab.deleted": "“{name}” deleted",
  "writer.sheet.tab.restored": "“{name}” is back",
  "writer.sheet.tab.invalid":
    "A sheet name can have up to {max, number} characters, none of [ ] : * ? / \\, no apostrophe at the start or end, and can’t be “History”.",
  "writer.sheet.tab.taken": "Another sheet is already called “{name}”. Choose another name.",
  "writer.sheet.ask.part": "The selected cells, {range}, on “{name}”",
  "writer.sheet.ask.partNone": "Only the selected cells",
  "writer.sheet.ask.partHelp":
    "Your selection has more than {max, number} cells. Select fewer to change only them.",
  "writer.sheet.ask.whole": "The whole spreadsheet",
  "writer.sheet.view.cell": "Cell",
  "writer.sheet.view.content": "Content",
  "writer.sheet.view.before": "Before",
  "writer.sheet.view.after": "After",
  "writer.sheet.view.empty": "Empty",
  "writer.sheet.view.noCells": "No filled cells",
  "writer.sheet.view.unchanged":
    "{count, plural, one {# unchanged cell} other {# unchanged cells}}",
  "writer.sheet.view.more": "{count, plural, one {And # more cell} other {And # more cells}}",
  "writer.sheet.view.tabAdded": "New sheet “{name}”",
  "writer.sheet.view.tabRemoved": "Sheet “{name}” removed",
};

export type SheetMessageId = keyof typeof en;

const ar: Record<SheetMessageId, string> = {
  "writer.sheet.name": "الورقة «{name}»",
  "writer.sheet.bar.label": "محتوى الخلية {address}",
  "writer.sheet.cell.label": "الخلية {address}",
  "writer.sheet.formula": "صيغة",
  "writer.sheet.formula.note": "تُحسب عند فتح الملف في تطبيق جداول بيانات.",
  "writer.sheet.paste.tooLarge":
    "ما لصقته سيتجاوز آخر صف أو عمود في الورقة. الصقه أقرب إلى الخلية الأولى.",
  "writer.sheet.tabs.label": "الأوراق",
  "writer.sheet.tab.add": "أضف ورقة",
  "writer.sheet.tab.menu": "المزيد لـ «{name}»",
  "writer.sheet.tab.rename": "أعد تسمية الورقة",
  "writer.sheet.tab.renameLabel": "اسم الورقة",
  "writer.sheet.tab.delete": "احذف الورقة",
  "writer.sheet.tab.deleted": "حُذفت «{name}»",
  "writer.sheet.tab.restored": "عادت «{name}»",
  "writer.sheet.tab.invalid":
    "يمكن أن يضم اسم الورقة {max, plural, one {حرفًا واحدًا} two {حرفين} few {# أحرف} many {# حرفًا} other {# حرف}} على الأكثر، دون أيٍّ من [ ] : * ? / \\، ودون فاصلة عليا في أوله أو آخره، وألّا يكون «History».",
  "writer.sheet.tab.taken": "هناك ورقة أخرى باسم «{name}». اختر اسمًا آخر.",
  "writer.sheet.ask.part": "الخلايا المحددة، {range}، في «{name}»",
  "writer.sheet.ask.partNone": "الخلايا المحددة فقط",
  "writer.sheet.ask.partHelp":
    "يضم تحديدك أكثر من {max, plural, one {خلية واحدة} two {خليتان} few {# خلايا} many {# خلية} other {# خلية}}. حدّد عددًا أقل لتغييرها وحدها.",
  "writer.sheet.ask.whole": "جدول البيانات كله",
  "writer.sheet.view.cell": "الخلية",
  "writer.sheet.view.content": "المحتوى",
  "writer.sheet.view.before": "قبل",
  "writer.sheet.view.after": "بعد",
  "writer.sheet.view.empty": "فارغة",
  "writer.sheet.view.noCells": "لا خلايا مملوءة",
  "writer.sheet.view.unchanged":
    "{count, plural, zero {لا خلايا دون تغيير} one {خلية واحدة دون تغيير} two {خليتان دون تغيير} few {# خلايا دون تغيير} many {# خلية دون تغيير} other {# خلية دون تغيير}}",
  "writer.sheet.view.more":
    "{count, plural, zero {ولا خلايا أخرى} one {وخلية أخرى} two {وخليتان أخريان} few {و# خلايا أخرى} many {و# خلية أخرى} other {و# خلية أخرى}}",
  "writer.sheet.view.tabAdded": "ورقة جديدة «{name}»",
  "writer.sheet.view.tabRemoved": "حُذفت الورقة «{name}»",
};

export const SHEET_MESSAGES = { en, ar };
