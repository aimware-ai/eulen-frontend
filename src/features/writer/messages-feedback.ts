import type { Locale } from "../../lib/i18n/locales";

/** The words of feedback on a document (32-writer.md §4.8). Part of the Writer's catalog. */
const en = {
  "writer.feedback.open": "Feedback",
  "writer.feedback.title": "Feedback",
  "writer.feedback.close": "Close feedback",
  "writer.feedback.intro":
    "Eulen reads the whole document and says what works and what to improve. It doesn’t change anything you wrote.",
  "writer.feedback.instructions": "Instructions (optional)",
  "writer.feedback.instructions.help":
    "Paste what this work has to do, such as an assignment’s instructions or its criteria.",
  "writer.feedback.rubric": "Rubric (optional)",
  "writer.feedback.rubric.choose": "Choose a rubric from your Library",
  "writer.feedback.rubric.search": "Search for the rubric",
  "writer.feedback.rubric.remove": "Remove the rubric",
  "writer.feedback.compareHint":
    "Keep the instructions and rubric the same to see what changed since your last feedback.",
  "writer.feedback.ask": "Get feedback",
  "writer.feedback.again": "Get feedback again",
  "writer.feedback.back": "Back to feedback",
  "writer.feedback.reading": "Eulen is reading your document. You can keep writing.",
  "writer.feedback.waiting":
    "Your feedback isn’t ready yet. It will appear here by itself, and you can keep writing.",
  "writer.feedback.busy": "Reading…",
  "writer.feedback.loadFailed": "We couldn’t load the feedback on this document.",
  "writer.feedback.which": "Feedback from",
  "writer.feedback.rubricUsed": "Rubric: {title}",
  "writer.feedback.instructionsUsed": "Instructions you gave",
  "writer.feedback.compared": "Compared with your feedback from {when}",
  "writer.feedback.edited": "You’ve changed the document since this feedback.",
  "writer.feedback.level.beginning": "Beginning",
  "writer.feedback.level.developing": "Developing",
  "writer.feedback.level.good": "Good",
  "writer.feedback.level.strong": "Strong",
  "writer.feedback.levelWas": "Was {level}",
  "writer.feedback.levelSame": "Same as last time",
  "writer.feedback.progress": "Since last time",
  "writer.feedback.next": "Next step",
  "writer.feedback.show": "Show in document",
  "writer.feedback.quoteGone": "These words aren’t in the document anymore.",
  "writer.feedback.guidance": "Levels are guidance from Eulen, not a mark.",
  "writer.feedback.unsaved":
    "Your latest changes need to be saved first, so the feedback is about what you see. Try again once they are.",
  "writer.feedback.refused":
    "Eulen found nothing to read in the document. Write something first, then ask again.",
  "writer.feedback.refusedRubric":
    "Eulen found nothing to read in the document or in the rubric. Check both, then ask again.",
  "writer.feedback.tooLong":
    "The document, its instructions and the rubric are too long for one reading. Shorten the instructions, or choose a shorter rubric.",
  "writer.feedback.gone": "The rubric isn’t in your Library anymore. Choose another, or remove it.",
  "writer.feedback.failed": "We couldn’t get feedback on this document.",
  "writer.feedback.ready": "Your feedback on {title} is ready",
  "writer.feedback.missed": "Your feedback on {title} didn’t arrive",
  "writer.feedback.missed.next": "Open Feedback in the document to see why and to ask again.",
  "writer.feedback.notReady": "Your feedback still isn’t ready. Ask again in a few minutes.",

  "writer.ask.sources": "Write from your Library",
  "writer.ask.sources.chosen":
    "{count, plural, one {Written from # item in your Library} other {Written from # items in your Library}}",
  "writer.ask.sources.help":
    "The suggestion uses only what these say, up to {max, number} of them.",
  "writer.ask.sources.search": "Search your Library",
  "writer.ask.refusedSources":
    "Eulen couldn’t write this from what you chose. Try other sources, or ask in other words.",
  "writer.ask.tooLong":
    "The document and what you chose are too long together. Ask for a smaller part, or choose fewer sources.",
  "writer.ask.gone": "One of the sources isn’t in your Library anymore. Choose again.",
} as const;

export type FeedbackMessageId = keyof typeof en;

