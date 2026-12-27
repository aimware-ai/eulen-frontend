import type { SiteLocale } from "../locales";
import type { HeaderWords } from "../components/site-header/words";
import { appLink } from "../app-links";

/*
 * The header's words (docs/design/44-site-header.md §4). Each
 * chapter's line says what the student does with that part of Eulen as the app itself says it: Tasks'
 * "Hand off work that keeps going", Writer's "nothing changes until you accept them", Settings' memory
 * "Change or forget anything here", a study group's shared conversations (24-study-groups.md §1), a
 * course's exams sent to the calendar (46-courses.md). Product's chapters give each the same line
 * (product-words.ts).
 */

/** An address on the site in a language: English at the root, Arabic under `/ar`. */
function page(locale: SiteLocale, path: string): string {
  return locale === "ar" ? `/ar${path}` : path;
}

/** The header's words in a language. */
export function headerWords(locale: SiteLocale): HeaderWords {
  const p = (path: string) => page(locale, path);
  if (locale === "ar") {
    return {
      skip: "انتقل إلى المحتوى",
      navLabel: "التنقل الرئيسي",
      home: "Eulen",
      product: "المنتج",
      pricing: { label: "الأسعار", href: p("/pricing") },
      institutions: { label: "المؤسسات", href: p("/institutions") },
      about: { label: "من نحن", href: p("/about") },
      language: { label: "English", lang: "en" },
      signIn: { label: "تسجيل الدخول", href: appLink("/sign-in", locale) },
      startFree: { label: "ابدأ مجانًا", href: appLink("/sign-up", locale) },
      menu: "القائمة",
      close: "إغلاق القائمة",
      panel: {
        groups: [
          {
            title: "اسأل وافهم",
            chapters: [
              {
                label: "المحادثة",
                text: "اسأل عن أي شيء، وتحقّق من المصادر وراء كل إجابة.",
                href: p("/product#chat"),
              },
              {
                label: "المكتبة والقارئ",
                text: "ملفات مقرراتك في مكان واحد، تقرؤها وأنا إلى جانبك.",
                href: p("/product#library"),
              },
            ],
          },
          {
            title: "اكتب وتمرّن",
            chapters: [
              {
                label: "الكاتب",
                text: "اكتب مقالاتك وتقاريرك، ولا يتغيّر شيء حتى تقبله.",
                href: p("/product#writer"),
              },
              {
                label: "البطاقات والاختبارات",
                text: "أنشئ بطاقات أو اختبارًا من موادك، وتمرّن عليها.",
                href: p("/product#flashcards"),
              },
            ],
          },
          {
            title: "مع الوقت، ومعًا",
            chapters: [
              {
                label: "المقررات والامتحانات",
                text: "كل مقرر في مكان واحد، وكل امتحان في تقويمك.",
                href: p("/product#courses"),
              },
              {
                label: "لوحة المتابعة والذاكرة",
                text: "دراستك في مكان واحد، وما أتذكّره عنك، تعدّله متى شئت.",
                href: p("/product#dashboard"),
              },
              {
                label: "المهام",
                text: "سلّم عملًا يستمر وأنت بعيد، ويضع ما يجده في محادثة.",
                href: p("/product#tasks"),
              },
              {
                label: "مجموعات الدراسة",
                text: "شارك محادثاتك مع زملائك، وادرسوا من المصادر نفسها.",
                href: p("/product#groups"),
              },
            ],
          },
        ],
        onward: [
          { label: "المنتج كاملًا", href: p("/product") },
          { label: "وفي Eulen أيضًا", href: p("/product#also") },
          { label: "الخصوصية والأمان", href: p("/privacy-and-security") },
        ],
        compare: { label: "قارن الخطط", href: p("/pricing#compare") },
      },
    };
  }
  return {
    skip: "Skip to content",
    navLabel: "Main",
    home: "Eulen",
    product: "Product",
    pricing: { label: "Pricing", href: p("/pricing") },
    institutions: { label: "Institutions", href: p("/institutions") },
    about: { label: "About", href: p("/about") },
    language: { label: "العربية", lang: "ar" },
    signIn: { label: "Sign in", href: appLink("/sign-in", locale) },
    startFree: { label: "Start free", href: appLink("/sign-up", locale) },
    menu: "Menu",
    close: "Close the menu",
    panel: {
      groups: [
        {
          title: "Ask and understand",
          chapters: [
            {
              label: "Chat",
              text: "Ask anything, and check the sources behind each answer.",
              href: p("/product#chat"),
            },
            {
              label: "Library and Reader",
              text: "Your course files in one place, read with me beside you.",
              href: p("/product#library"),
            },
          ],
        },
        {
          title: "Write and practise",
          chapters: [
            {
              label: "Writer",
              text: "Write essays and reports. Nothing changes until you accept it.",
              href: p("/product#writer"),
            },
            {
              label: "Flashcards and quizzes",
              text: "Make cards or a quiz from your material, and practise.",
              href: p("/product#flashcards"),
            },
          ],
        },
        {
          title: "Over time, and together",
          chapters: [
            {
              label: "Courses and exams",
              text: "Each course in one place, and every exam on your calendar.",
              href: p("/product#courses"),
            },
            {
              label: "Dashboard and memory",
              text: "Your studying in one place, and what I remember, yours to change.",
              href: p("/product#dashboard"),
            },
            {
              label: "Tasks",
              text: "Hand off work that keeps going while you're away.",
              href: p("/product#tasks"),
            },
            {
              label: "Study groups",
              text: "Share conversations with classmates, and study from the same sources.",
              href: p("/product#groups"),
            },
          ],
        },
      ],
      onward: [
        { label: "All of Product", href: p("/product") },
        { label: "Also in Eulen", href: p("/product#also") },
        { label: "Privacy and security", href: p("/privacy-and-security") },
      ],
      compare: { label: "Compare plans", href: p("/pricing#compare") },
    },
  };
}
