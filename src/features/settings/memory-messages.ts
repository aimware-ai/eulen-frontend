import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * The words of Memory in Settings (23-settings-account.md §4.7), in English and Arabic. Kept apart from
 * the app's catalog, as the Library's are, so they load with Settings and not with the first page
 * (FRONTEND_TECH_STACK.md §8.1 D); `MemorySection` merges them over the app's. Nothing here imports the
 * app's catalog: a static import would draw it into the first page's script.
 */
const en = {
  "settings.memory.title": "Memory",
  "settings.memory.description":
    "What Eulen remembers about you, and uses to shape its answers. Change or forget anything here.",
  "settings.memory.loadFailed": "Couldn’t load what Eulen remembers.",
  "settings.memory.empty":
    "Nothing yet. As you talk with Eulen, what it learns about you appears here. You can also tell it something yourself.",
  "settings.memory.add.label": "Tell Eulen something to remember",
  "settings.memory.add.description": "For example: “I’m preparing for my finals in May.”",
  "settings.memory.add.action": "Add",
  "settings.memory.add.pending": "Adding…",
  "settings.memory.add.failed": "Couldn’t add this",
  "settings.memory.added": "Eulen will remember this",
  "settings.memory.everyAnswer.label": "Use in every answer",
  "settings.memory.everyAnswer.description":
    "For how you want every answer shaped, such as “Answer in Arabic.”",
  "settings.memory.full":
    "Memory is full. Eulen keeps up to {limit, plural, one {# thing} other {# things}} about you. Forget one you no longer need to add another.",
  "settings.memory.full.short": "Memory is full. Forget something you no longer need to add this.",
  "settings.memory.refused": "Eulen couldn’t take this. Shorten it, or write it another way.",
  "settings.memory.meta.university": "While you’re at {university}",
  "settings.memory.meta.major": "While you study {major}",
  "settings.memory.meta.both": "While you study {major} at {university}",
  "settings.memory.meta.from.university": "From when you were at {university}",
  "settings.memory.meta.from.major": "From when you studied {major}",
  "settings.memory.meta.from.both": "From when you studied {major} at {university}",
  "settings.memory.meta.everyAnswer": "Used in every answer",
  "settings.memory.setAside.title": "Not in use now",
  "settings.memory.setAside.description":
    "These depend on a university or major you’ve moved on from. Eulen keeps them in case you go back, and you can bring any of them back now.",
  "settings.memory.restore": "Still true of me",
  "settings.memory.restored": "Eulen will use this again",
  "settings.memory.edit": "Edit",
  "settings.memory.edit.label": "What Eulen remembers",
  "settings.memory.applies.legend": "Applies",
  "settings.memory.applies.general": "Always",
  "settings.memory.applies.university": "While I’m at {university}",
  "settings.memory.applies.major": "While I study {major}",
  "settings.memory.applies.both": "While I study {major} at {university}",
  "settings.memory.applies.unmet":
    "Your profile doesn’t name that university or major now. Choose where this applies again.",
  "settings.memory.save": "Save",
  "settings.memory.save.pending": "Saving…",
  "settings.memory.save.failed": "Couldn’t save this change",
  "settings.memory.saved": "Saved",
  "settings.memory.gone": "Eulen had already forgotten this",
  "settings.memory.cancel": "Cancel",
  "settings.memory.forget": "Forget",
  "settings.memory.forget.title": "Forget this?",
  "settings.memory.forget.body": "Eulen won’t remember it any more. This can’t be undone.",
  "settings.memory.forget.pending": "Forgetting…",
  "settings.memory.keep": "Keep",
  "settings.memory.forgotten": "Forgotten",
  "settings.memory.forget.failed": "Couldn’t forget this",
};

type MemoryMessageId = keyof typeof en;

