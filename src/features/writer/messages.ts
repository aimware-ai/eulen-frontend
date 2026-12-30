import type { Locale } from "../../lib/i18n/locales";
import { FILING_MESSAGES, type FilingMessageId } from "../courses/filing-messages";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";
import { DOCUMENTS_MESSAGES, type DocumentsMessageId } from "./messages-documents";
import { FEEDBACK_MESSAGES, type FeedbackMessageId } from "./messages-feedback";
import { OBJECTS_MESSAGES, type ObjectsMessageId } from "./messages-objects";
import { SHEET_MESSAGES, type SheetMessageId } from "./messages-sheet";
import { SLIDES_MESSAGES, type SlidesMessageId } from "./messages-slides";
import { STUDIO_MESSAGES, type StudioMessageId } from "./studio/messages";

/**
 * The Writer's own words (32-writer.md §9, §10), in English and Arabic. Kept apart from the app's
 * catalog, as the Library's and Flashcards' are, so they load with these screens rather than with the
 * first page (FRONTEND_TECH_STACK.md §8.1); the rail's "Writer" stays in the app's catalog. Nothing here
 * imports that catalog: a static import would draw it into this chunk.
 */
const en = {
  "writer.new": "New document",
  "writer.new.failed": "We couldn’t start a document.",
  "writer.untitled": "Untitled document",
  "writer.list.label": "Your documents",
  "writer.empty.title": "No documents yet",
  "writer.empty.body":
    "Write an essay, a report or your notes here. When you ask, Eulen suggests changes, and nothing changes until you accept them.",
  "writer.failed.title": "We couldn’t load your documents",
  "writer.tryAgain": "Try again",
  "writer.offline": "You’re offline. This list may not be up to date.",
  "writer.more": "Show more",
  "writer.moreFailed": "We couldn’t load more.",
  "writer.row.edited": "Edited {when}",
  "writer.kind.doc": "Document",
  "writer.kind.sheet": "Spreadsheet",
  "writer.kind.slides": "Slides",
  "writer.menu": "More for {title}",
  "writer.delete": "Delete document",
  "writer.deleted": "“{title}” deleted",
  "writer.undo": "Undo",
  "writer.restoring": "Bringing it back…",
  "writer.restored": "“{title}” is back",
  "writer.delete.failed": "We couldn’t delete this document.",
  "writer.restore.failed": "We couldn’t bring this document back.",

  "writer.doc.missing.title": "This document isn’t here",
  "writer.doc.missing.body": "It may have been deleted.",
  "writer.doc.missing.back": "Back to Writer",
  "writer.doc.failed.title": "We couldn’t open this document",
  "writer.doc.unsupported.title": "This document can’t be edited here",
  "writer.doc.unsupported.body": "This kind of document can’t be opened in Writer.",
  "writer.doc.unreadable.body":
    "Part of it is in a form this page can’t read, so it’s left unchanged. You can still download it.",
  "writer.doc.loading": "Opening your document",
  "writer.title.label": "Document title",
  "writer.title.rename": "Rename",
  "writer.title.failed": "We couldn’t rename this document.",
  "writer.editor.label": "Document text",

  "writer.status.saved": "Saved",
  "writer.status.saving": "Saving…",
  "writer.status.offline":
    "Offline. Your changes are kept in this tab and saved when you’re back online.",
  "writer.status.retry": "Try now",
  "writer.status.refused": "Your latest changes aren’t saved.",
  "writer.refused.headingTooLong":
    "A heading is longer than {max, number} characters. Shorten it, or make it a paragraph.",
  "writer.refused.paragraphTooComplex":
    "A paragraph has more changes of formatting than can be saved. Remove some bold, italic or links from it.",
  "writer.refused.tooManyBlocks":
    "This document has more than {max, number} paragraphs, headings and lists. Move part of it into a new document.",
  "writer.refused.tooLarge":
    "This document is too large to save. Move part of it into a new document.",
  "writer.refused.invalid":
    "Part of this document can’t be saved as it is. Undo your last change, or check any diagram you edited.",
  "writer.refused.invalidSheet":
    "A formula you changed can’t be saved: it can’t be read as a formula, or it reaches the internet, another program or another file, which isn’t allowed. Check the formulas you changed.",
  "writer.refused.notEntitled": "Editing this kind of document isn’t part of your plan.",
  "writer.refused.tooManySlides":
    "Slides can hold up to {max, number} slides. Delete some to keep saving.",
  "writer.refused.slideTitleTooLong":
    "The title of slide {n, number} is longer than {max, number} characters. Shorten it.",
  "writer.refused.tooManyBullets":
    "Slide {n, number} has more than {max, number} points. Move some to another slide.",
  "writer.refused.notesTooLong":
    "The speaker notes of slide {n, number} are longer than {max, number} characters. Shorten them.",
  "writer.refused.tooManyTabs":
    "A spreadsheet can have up to {max, number} sheets. Delete one to keep saving.",
  "writer.refused.tabNameInvalid":
    "“{name}” can’t be a sheet name. Use up to {max, number} characters, none of [ ] : * ? / \\, no apostrophe at the start or end, and not “History”.",
  "writer.refused.tabNameTaken": "Two sheets are called “{name}”. Rename one of them.",
  "writer.refused.tooManyCells":
    "The sheet “{name}” has more than {max, number} filled cells. Move some to another sheet.",
  "writer.refused.cellTooLong":
    "Cell {cell} on “{name}” holds more than {max, number} characters. Shorten it.",
  "writer.refused.cellUnsaveable":
    "Cell {cell} on “{name}” holds a character a spreadsheet file can’t carry, often pasted from elsewhere. Type its content again.",
  "writer.refused.formulaTooLong":
    "The formula in cell {cell} on “{name}” is longer than {max, number} characters. Shorten it.",
  "writer.refused.sheetTooWide":
    "The sheet “{name}” spreads over too many rows and columns to save. Move the cells farthest out closer to the rest.",
  "writer.locked.title": "Not in your plan.",
  "writer.locked.sheet":
    "Editing spreadsheets isn’t part of your plan. You can still read this one, see its history and download it.",
  "writer.locked.slides":
    "Editing slides isn’t part of your plan. You can still read these, see their history and download them.",
  "writer.new.sheet": "New spreadsheet",
  "writer.new.slides": "New slides",
  "writer.new.locked.name": "{label}, not in your plan",
  "writer.new.locked.title": "Not in your plan",
  "writer.new.locked.body":
    "Spreadsheets and slides aren’t part of your plan. You can write documents on any plan.",
  "writer.untitled.sheet": "Untitled spreadsheet",
  "writer.untitled.slides": "Untitled slides",
  "writer.sheet.tabName": "Sheet {n, number}",
  "writer.refused.gone": "This document was deleted, so your changes can’t be saved here.",
  "writer.refused.generic": "We couldn’t save your latest changes.",
  "writer.conflict.title": "This document was changed somewhere else",
  "writer.conflict.body":
    "Choose which version to keep. Nothing is lost: both stay in the document’s history.",
  "writer.conflict.mine": "Keep my version",
  "writer.conflict.theirs": "Use the other version",
  "writer.conflict.failed": "We couldn’t settle this yet. Your version is still kept in this tab.",

  "writer.toolbar.label": "Formatting",
  "writer.style.p": "Paragraph",
  "writer.style.h1": "Heading 1",
  "writer.style.h2": "Heading 2",
  "writer.style.h3": "Heading 3",
  "writer.format.bold": "Bold",
  "writer.format.italic": "Italic",
  "writer.format.bulleted": "Bulleted list",
  "writer.format.numbered": "Numbered list",
  "writer.format.link": "Link",
  "writer.format.undo": "Undo",
  "writer.format.redo": "Redo",
  "writer.link.title": "Link",
  "writer.link.address": "Web address",
  "writer.link.help": "Starts with https://, http:// or mailto:",
  "writer.link.invalid": "Enter an address that starts with https://, http:// or mailto:.",
  "writer.link.apply": "Apply",
  "writer.link.remove": "Remove link",
  "writer.link.cancel": "Cancel",
  "writer.link.open": "Open link",
  "writer.link.selectFirst": "Select the words to link first.",
  "writer.cited": "Cited: “{quote}”",
  "writer.citedPage": "Cited: “{quote}”, page {page}",
  "writer.diagram.mermaid": "Diagram",
  "writer.diagram.chart": "Chart",
  "writer.diagram.source": "Diagram source",
  "writer.diagram.update": "Update diagram",
  "writer.diagram.notDrawn":
    "This diagram can’t be drawn from its source as written, so its source is shown.",
  "writer.other": "This part can’t be shown here. It’s kept exactly as it is.",

  "writer.ask.open": "Ask Eulen",
  "writer.ask.title": "Ask Eulen for a change",
  "writer.ask.instruction": "What should change?",
  "writer.ask.hint":
    "For example, “Make this paragraph clearer” or “Add a short conclusion”. You’ll see the suggestion before anything changes.",
  "writer.ask.scope": "Change",
  "writer.ask.scope.block": "This part: “{start}”",
  "writer.ask.scope.blockNone": "Only the part you’re in",
  "writer.ask.scope.blockHelp": "Put the cursor in a paragraph, heading or list first.",
  "writer.ask.scope.whole": "The whole document",
  "writer.ask.send": "Ask",
  "writer.ask.sending": "Drafting…",
  "writer.ask.drafting":
    "Eulen is drafting a suggestion. Editing is paused so the suggestion fits what you wrote.",
  "writer.ask.waiting":
    "Your suggestion isn’t ready yet. It will appear by itself. Editing stays paused so it fits what you wrote.",
  "writer.ask.stop": "Stop waiting",
  "writer.ask.notReady":
    "Your suggestion still isn’t ready. Ask again in a few minutes. Asking for the same change again doesn’t use more of your plan.",
  "writer.ask.needInstruction": "Say what should change.",
  "writer.ask.locked.title": "Not in your plan",
  "writer.ask.locked.body":
    "Asking Eulen to suggest changes to a document isn’t part of your plan. You can keep writing here on any plan.",
  "writer.ask.locked.plans": "See plans",
  "writer.ask.failed": "We couldn’t get a suggestion.",
  "writer.ask.refused":
    "Eulen couldn’t suggest this change. Try asking in other words, or for a smaller part.",
  "writer.ask.plan": "See plan and usage",
  "writer.ask.unsaved":
    "Your latest changes need to be saved first, so the suggestion is made from what you see. Try again once they are.",
  "writer.ask.close": "Close",

  "writer.review.title": "Eulen’s suggestion",
  "writer.review.asked": "You asked: “{instruction}”",
  "writer.review.count": "{count, plural, one {# change} other {# changes}}",
  "writer.review.left":
    "{count, plural, one {# change left to decide} other {# changes left to decide}}",
  "writer.review.change": "Change {n, number} of {total, number}",
  "writer.review.accept": "Accept",
  "writer.review.reject": "Reject",
  "writer.review.accepted": "Accepted",
  "writer.review.rejected": "Rejected",
  "writer.review.acceptAll": "Accept all",
  "writer.review.rejectAll": "Reject all",
  "writer.review.finish": "Finish review",
  "writer.review.applying": "Applying…",
  "writer.review.applied": "Suggestion applied",
  "writer.review.discarded": "Suggestion rejected",
  "writer.review.failed": "We couldn’t apply your decisions.",
  "writer.review.none": "Eulen suggested no changes to this part.",
  "writer.review.dismiss": "Close",
  "writer.review.added": "Added",
  "writer.review.removed": "Removed",
  "writer.review.formatting": "Formatting changed",
  "writer.review.locked.title": "This suggestion can’t be applied on your plan.",
  "writer.review.locked.body":
    "Eulen suggested it before your plan changed, and editing this kind of document isn’t part of your plan now. Discard it to close it.",
  "writer.review.stale.title": "This suggestion was made for an earlier version",
  "writer.review.stale.body":
    "The document has changed since. Discard it, and ask again if you still want the change.",
  "writer.review.stale.discard": "Discard",
  "writer.review.unreadable.title": "This suggestion can’t be shown here",
  "writer.review.unreadable.body": "Discard it, and ask again if you still want the change.",
  "writer.review.undo.failed": "We couldn’t undo the suggestion.",

  "writer.history.open": "History",
  "writer.history.title": "Version history",
  "writer.history.close": "Close history",
  "writer.history.mine": "Your edits",
  "writer.history.eulen": "Eulen’s change",
  "writer.history.restore.entry": "A version restored",
  "writer.history.created": "Created",
  "writer.history.asked": "You asked: “{instruction}”",
  "writer.history.current": "Current version",
  "writer.history.restore": "Restore this version",
  "writer.history.restoring": "Restoring…",
  "writer.history.restored": "Version restored",
  "writer.history.restore.failed": "We couldn’t restore this version.",
  "writer.history.failed": "We couldn’t load this document’s history.",
  "writer.history.versionFailed": "We couldn’t load this version.",
  "writer.history.changes": "What changed in this version",
  "writer.history.noChanges": "No changes to the text in this version.",
  "writer.history.first": "The document as it was first saved.",
  "writer.history.list": "Versions",
  "writer.history.unsaved": "Your latest changes need to be saved first. Try again once they are.",

  "writer.export": "Download",
  "writer.export.docx": "Word document (.docx)",
  "writer.export.pdf": "PDF",
  "writer.export.xlsx": "Excel workbook (.xlsx)",
  "writer.export.csv": "CSV",
  "writer.export.pptx": "PowerPoint (.pptx)",
  "writer.export.making": "Preparing your file…",
  "writer.export.done": "Your file is ready",
  "writer.export.failed": "We couldn’t prepare this file.",
  "writer.export.expired": "The file’s link expired before it was downloaded.",
  "writer.export.notMade": "The file couldn’t be made.",
  "writer.export.unsaved":
    "Your latest changes aren’t saved yet, so the file would leave them out. Try again once they are.",
};

