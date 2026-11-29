import type { Locale } from "./locales";

/**
 * Message catalogs: whole messages with named ICU placeholders (FRONTEND_TECH_STACK.md §5.4).
 * The Arabic catalog is typed against the English one, so a missing key fails the type check (§5.5).
 */
const en = {
  "toast.region": "Notifications",
  "toast.close": "Close notification",
  "toast.reference": "Reference",
  "toast.reference.copy": "Copy reference",
  "toast.reference.copied": "Reference copied",

  "preview.title": "Toast preview",
  "preview.intro":
    "A working preview of Eulen's notification toast. Each button shows a real toast; the outcomes are simulated so every state can be seen.",
  "preview.controls": "Preview settings",
  "preview.language": "Language",
  "preview.language.en": "English",
  "preview.language.ar": "العربية",
  "preview.motion": "Motion",
  "preview.motion.full": "Full",
  "preview.motion.reduced": "Reduced",
  "preview.scenarios": "States",
  "preview.idle": "Copy a link",
  "preview.export": "Export a summary",
  "preview.upload": "Upload a file that fails",
  "preview.promise": "Save notes",
  "preview.dismissAll": "Dismiss all",
  "preview.note":
    "Failures stay until you close them or retry. Pressing “Upload a file that fails” again updates the same toast instead of adding a second one.",

  "demo.linkCopied": "Link copied",
  "demo.export.pending": "Exporting your summary",
  "demo.export.success": "Summary exported",
  "demo.export.successDescription": "Your PDF is ready to download.",
  "demo.upload.pending": "Uploading {fileName}",
  "demo.upload.failure": "Couldn’t upload {fileName}",
  "demo.upload.failureDescription": "Check your connection and try again.",
  "demo.upload.success": "{fileName} uploaded",
  "demo.upload.retry": "Try again",
  "demo.notes.pending": "Saving your notes",
  "demo.notes.success": "Notes saved",
  "demo.notes.failure": "Couldn’t save your notes",
  "demo.fileName": "Lecture 7.pdf",
} as const;

export type MessageId = keyof typeof en;

const ar: Record<MessageId, string> = {
  "toast.region": "الإشعارات",
  "toast.close": "إغلاق الإشعار",
  "toast.reference": "المرجع",
  "toast.reference.copy": "نسخ المرجع",
  "toast.reference.copied": "تم نسخ المرجع",

  "preview.title": "معاينة الإشعار",
  "preview.intro":
    "معاينة عملية لإشعار Eulen المنبثق. كل زر يعرض إشعارًا حقيقيًا، أما النتائج فمُحاكاة حتى تظهر جميع الحالات.",
  "preview.controls": "إعدادات المعاينة",
  "preview.language": "اللغة",
  "preview.language.en": "English",
  "preview.language.ar": "العربية",
  "preview.motion": "الحركة",
  "preview.motion.full": "كاملة",
  "preview.motion.reduced": "مخفَّفة",
  "preview.scenarios": "الحالات",
  "preview.idle": "نسخ رابط",
  "preview.export": "تصدير ملخّص",
  "preview.upload": "رفع ملف يتعذّر رفعه",
  "preview.promise": "حفظ الملاحظات",
  "preview.dismissAll": "إغلاق الكل",
  "preview.note":
    "يبقى إشعار الخطأ ظاهرًا حتى تغلقه أو تعيد المحاولة. وإذا ضغطت «رفع ملف يتعذّر رفعه» مرة أخرى، يُحدَّث الإشعار نفسه بدل إضافة إشعار ثانٍ.",

  "demo.linkCopied": "تم نسخ الرابط",
  "demo.export.pending": "جارٍ تصدير ملخّصك",
  "demo.export.success": "تم تصدير الملخّص",
  "demo.export.successDescription": "ملف PDF جاهز للتنزيل.",
  "demo.upload.pending": "جارٍ رفع {fileName}",
  "demo.upload.failure": "تعذّر رفع {fileName}",
  "demo.upload.failureDescription": "تحقّق من اتصالك ثم أعد المحاولة.",
  "demo.upload.success": "تم رفع {fileName}",
  "demo.upload.retry": "إعادة المحاولة",
  "demo.notes.pending": "جارٍ حفظ ملاحظاتك",
  "demo.notes.success": "تم حفظ الملاحظات",
  "demo.notes.failure": "تعذّر حفظ ملاحظاتك",
  "demo.fileName": "Lecture 7.pdf",
};

export const MESSAGES: Record<Locale, Record<MessageId, string>> = { en, ar };
