import type { SiteLocale } from "../../locales";

/**
 * What the showcases after Moments hold (docs/design/41-site-bridge-and-page.md §2): a moment of real
 * use, written for each language rather than translated, as the hero's and the Moments' are.
 */

export interface CitedExchange {
  question: string;
  title: string;
  page: number;
  quote: string;
  /** The answer, its citation marked `[1]`. */
  answer: string;
}

export interface DraftChange {
  instruction: string;
  /** The paragraph before the change, kept as it is. */
  kept: string;
  removed: string;
  added: string;
}

/** A flashcard made from the cited answer: the set is named after the reading the answer cites. */
export interface MadeCard {
  set: string;
  prompt: string;
  answer: string;
}

export interface HomeContent {
  cited: CitedExchange;
  card: MadeCard;
  unsure: CitedExchange;
  draft: DraftChange;
}

export const HOME_CONTENT: Record<SiteLocale, HomeContent> = {
  en: {
    cited: {
      question: "How does an enzyme speed up a reaction?",
      title: "Biochemistry – Chapter 6",
      page: 182,
      quote: "An enzyme lowers the activation energy of a reaction without being consumed by it.",
      answer:
        "It lowers the energy the reaction needs to get started [1]. It isn't used up along the way, so the same enzyme can do the same work again and again.",
    },
    card: {
      set: "Biochemistry – Chapter 6",
      prompt: "How does an enzyme speed up a reaction?",
      answer:
        "It lowers the activation energy, and isn't used up, so it can do the same work again.",
    },
    unsure: {
      question: "Why did the 1848 revolution in Hungary fail?",
      title: "Modern Europe – Course reader",
      page: 97,
      quote: "In France and in Prussia, the risings of 1848 were contained within a year.",
      answer:
        "Your reader covers 1848 in France and Prussia [1], but not Hungary. So this part is from general knowledge, not from your material: most accounts point to Russia's intervention in 1849, which turned a war Hungary had been holding its own in. Check it against a source your course accepts.",
    },
    draft: {
      instruction: "Tighten my conclusion",
      kept: "Students who slept seven hours or more before the exam answered more of the recall questions correctly.",
      removed:
        "Overall, it seems that these results could possibly suggest that sleep might be quite important.",
      added: "Sleep before an exam improved recall.",
    },
  },
  ar: {
    cited: {
      question: "كيف يسرّع الإنزيم التفاعل؟",
      title: "الكيمياء الحيوية - الفصل السادس",
      page: 182,
      quote: "يخفّض الإنزيم طاقة التنشيط اللازمة للتفاعل دون أن يُستهلك فيه.",
      answer:
        "يخفّض الطاقة التي يحتاجها التفاعل ليبدأ [1]. ولا يُستهلك في أثناء ذلك، فيستطيع الإنزيم نفسه أن يؤدي العمل ذاته مرة بعد مرة.",
    },
    card: {
      set: "الكيمياء الحيوية - الفصل السادس",
      prompt: "كيف يسرّع الإنزيم التفاعل؟",
      answer: "يخفّض طاقة التنشيط، ولا يُستهلك، فيؤدي العمل ذاته مرة بعد مرة.",
    },
    unsure: {
      question: "لماذا فشلت ثورة ١٨٤٨ في المجر؟",
      title: "أوروبا الحديثة - مختارات المقرر",
      page: 97,
      quote: "في فرنسا وبروسيا، احتُويت انتفاضات ١٨٤٨ في غضون عام.",
      answer:
        "تتناول قراءتك ثورات ١٨٤٨ في فرنسا وبروسيا [1]، لكنها لا تتناول المجر. لذا فهذا الجزء من معرفتي العامة لا من موادك: تشير أغلب الروايات إلى تدخّل روسيا عام ١٨٤٩، وهو ما قلب حربًا كانت المجر صامدة فيها. تحقّق منه في مصدر يعتمده مقررك.",
    },
    draft: {
      instruction: "اجعل خاتمتي أوجز",
      kept: "أجاب الطلاب الذين ناموا سبع ساعات أو أكثر قبل الامتحان إجابة صحيحة عن عدد أكبر من أسئلة الاستذكار.",
      removed: "بشكل عام، يبدو أن هذه النتائج قد تشير ربما إلى أن النوم قد يكون مهمًا إلى حدّ ما.",
      added: "حسّن النوم قبل الامتحان الاستذكار.",
    },
  },
};