type OwnMessageId = keyof typeof en;
type WriterMessageId =
  | OwnMessageId
  | FilingMessageId
  | DocumentsMessageId
  | FeedbackMessageId
  | ObjectsMessageId
  | SheetMessageId
  | SlidesMessageId
  | StudioMessageId;

const ar: Record<OwnMessageId, string> = {
  "writer.new": "مستند جديد",
  "writer.new.failed": "تعذّر بدء مستند.",
  "writer.untitled": "مستند بلا عنوان",
  "writer.list.label": "مستنداتك",
  "writer.empty.title": "لا توجد مستندات بعد",
  "writer.empty.body":
    "اكتب هنا مقالًا أو تقريرًا أو ملاحظاتك. وعندما تطلب، يقترح Eulen تعديلات، ولا يتغيّر شيء حتى تقبلها.",
  "writer.failed.title": "تعذّر تحميل مستنداتك",
  "writer.tryAgain": "حاول مرة أخرى",
  "writer.offline": "أنت غير متصل. قد لا تكون هذه القائمة محدَّثة.",
  "writer.more": "اعرض المزيد",
  "writer.moreFailed": "تعذّر تحميل المزيد.",
  "writer.row.edited": "عُدِّل {when}",
  "writer.kind.doc": "مستند",
  "writer.kind.sheet": "جدول بيانات",
  "writer.kind.slides": "شرائح",
  "writer.menu": "المزيد لـ {title}",
  "writer.delete": "احذف المستند",
  "writer.deleted": "حُذف «{title}»",
  "writer.undo": "تراجع",
  "writer.restoring": "جارٍ إعادته…",
  "writer.restored": "عاد «{title}»",
  "writer.delete.failed": "تعذّر حذف هذا المستند.",
  "writer.restore.failed": "تعذّرت إعادة هذا المستند.",

  "writer.doc.missing.title": "هذا المستند غير موجود",
  "writer.doc.missing.body": "ربما حُذف.",
  "writer.doc.missing.back": "العودة إلى الكتابة",
  "writer.doc.failed.title": "تعذّر فتح هذا المستند",
  "writer.doc.unsupported.title": "لا يمكن تحرير هذا المستند هنا",
  "writer.doc.unsupported.body": "لا يمكن فتح هذا النوع من المستندات في الكتابة.",
  "writer.doc.unreadable.body":
    "جزء منه بصيغة لا تستطيع هذه الصفحة قراءتها، لذا يبقى دون تغيير. يمكنك مع ذلك تنزيله.",
  "writer.doc.loading": "جارٍ فتح مستندك",
  "writer.title.label": "عنوان المستند",
  "writer.title.rename": "إعادة التسمية",
  "writer.title.failed": "تعذّرت إعادة تسمية هذا المستند.",
  "writer.editor.label": "نص المستند",

  "writer.status.saved": "محفوظ",
  "writer.status.saving": "جارٍ الحفظ…",
  "writer.status.offline": "غير متصل. تغييراتك محتفَظ بها في هذه النافذة، وتُحفظ عند عودة الاتصال.",
  "writer.status.retry": "حاول الآن",
  "writer.status.refused": "آخر تغييراتك غير محفوظة.",
  "writer.refused.headingTooLong":
    "أحد العناوين أطول من {max, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}. اختصره، أو اجعله فقرة.",
  "writer.refused.paragraphTooComplex":
    "في إحدى الفقرات تبديلات في التنسيق أكثر مما يمكن حفظه. أزل منها بعض الخط العريض أو المائل أو الروابط.",
  "writer.refused.tooManyBlocks":
    "يضم هذا المستند أكثر من {max, number} فقرة وعنوان وقائمة. انقل جزءًا منه إلى مستند جديد.",
  "writer.refused.tooLarge": "هذا المستند أكبر من أن يُحفظ. انقل جزءًا منه إلى مستند جديد.",
  "writer.refused.invalid":
    "تعذّر حفظ جزء من هذا المستند كما هو. تراجع عن آخر تغيير، أو راجع أي مخطط عدّلته.",
  "writer.refused.invalidSheet":
    "تعذّر حفظ صيغة غيّرتها: إما أنها لا تُقرأ صيغةً، وإما أنها تتصل بالإنترنت أو ببرنامج آخر أو بملف آخر، وهذا غير مسموح. راجع الصيغ التي غيّرتها.",
  "writer.refused.notEntitled": "تحرير هذا النوع من المستندات ليس ضمن خطتك.",
  "writer.refused.tooManySlides":
    "يمكن أن تضم الشرائح {max, plural, one {شريحة واحدة} two {شريحتان} few {# شرائح} many {# شريحة} other {# شريحة}} على الأكثر. احذف بعضها لمواصلة الحفظ.",
  "writer.refused.slideTitleTooLong":
    "عنوان الشريحة {n, number} أطول من {max, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}. اختصره.",
  "writer.refused.tooManyBullets":
    "تضم الشريحة {n, number} أكثر من {max, plural, one {نقطة واحدة} two {نقطتان} few {# نقاط} many {# نقطة} other {# نقطة}}. انقل بعضها إلى شريحة أخرى.",
  "writer.refused.notesTooLong":
    "ملاحظات المتحدث في الشريحة {n, number} أطول من {max, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}. اختصرها.",
  "writer.refused.tooManyTabs":
    "يمكن أن يضم جدول البيانات {max, plural, one {ورقة واحدة} two {ورقتان} few {# أوراق} many {# ورقة} other {# ورقة}} على الأكثر. احذف إحداها لمواصلة الحفظ.",
  "writer.refused.tabNameInvalid":
    "لا يمكن أن يكون «{name}» اسمًا لورقة. استخدم {max, plural, one {حرفًا واحدًا} two {حرفين} few {# أحرف} many {# حرفًا} other {# حرف}} على الأكثر، دون أيٍّ من [ ] : * ? / \\، ودون فاصلة عليا في أوله أو آخره، وألّا يكون «History».",
  "writer.refused.tabNameTaken": "هناك ورقتان باسم «{name}». أعد تسمية إحداهما.",
  "writer.refused.tooManyCells":
    "تضم الورقة «{name}» أكثر من {max, plural, one {خلية واحدة} two {خليتان} few {# خلايا} many {# خلية} other {# خلية}} مملوءة. انقل بعضها إلى ورقة أخرى.",
  "writer.refused.cellTooLong":
    "تحتوي الخلية {cell} في «{name}» على أكثر من {max, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}. اختصرها.",
  "writer.refused.cellUnsaveable":
    "تحتوي الخلية {cell} في «{name}» على محرف لا يمكن لملف جدول البيانات حمله، وغالبًا ما يأتي من نص منسوخ. اكتب محتواها من جديد.",
  "writer.refused.formulaTooLong":
    "الصيغة في الخلية {cell} في «{name}» أطول من {max, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}. اختصرها.",
  "writer.refused.sheetTooWide":
    "تمتد الورقة «{name}» على صفوف وأعمدة أكثر مما يمكن حفظه. قرّب الخلايا الأبعد من بقية البيانات.",
  "writer.locked.title": "ليس ضمن خطتك.",
  "writer.locked.sheet":
    "تحرير جداول البيانات ليس ضمن خطتك. ويمكنك قراءة هذا الجدول ورؤية سجلّه وتنزيله.",
  "writer.locked.slides":
    "تحرير الشرائح ليس ضمن خطتك. ويمكنك قراءة هذه الشرائح ورؤية سجلّها وتنزيلها.",
  "writer.new.sheet": "جدول بيانات جديد",
  "writer.new.slides": "شرائح جديدة",
  "writer.new.locked.name": "{label}، ليس ضمن خطتك",
  "writer.new.locked.title": "ليس ضمن خطتك",
  "writer.new.locked.body":
    "جداول البيانات والشرائح ليست ضمن خطتك. ويمكنك كتابة المستندات على أي خطة.",
  "writer.untitled.sheet": "جدول بيانات بلا عنوان",
  "writer.untitled.slides": "شرائح بلا عنوان",
  "writer.sheet.tabName": "ورقة {n, number}",
  "writer.refused.gone": "حُذف هذا المستند، لذا لا يمكن حفظ تغييراتك هنا.",
  "writer.refused.generic": "تعذّر حفظ آخر تغييراتك.",
  "writer.conflict.title": "تغيّر هذا المستند في مكان آخر",
  "writer.conflict.body":
    "اختر النسخة التي تريد الاحتفاظ بها. لن يضيع شيء: تبقى النسختان في سجلّ المستند.",
  "writer.conflict.mine": "احتفظ بنسختي",
  "writer.conflict.theirs": "استخدم النسخة الأخرى",
  "writer.conflict.failed": "تعذّر حسم ذلك الآن. نسختك ما زالت محتفَظًا بها في هذه النافذة.",

  "writer.toolbar.label": "التنسيق",
  "writer.style.p": "فقرة",
  "writer.style.h1": "عنوان ١",
  "writer.style.h2": "عنوان ٢",
  "writer.style.h3": "عنوان ٣",
  "writer.format.bold": "عريض",
  "writer.format.italic": "مائل",
  "writer.format.bulleted": "قائمة نقطية",
  "writer.format.numbered": "قائمة مرقّمة",
  "writer.format.link": "رابط",
  "writer.format.undo": "تراجع",
  "writer.format.redo": "إعادة",
  "writer.link.title": "رابط",
  "writer.link.address": "عنوان الويب",
  "writer.link.help": "يبدأ بـ https://‎ أو http://‎ أو mailto:‎",
  "writer.link.invalid": "أدخل عنوانًا يبدأ بـ https://‎ أو http://‎ أو mailto:‎.",
  "writer.link.apply": "تطبيق",
  "writer.link.remove": "أزل الرابط",
  "writer.link.cancel": "إلغاء",
  "writer.link.open": "افتح الرابط",
  "writer.link.selectFirst": "حدّد الكلمات التي تريد ربطها أولًا.",
  "writer.cited": "مستشهَد به: «{quote}»",
  "writer.citedPage": "مستشهَد به: «{quote}»، صفحة {page}",
  "writer.diagram.mermaid": "مخطط",
  "writer.diagram.chart": "رسم بياني",
  "writer.diagram.source": "مصدر المخطط",
  "writer.diagram.update": "حدّث المخطط",
  "writer.diagram.notDrawn": "تعذّر رسم هذا المخطط من مصدره كما هو مكتوب، لذا يظهر مصدره.",
  "writer.other": "لا يمكن عرض هذا الجزء هنا. يُحتفظ به كما هو تمامًا.",

  "writer.ask.open": "اطلب من Eulen",
  "writer.ask.title": "اطلب من Eulen تعديلًا",
  "writer.ask.instruction": "ما الذي ينبغي تغييره؟",
  "writer.ask.hint":
    "مثلًا: «اجعل هذه الفقرة أوضح» أو «أضف خاتمة قصيرة». سترى الاقتراح قبل أن يتغيّر أي شيء.",
  "writer.ask.scope": "التغيير في",
  "writer.ask.scope.block": "هذا الجزء: «{start}»",
  "writer.ask.scope.blockNone": "الجزء الذي أنت فيه فقط",
  "writer.ask.scope.blockHelp": "ضع المؤشر في فقرة أو عنوان أو قائمة أولًا.",
  "writer.ask.scope.whole": "المستند كله",
  "writer.ask.send": "اطلب",
  "writer.ask.sending": "جارٍ الصياغة…",
  "writer.ask.drafting": "يصوغ Eulen اقتراحًا. التحرير متوقف مؤقتًا ليتوافق الاقتراح مع ما كتبت.",
  "writer.ask.waiting":
    "اقتراحك ليس جاهزًا بعد. سيظهر من تلقاء نفسه، ويبقى التحرير متوقفًا مؤقتًا ليتوافق مع ما كتبت.",
  "writer.ask.stop": "توقّف عن الانتظار",
  "writer.ask.notReady":
    "ما زال اقتراحك غير جاهز. اطلبه مجددًا بعد بضع دقائق. طلب التعديل نفسه من جديد لا يستهلك المزيد من خطتك.",
  "writer.ask.needInstruction": "اكتب ما الذي ينبغي تغييره.",
  "writer.ask.locked.title": "ليس ضمن خطتك",
  "writer.ask.locked.body":
    "طلب اقتراحات من Eulen لتعديل مستند ليس ضمن خطتك. ويمكنك مواصلة الكتابة هنا على أي خطة.",
  "writer.ask.locked.plans": "عرض الخطط",
  "writer.ask.failed": "تعذّر الحصول على اقتراح.",
  "writer.ask.refused": "تعذّر على Eulen اقتراح هذا التعديل. جرّب صياغة أخرى، أو اطلبه لجزء أصغر.",
  "writer.ask.plan": "عرض الخطة والاستخدام",
  "writer.ask.unsaved":
    "يجب حفظ آخر تغييراتك أولًا، ليُبنى الاقتراح على ما تراه. حاول مجددًا بعد حفظها.",
  "writer.ask.close": "إغلاق",

  "writer.review.title": "اقتراح Eulen",
  "writer.review.asked": "طلبت: «{instruction}»",
  "writer.review.count":
    "{count, plural, zero {لا تغييرات} one {تغيير واحد} two {تغييران} few {# تغييرات} many {# تغييرًا} other {# تغيير}}",
  "writer.review.left":
    "{count, plural, zero {لم يبقَ شيء لتقرّره} one {بقي تغيير واحد لتقرّره} two {بقي تغييران لتقرّرهما} few {بقيت # تغييرات لتقرّرها} many {بقي # تغييرًا لتقرّرها} other {بقي # تغيير لتقرّرها}}",
  "writer.review.change": "التغيير {n, number} من {total, number}",
  "writer.review.accept": "اقبل",
  "writer.review.reject": "ارفض",
  "writer.review.accepted": "مقبول",
  "writer.review.rejected": "مرفوض",
  "writer.review.acceptAll": "اقبل الكل",
  "writer.review.rejectAll": "ارفض الكل",
  "writer.review.finish": "أنهِ المراجعة",
  "writer.review.applying": "جارٍ التطبيق…",
  "writer.review.applied": "طُبّق الاقتراح",
  "writer.review.discarded": "رُفض الاقتراح",
  "writer.review.failed": "تعذّر تطبيق قراراتك.",
  "writer.review.none": "لم يقترح Eulen أي تغيير على هذا الجزء.",
  "writer.review.dismiss": "إغلاق",
  "writer.review.added": "مُضاف",
  "writer.review.removed": "محذوف",
  "writer.review.formatting": "تغيّر التنسيق",
  "writer.review.locked.title": "لا يمكن تطبيق هذا الاقتراح على خطتك.",
  "writer.review.locked.body":
    "اقترحه Eulen قبل أن تتغيّر خطتك، وتحرير هذا النوع من المستندات ليس ضمن خطتك الآن. تجاهَله لإغلاقه.",
  "writer.review.stale.title": "أُعدّ هذا الاقتراح لنسخة سابقة",
  "writer.review.stale.body":
    "تغيّر المستند منذ ذلك الحين. تجاهَله، واطلب مجددًا إن كنت ما زلت تريد التعديل.",
  "writer.review.stale.discard": "تجاهَل",
  "writer.review.unreadable.title": "لا يمكن عرض هذا الاقتراح هنا",
  "writer.review.unreadable.body": "تجاهَله، واطلب مجددًا إن كنت ما زلت تريد التعديل.",
  "writer.review.undo.failed": "تعذّر التراجع عن الاقتراح.",

  "writer.history.open": "السجلّ",
  "writer.history.title": "سجلّ النسخ",
  "writer.history.close": "أغلق السجلّ",
  "writer.history.mine": "تعديلاتك",
  "writer.history.eulen": "تعديل Eulen",
  "writer.history.restore.entry": "استعادة نسخة",
  "writer.history.created": "الإنشاء",
  "writer.history.asked": "طلبت: «{instruction}»",
  "writer.history.current": "النسخة الحالية",
  "writer.history.restore": "استعد هذه النسخة",
  "writer.history.restoring": "جارٍ الاستعادة…",
  "writer.history.restored": "استُعيدت النسخة",
  "writer.history.restore.failed": "تعذّرت استعادة هذه النسخة.",
  "writer.history.failed": "تعذّر تحميل سجلّ هذا المستند.",
  "writer.history.versionFailed": "تعذّر تحميل هذه النسخة.",
  "writer.history.changes": "ما تغيّر في هذه النسخة",
  "writer.history.noChanges": "لا تغييرات في النص في هذه النسخة.",
  "writer.history.first": "المستند كما حُفظ أول مرة.",
  "writer.history.list": "النسخ",
  "writer.history.unsaved": "يجب حفظ آخر تغييراتك أولًا. حاول مجددًا بعد حفظها.",

  "writer.export": "تنزيل",
  "writer.export.docx": "مستند Word ‏(.docx)",
  "writer.export.pdf": "PDF",
  "writer.export.xlsx": "مصنّف Excel ‏(.xlsx)",
  "writer.export.csv": "CSV",
  "writer.export.pptx": "عرض PowerPoint ‏(.pptx)",
  "writer.export.making": "جارٍ تجهيز ملفك…",
  "writer.export.done": "ملفك جاهز",
  "writer.export.failed": "تعذّر تجهيز هذا الملف.",
  "writer.export.expired": "انتهت صلاحية رابط الملف قبل تنزيله.",
  "writer.export.notMade": "تعذّر تجهيز الملف.",
  "writer.export.unsaved": "آخر تغييراتك لم تُحفظ بعد، فسيخلو الملف منها. حاول مجددًا بعد حفظها.",
};

/** Every message id the Writer's code can show: the app's and its own. */
export type MessageId = AppMessageId | WriterMessageId;

export const WRITER_MESSAGES: Record<Locale, Record<WriterMessageId, string>> = {
  en: {
    ...FILING_MESSAGES.en,
    ...en,
    ...DOCUMENTS_MESSAGES.en,
    ...FEEDBACK_MESSAGES.en,
    ...OBJECTS_MESSAGES.en,
    ...SHEET_MESSAGES.en,
    ...SLIDES_MESSAGES.en,
    ...STUDIO_MESSAGES.en,
  },
  ar: {
    ...FILING_MESSAGES.ar,
    ...ar,
    ...DOCUMENTS_MESSAGES.ar,
    ...FEEDBACK_MESSAGES.ar,
    ...OBJECTS_MESSAGES.ar,
    ...SHEET_MESSAGES.ar,
    ...SLIDES_MESSAGES.ar,
    ...STUDIO_MESSAGES.ar,
  },
};
