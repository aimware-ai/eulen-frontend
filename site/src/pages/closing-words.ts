import type { ClosingWords } from "../components/home/words";
import type { SiteLocale } from "../locales";

/** The closing invitation's words. The Arabic is written on its own, not translated line by line. */
export const CLOSING_WORDS: Record<SiteLocale, ClosingWords> = {
  en: {
    heading: "Whatever the hour, you're not studying alone",
    text: "I'm here at any hour, for any question about your course.",
    primary: "Start free",
    secondary: "Sign in",
  },
  ar: {
    heading: "في أي ساعة، لست تذاكر وحدك",
    text: "أنا هنا في أي ساعة، لأي سؤال في مقررك.",
    primary: "ابدأ مجانًا",
    secondary: "تسجيل الدخول",
  },
};
