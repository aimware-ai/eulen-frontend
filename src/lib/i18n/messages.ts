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
    "A working preview of Eulen's notification toast. Each button shows a real toast; the outcomes are simulated so every state can be seen. Sounds start after your first click or key press, as in the app.",
  "preview.controls": "Preview settings",
  "preview.language": "Language",
  "preview.language.en": "English",
  "preview.language.ar": "العربية",
  "preview.appearance": "Appearance",
  "preview.appearance.light": "Light (Ivory)",
  "preview.appearance.dark": "Dark",
  "preview.contrast": "Contrast",
  "preview.contrast.standard": "Standard",
  "preview.contrast.more": "High",
  "preview.motion": "Motion",
  "preview.motion.full": "Full",
  "preview.motion.reduced": "Reduced",
  "preview.sounds": "Sounds",
  "preview.sounds.on": "On",
  "preview.sounds.off": "Off",
  "preview.scenarios": "States",
  "preview.idle": "Copy a link",
  "preview.export": "Export a summary",
  "preview.exportFails": "Export that fails",
  "preview.promise": "Save notes",
  "preview.dismissAll": "Dismiss all",
  "preview.note":
    "Finished and failed exports play their sound; copying a link and saving notes stay silent. Failures stay until you close them or retry, and pressing “Export that fails” again updates the same toast instead of adding a second one.",

  "demo.linkCopied": "Link copied",
  "demo.export.pending": "Exporting your summary",
  "demo.export.success": "Summary exported",
  "demo.export.successDescription": "Your PDF is ready to download.",
  "demo.export.failure": "Couldn’t export your summary",
  "demo.export.failureDescription": "Check your connection and try again.",
  "demo.export.retry": "Try again",
  "demo.notes.pending": "Saving your notes",
  "demo.notes.success": "Notes saved",
  "demo.notes.failure": "Couldn’t save your notes",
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
    "معاينة عملية لإشعار Eulen المنبثق. كل زر يعرض إشعارًا حقيقيًا، أما النتائج فمُحاكاة حتى تظهر جميع الحالات. تبدأ الأصوات بعد أول نقرة أو ضغطة مفتاح، كما في التطبيق.",
  "preview.controls": "إعدادات المعاينة",
  "preview.language": "اللغة",
  "preview.language.en": "English",
  "preview.language.ar": "العربية",
  "preview.appearance": "المظهر",
  "preview.appearance.light": "فاتح (عاجي)",
  "preview.appearance.dark": "داكن",
  "preview.contrast": "التباين",
  "preview.contrast.standard": "عادي",
  "preview.contrast.more": "مرتفع",
  "preview.motion": "الحركة",
  "preview.motion.full": "كاملة",
  "preview.motion.reduced": "مخفَّفة",
  "preview.sounds": "الأصوات",
  "preview.sounds.on": "تشغيل",
  "preview.sounds.off": "إيقاف",
  "preview.scenarios": "الحالات",
  "preview.idle": "نسخ رابط",
  "preview.export": "تصدير ملخّص",
  "preview.exportFails": "تصدير يتعذّر إتمامه",
  "preview.promise": "حفظ الملاحظات",
  "preview.dismissAll": "إغلاق الكل",
  "preview.note":
    "يُصدر التصدير صوتًا عند اكتماله أو تعذّره، أما نسخ الرابط وحفظ الملاحظات فبلا صوت. يبقى إشعار الخطأ ظاهرًا حتى تغلقه أو تعيد المحاولة، وإذا ضغطت «تصدير يتعذّر إتمامه» مرة أخرى يُحدَّث الإشعار نفسه بدل إضافة إشعار ثانٍ.",

  "demo.linkCopied": "تم نسخ الرابط",
  "demo.export.pending": "جارٍ تصدير ملخّصك",
  "demo.export.success": "تم تصدير الملخّص",
  "demo.export.successDescription": "ملف PDF جاهز للتنزيل.",
  "demo.export.failure": "تعذّر تصدير ملخّصك",
  "demo.export.failureDescription": "تحقّق من اتصالك ثم أعد المحاولة.",
  "demo.export.retry": "إعادة المحاولة",
  "demo.notes.pending": "جارٍ حفظ ملاحظاتك",
  "demo.notes.success": "تم حفظ الملاحظات",
  "demo.notes.failure": "تعذّر حفظ ملاحظاتك",
};

export const MESSAGES: Record<Locale, Record<MessageId, string>> = { en, ar };