const ar: Record<FeedbackMessageId, string> = {
  "writer.feedback.open": "الملاحظات",
  "writer.feedback.title": "الملاحظات",
  "writer.feedback.close": "أغلق الملاحظات",
  "writer.feedback.intro":
    "يقرأ Eulen المستند كاملًا ويبيّن ما نجح فيه وما يمكن تحسينه. ولا يغيّر شيئًا مما كتبت.",
  "writer.feedback.instructions": "التعليمات (اختياري)",
  "writer.feedback.instructions.help": "ألصق المطلوب من هذا العمل، مثل تعليمات الواجب أو معاييره.",
  "writer.feedback.rubric": "معايير التقييم (اختياري)",
  "writer.feedback.rubric.choose": "اختر ملف المعايير من مكتبتك",
  "writer.feedback.rubric.search": "ابحث عن ملف المعايير",
  "writer.feedback.rubric.remove": "أزل ملف المعايير",
  "writer.feedback.compareHint": "أبقِ التعليمات والمعايير كما هي لترى ما تغيّر منذ آخر ملاحظات.",
  "writer.feedback.ask": "اطلب الملاحظات",
  "writer.feedback.again": "اطلب الملاحظات من جديد",
  "writer.feedback.back": "عُد إلى الملاحظات",
  "writer.feedback.reading": "يقرأ Eulen مستندك. ويمكنك مواصلة الكتابة.",
  "writer.feedback.waiting":
    "ملاحظاتك ليست جاهزة بعد. ستظهر هنا من تلقاء نفسها، ويمكنك مواصلة الكتابة.",
  "writer.feedback.busy": "جارٍ القراءة…",
  "writer.feedback.loadFailed": "تعذّر تحميل الملاحظات على هذا المستند.",
  "writer.feedback.which": "ملاحظات بتاريخ",
  "writer.feedback.rubricUsed": "المعايير: {title}",
  "writer.feedback.instructionsUsed": "التعليمات التي قدّمتها",
  "writer.feedback.compared": "مقارنةً بملاحظات {when}",
  "writer.feedback.edited": "غيّرت المستند بعد هذه الملاحظات.",
  "writer.feedback.level.beginning": "في البداية",
  "writer.feedback.level.developing": "قيد التطوّر",
  "writer.feedback.level.good": "جيد",
  "writer.feedback.level.strong": "قوي",
  "writer.feedback.levelWas": "كان: {level}",
  "writer.feedback.levelSame": "كما كان في المرة السابقة",
  "writer.feedback.progress": "منذ المرة السابقة",
  "writer.feedback.next": "الخطوة التالية",
  "writer.feedback.show": "اعرضه في المستند",
  "writer.feedback.quoteGone": "لم تعد هذه الكلمات في المستند.",
  "writer.feedback.guidance": "المستويات إرشاد من Eulen، وليست درجة.",
  "writer.feedback.unsaved":
    "يجب حفظ آخر تغييراتك أولًا، لتكون الملاحظات على ما تراه. حاول مجددًا بعد حفظها.",
  "writer.feedback.refused": "لم يجد Eulen ما يقرؤه في المستند. اكتب شيئًا أولًا، ثم اطلب مجددًا.",
  "writer.feedback.refusedRubric":
    "لم يجد Eulen ما يقرؤه في المستند أو في ملف المعايير. راجعهما، ثم اطلب مجددًا.",
  "writer.feedback.tooLong":
    "المستند وتعليماته ومعاييره أطول من أن تُقرأ مرة واحدة. اختصر التعليمات، أو اختر ملف معايير أقصر.",
  "writer.feedback.gone": "لم يعد ملف المعايير في مكتبتك. اختر غيره، أو أزله.",
  "writer.feedback.failed": "تعذّر الحصول على ملاحظات على هذا المستند.",
  "writer.feedback.ready": "ملاحظاتك على {title} جاهزة",
  "writer.feedback.missed": "لم تصل ملاحظاتك على {title}",
  "writer.feedback.missed.next": "افتح الملاحظات في المستند لتعرف السبب وتطلبها من جديد.",
  "writer.feedback.notReady": "ما زالت ملاحظاتك غير جاهزة. اطلبها مجددًا بعد بضع دقائق.",

  "writer.ask.sources": "اكتب من مكتبتك",
  "writer.ask.sources.chosen":
    "{count, plural, zero {لم تختر شيئًا من مكتبتك} one {يُكتب من عنصر واحد في مكتبتك} two {يُكتب من عنصرين في مكتبتك} few {يُكتب من # عناصر في مكتبتك} many {يُكتب من # عنصرًا في مكتبتك} other {يُكتب من # عنصر في مكتبتك}}",
  "writer.ask.sources.help":
    "يعتمد الاقتراح على ما فيها وحدها، {max, plural, one {بحد أقصى عنصر واحد} two {بحد أقصى عنصران} few {بحد أقصى # عناصر} many {بحد أقصى # عنصرًا} other {بحد أقصى # عنصر}}.",
  "writer.ask.sources.search": "ابحث في مكتبتك",
  "writer.ask.refusedSources": "تعذّر على Eulen كتابة ذلك مما اخترت. جرّب مصادر أخرى، أو صياغة أخرى.",
  "writer.ask.tooLong":
    "المستند وما اخترته أطول مما يمكن قراءته معًا. اطلب تعديل جزء أصغر، أو اختر مصادر أقل.",
  "writer.ask.gone": "لم يعد أحد المصادر في مكتبتك. اختر من جديد.",
};

export const FEEDBACK_MESSAGES: Record<Locale, Record<FeedbackMessageId, string>> = { en, ar };
