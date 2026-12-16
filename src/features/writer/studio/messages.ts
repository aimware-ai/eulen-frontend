import type { Locale } from "../../../lib/i18n/locales";

/**
 * The workspace's own words (37-writer-document-workspace.md §8): the way back, the outline, the
 * text-style menu, the strip under the surface and the page's width; and what the spreadsheet and the
 * slides say in the same places. Part of the Writer's catalog (`../messages.ts`).
 */
const en = {
  "writer.back": "All documents",
  "writer.reading.label": "Changes to read",
  "writer.strip.label": "About this document",
  "studio.slides.open": "Slides",
  "studio.slides.close": "Close slides",
  "studio.sheet.address": "Selected cells",
  "studio.outline.open": "Outline",
  "studio.outline.title": "Outline",
  "studio.outline.close": "Close outline",
  "studio.outline.empty": "Headings you add appear here, so you can jump between them.",
  "studio.outline.untitled": "Heading without text",
  "studio.style.label": "Text style",
  "studio.more": "More formatting",
  "studio.words": "{count, plural, one {# word} other {# words}}",
  "studio.width.label": "Page width",
  "studio.width.fit": "Fit to window",
  "studio.width.standard": "Standard",
  "studio.width.full": "Full width",
} as const;

export type StudioMessageId = keyof typeof en;

const ar: Record<StudioMessageId, string> = {
  "writer.back": "كل المستندات",
  "writer.reading.label": "تغييرات للقراءة",
  "writer.strip.label": "عن هذا المستند",
  "studio.slides.open": "الشرائح",
  "studio.slides.close": "إغلاق الشرائح",
  "studio.sheet.address": "الخلايا المحددة",
  "studio.outline.open": "المخطط",
  "studio.outline.title": "المخطط",
  "studio.outline.close": "إغلاق المخطط",
  "studio.outline.empty": "تظهر هنا العناوين التي تضيفها، لتنتقل بينها.",
  "studio.outline.untitled": "عنوان بلا نص",
  "studio.style.label": "نمط النص",
  "studio.more": "تنسيقات أخرى",
  "studio.words":
    "{count, plural, zero {لا كلمات} one {كلمة واحدة} two {كلمتان} few {# كلمات} many {# كلمة} other {# كلمة}}",
  "studio.width.label": "عرض الصفحة",
  "studio.width.fit": "ملء النافذة",
  "studio.width.standard": "قياسي",
  "studio.width.full": "كامل العرض",
};

export const STUDIO_MESSAGES: Record<Locale, Record<StudioMessageId, string>> = { en, ar };
