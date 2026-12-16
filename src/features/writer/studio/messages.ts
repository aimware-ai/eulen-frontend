import type { Locale } from "../../../lib/i18n/locales";

/**
 * The words the proposed document workspace adds to the Writer's (37-writer-document-workspace.md §8):
 * the outline, the text-style menu, the word count and the page width. Everything else it says is the
 * Writer's own catalog (`../messages.ts`), unchanged. Kept apart so the proposal adds nothing to what
 * the approved screens ship.
 */
const en = {
  "studio.back": "All documents",
  "studio.outline.open": "Outline",
  "studio.outline.title": "Outline",
  "studio.outline.close": "Close outline",
  "studio.outline.empty": "Headings you add appear here, so you can jump between them.",
  "studio.outline.untitled": "Heading without text",
  "studio.style.label": "Text style",
  "studio.more": "More formatting",
  "studio.words": "{count, plural, one {# word} other {# words}}",
  "studio.status.label": "About this document",
  "studio.width.label": "Page width",
  "studio.width.fit": "Fit to window",
  "studio.width.standard": "Standard",
  "studio.width.full": "Full width",
  "studio.preview.lead":
    "Open a document in the proposed screen. The Writer you use today stays exactly as it is.",
  "studio.preview.none": "No documents yet. Start one here, and it opens in the proposed screen.",
  "studio.preview.current": "Open in the current screen",
} as const;

export type StudioMessageId = keyof typeof en;

const ar: Record<StudioMessageId, string> = {
  "studio.back": "كل المستندات",
  "studio.outline.open": "المخطط",
  "studio.outline.title": "المخطط",
  "studio.outline.close": "إغلاق المخطط",
  "studio.outline.empty": "تظهر هنا العناوين التي تضيفها، لتنتقل بينها.",
  "studio.outline.untitled": "عنوان بلا نص",
  "studio.style.label": "نمط النص",
  "studio.more": "تنسيقات أخرى",
  "studio.words":
    "{count, plural, zero {لا كلمات} one {كلمة واحدة} two {كلمتان} few {# كلمات} many {# كلمة} other {# كلمة}}",
  "studio.status.label": "عن هذا المستند",
  "studio.width.label": "عرض الصفحة",
  "studio.width.fit": "ملء النافذة",
  "studio.width.standard": "قياسي",
  "studio.width.full": "كامل العرض",
  "studio.preview.lead":
    "افتح مستندًا في الشاشة المقترحة. تبقى الكتابة التي تستخدمها اليوم كما هي تمامًا.",
  "studio.preview.none": "لا توجد مستندات بعد. ابدأ مستندًا هنا، وسيُفتح في الشاشة المقترحة.",
  "studio.preview.current": "افتحه في الشاشة الحالية",
};

export const STUDIO_MESSAGES: Record<Locale, Record<StudioMessageId, string>> = { en, ar };