const ar: Record<MemoryMessageId, string> = {
  "settings.memory.title": "الذاكرة",
  "settings.memory.description":
    "ما يتذكّره Eulen عنك ويستعين به في إجاباته. يمكنك تعديل أيّ شيء هنا أو حذفه.",
  "settings.memory.loadFailed": "تعذّر تحميل ما يتذكّره Eulen.",
  "settings.memory.empty":
    "لا شيء بعد. ما يتعلّمه Eulen عنك أثناء حديثكما يظهر هنا، ويمكنك أيضًا أن تخبره بشيء بنفسك.",
  "settings.memory.add.label": "أخبر Eulen بشيء ليتذكّره",
  "settings.memory.add.description": "مثلًا: «أستعدّ لاختباراتي النهائية في مايو.»",
  "settings.memory.add.action": "إضافة",
  "settings.memory.add.pending": "جارٍ الإضافة…",
  "settings.memory.add.failed": "تعذّرت إضافة هذا",
  "settings.memory.added": "سيتذكّر Eulen هذا",
  "settings.memory.everyAnswer.label": "استخدامه في كل إجابة",
  "settings.memory.everyAnswer.description": "لما تريده في شكل كل إجابة، مثل «أجب بالعربية.»",
  "settings.memory.full":
    "الذاكرة ممتلئة. يحتفظ Eulen بما يصل إلى {limit, plural, zero {# أمر} one {أمر واحد} two {أمرين} few {# أمور} many {# أمرًا} other {# أمر}} عنك. احذف ما لم تعد بحاجة إليه لتضيف غيره.",
  "settings.memory.full.short": "الذاكرة ممتلئة. احذف ما لم تعد بحاجة إليه لتضيف هذا.",
  "settings.memory.refused": "تعذّر على Eulen قبول هذا. اختصره أو اكتبه بطريقة أخرى.",
  "settings.memory.meta.university": "ما دمت في {university}",
  "settings.memory.meta.major": "ما دمت تدرس {major}",
  "settings.memory.meta.both": "ما دمت تدرس {major} في {university}",
  "settings.memory.meta.from.university": "من فترة وجودك في {university}",
  "settings.memory.meta.from.major": "من فترة دراستك {major}",
  "settings.memory.meta.from.both": "من فترة دراستك {major} في {university}",
  "settings.memory.meta.everyAnswer": "يُستخدَم في كل إجابة",
  "settings.memory.setAside.title": "غير مستخدَم الآن",
  "settings.memory.setAside.description":
    "ترتبط هذه بجامعة أو تخصص انتقلت عنهما. يحتفظ بها Eulen تحسّبًا لعودتك، ويمكنك إعادة أيٍّ منها الآن.",
  "settings.memory.restore": "ما زال ينطبق عليّ",
  "settings.memory.restored": "سيستخدم Eulen هذا مجددًا",
  "settings.memory.edit": "تعديل",
  "settings.memory.edit.label": "ما يتذكّره Eulen",
  "settings.memory.applies.legend": "متى ينطبق",
  "settings.memory.applies.general": "دائمًا",
  "settings.memory.applies.university": "ما دمت في {university}",
  "settings.memory.applies.major": "ما دمت أدرس {major}",
  "settings.memory.applies.both": "ما دمت أدرس {major} في {university}",
  "settings.memory.applies.unmet":
    "لم يعد ملفك الشخصي يذكر تلك الجامعة أو ذلك التخصص. اختر مجددًا متى ينطبق هذا.",
  "settings.memory.save": "حفظ",
  "settings.memory.save.pending": "جارٍ الحفظ…",
  "settings.memory.save.failed": "تعذّر حفظ هذا التعديل",
  "settings.memory.saved": "تم الحفظ",
  "settings.memory.gone": "كان Eulen قد نسي هذا من قبل",
  "settings.memory.cancel": "إلغاء",
  "settings.memory.forget": "حذف",
  "settings.memory.forget.title": "حذف هذا من ذاكرة Eulen؟",
  "settings.memory.forget.body": "لن يتذكّره Eulen بعد الآن، ولا يمكن التراجع عن ذلك.",
  "settings.memory.forget.pending": "جارٍ الحذف…",
  "settings.memory.keep": "إبقاء",
  "settings.memory.forgotten": "تم الحذف",
  "settings.memory.forget.failed": "تعذّر حذف هذا",
};

/** Every message id Memory in Settings can show: the app's and its own. */
export type MessageId = AppMessageId | MemoryMessageId;

export const MEMORY_MESSAGES: Record<Locale, Record<MemoryMessageId, string>> = { en, ar };
