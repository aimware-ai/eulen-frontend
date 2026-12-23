import type { Locale } from "../../lib/i18n/locales";

/** The words of finding, filing, copying and bringing back documents. Part of the Writer's catalog. */
const en = {
  "writer.search.label": "Search your documents",
  "writer.search.count":
    "{count, plural, =0 {No documents found} one {# document found} other {# documents found}}",
  "writer.none.title": "No documents match",
  "writer.none.body": "Try other words, or show every document.",
  "writer.none.course":
    "Nothing is filed under this course yet. New documents you start here will be.",
  "writer.none.clear": "Show every document",

  "writer.document.ask": "Ask about this",
  "writer.document.cards": "Make flashcards or a quiz",
  "writer.document.unsaved":
    "Your latest changes couldn’t be saved, so nothing was opened. Try again.",

  "writer.copy": "Make a copy",
  "writer.copy.title": "{title} (copy)",
  "writer.copy.making": "Making a copy…",
  "writer.copy.done": "Copied as {title}",
  "writer.copy.open": "Open",
  "writer.copy.failed": "We couldn’t copy the document",

  "writer.removed.open": "Recently deleted",
  "writer.removed.title": "Recently deleted documents",
  "writer.removed.body": "The last {max, number} you deleted. Bring back any you need.",
  "writer.removed.empty": "You haven’t deleted any documents.",
  "writer.removed.failed": "We couldn’t load your deleted documents.",
  "writer.removed.restore": "Bring back",
  "writer.removed.restore.label": "Bring back {title}",
  "writer.removed.when": "Deleted {when}",
} as const;

export type DocumentsMessageId = keyof typeof en;

const ar: Record<DocumentsMessageId, string> = {
  "writer.search.label": "ابحث في مستنداتك",
  "writer.search.count":
    "{count, plural, =0 {لم يُعثر على مستندات} zero {لم يُعثر على مستندات} one {عُثر على مستند واحد} two {عُثر على مستندين} few {عُثر على # مستندات} many {عُثر على # مستندًا} other {عُثر على # مستند}}",
  "writer.none.title": "لا توجد مستندات مطابقة",
  "writer.none.body": "جرّب كلمات أخرى، أو اعرض كل المستندات.",
  "writer.none.course": "لا يوجد شيء في هذا المقرر بعد. وما تبدؤه هنا من مستندات يُضاف إليه.",
  "writer.none.clear": "اعرض كل المستندات",

  "writer.document.ask": "اسأل عن هذا",
  "writer.document.cards": "أنشئ بطاقات أو اختبارًا قصيرًا",
  "writer.document.unsaved": "تعذّر حفظ آخر تغييراتك، فلم يُفتح شيء. حاول مجددًا.",

  "writer.copy": "أنشئ نسخة",
  "writer.copy.title": "{title} (نسخة)",
  "writer.copy.making": "جارٍ إنشاء نسخة…",
  "writer.copy.done": "نُسخ باسم {title}",
  "writer.copy.open": "افتح",
  "writer.copy.failed": "تعذّر نسخ المستند",

  "writer.removed.open": "المحذوفة مؤخرًا",
  "writer.removed.title": "المستندات المحذوفة مؤخرًا",
  "writer.removed.body":
    "{max, plural, one {آخر مستند حذفته} two {آخر مستندين حذفتهما} few {آخر # مستندات حذفتها} many {آخر # مستندًا حذفتها} other {آخر # مستند حذفتها}}. أعِد منها ما تحتاج إليه.",
  "writer.removed.empty": "لم تحذف أي مستندات.",
  "writer.removed.failed": "تعذّر تحميل المستندات المحذوفة.",
  "writer.removed.restore": "أعِده",
  "writer.removed.restore.label": "أعِد {title}",
  "writer.removed.when": "حُذف في {when}",
};

export const DOCUMENTS_MESSAGES: Record<Locale, Record<DocumentsMessageId, string>> = { en, ar };
