import type { SiteLocale } from "../locales";
import type { MomentsWords } from "../components/moments/Moments";

/**
 * Moments' words (docs/design/40-site-moments.md), working copy for the founders' review. The header's
 * panel names the moments by these same titles, so every review page that draws the header reads them.
 */
export const MOMENTS_WORDS: Record<SiteLocale, MomentsWords> = {
  en: {
    heading: "For the hours you study alone",
    lead: "Every student knows these moments. I'll keep you company through each of them, at any hour of the night.",
    exam: {
      title: "The night before an exam",
      text: "Turn your own slides into cards, and practise until the answers come without looking.",
      label: "Flashcards from your lecture",
    },
    passage: {
      title: "A passage that won't make sense",
      text: "I find the exact line in your reading and explain it plainly, with the page right beside it.",
      label: "Your library, cited by page",
    },
    assignment: {
      title: "An assignment due tomorrow",
      text: "Share your draft and get honest notes on its structure and sources. The writing stays yours.",
      label: "Notes on your own draft",
    },
    unasked: {
      title: "A question you'd rather not ask out loud",
      text: "Nothing is too small to ask. Ask it the way you'd say it to yourself, at whatever hour it comes to you.",
      label: "Any hour, without judgment",
    },
    courses: {
      title: "Five courses, one week",
      text: "Search everything you've saved across your courses, and see where they meet.",
      label: "One search across your library",
    },
  },
  ar: {
    heading: "للساعات التي تذاكر فيها وحدك",
    lead: "كل طالب يعرف هذه اللحظات، وأنا أرافقك في كل واحدة منها، في أي ساعة من الليل.",
    exam: {
      title: "الليلة التي تسبق الامتحان",
      text: "حوّل شرائحك إلى بطاقات، وتمرّن حتى تأتيك الإجابات دون أن تنظر.",
      label: "بطاقات من محاضرتك",
    },
    passage: {
      title: "فقرة تستعصي على الفهم",
      text: "أجد السطر نفسه في قراءتك وأشرحه ببساطة، والصفحة إلى جانبه.",
      label: "مكتبتك، مع رقم الصفحة",
    },
    assignment: {
      title: "واجب موعد تسليمه غدًا",
      text: "شارك مسودتك واحصل على ملاحظات صادقة عن بنيتها ومصادرها، وتبقى الكتابة لك.",
      label: "ملاحظات على مسودتك",
    },
    unasked: {
      title: "سؤال تفضّل ألّا تطرحه بصوت عالٍ",
      text: "لا سؤال أصغر من أن يُطرح. اسأله كما تقوله لنفسك، في أي ساعة يخطر لك.",
      label: "في أي ساعة، بلا أحكام",
    },
    courses: {
      title: "خمسة مقررات في أسبوع واحد",
      text: "ابحث في كل ما حفظته عبر مقرراتك، واكتشف أين تلتقي.",
      label: "بحث واحد في مكتبتك كلها",
    },
  },
};
