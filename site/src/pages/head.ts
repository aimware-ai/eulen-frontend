import { DAY_IN_FORCE, dayOf, type LegalDay, type LegalPath, versionPath } from "../legal-days";
import { localePath, type SiteLocale, type SitePath } from "../locales";
import { longDate } from "./long-date";

/** Where the site is served: a page's language links are whole addresses. */
const ORIGIN = "https://eulen.ai";

/** Each page's title, as a tab and a search result show it, and its description. */
const HEADS: Record<SitePath, Record<SiteLocale, { title: string; description: string }>> = {
  "/": {
    en: {
      title: "Eulen: still up when you are",
      description:
        "Bring Eulen the reading, the draft or the question. It explains plainly and shows you the line each answer came from.",
    },
    ar: {
      title: "Eulen: سهران طول ما إنت سهران",
      description:
        "هات لـ Eulen المادة أو المسودة أو السؤال. بيشرحلك ببساطة، وبيورجيك السطر اللي إجت منه كل إجابة.",
    },
  },
  "/product": {
    en: {
      title: "Product | Eulen",
      description:
        "Everything Eulen can do for you, part by part, from chat and the Reader to flashcards, Writer and study groups, with the plans that include each.",
    },
    ar: {
      title: "المنتج | Eulen",
      description:
        "كل ما يقدّمه لك Eulen، جزءًا جزءًا: من المحادثة والقارئ إلى البطاقات والكاتب ومجموعات الدراسة، مع الخطط التي تشمل كلًّا منها.",
    },
  },
  "/pricing": {
    en: {
      title: "Pricing | Eulen",
      description:
        "Start free with Idle, and compare what Plus, Pro and Max add when you need more.",
    },
    ar: {
      title: "الأسعار | Eulen",
      description: "ابدأ مجانًا مع Idle، وقارن ما تضيفه Plus وPro وMax حين تحتاج إلى المزيد.",
    },
  },
  "/institutions": {
    en: {
      title: "Institutions | Eulen",
      description:
        "Give your students a seat on Eulen: what a seat includes, how it starts, and how to write to us.",
    },
    ar: {
      title: "المؤسسات | Eulen",
      description: "امنح طلابك مقاعد في Eulen: ما يشمله المقعد، وكيف تبدأ، وكيف تكتب إلينا.",
    },
  },
  "/about": {
    en: {
      title: "About | Eulen",
      description: "Who makes Eulen, why, what we hold to, and how to reach us.",
    },
    ar: {
      title: "من نحن | Eulen",
      description: "من يصنع Eulen، ولماذا، وما نلتزم به، وكيف تصل إلينا.",
    },
  },
  "/privacy-and-security": {
    en: {
      title: "Privacy and security | Eulen",
      description: "What Eulen holds about you, why, who sees it, and what you can ask for.",
    },
    ar: {
      title: "الخصوصية والأمان | Eulen",
      description: "ما يحتفظ به Eulen عنك، ولماذا، ومن يراه، وما يمكنك أن تطلبه.",
    },
  },
  "/privacy": {
    en: {
      title: "Privacy Policy | Eulen",
      description: "The Privacy Policy that applies when you use Eulen.",
    },
    ar: {
      title: "سياسة الخصوصية | Eulen",
      description: "سياسة الخصوصية التي تسري عند استخدامك Eulen.",
    },
  },
  "/terms": {
    en: { title: "Terms | Eulen", description: "The Terms that apply when you use Eulen." },
    ar: { title: "الشروط | Eulen", description: "الشروط التي تسري عند استخدامك Eulen." },
  },
};

/** A page's head: its title and description, its one address, and the same page in each language. */
export function pageHead(path: SitePath, locale: SiteLocale) {
  const { title, description } = HEADS[path][locale];
  const address = (language: SiteLocale) => new URL(localePath(language, path), ORIGIN).href;
  return {
    meta: [{ title }, { name: "description", content: description }],
    links: [
      { rel: "canonical", href: address(locale) },
      { rel: "alternate", hrefLang: "en", href: address("en") },
      { rel: "alternate", hrefLang: "ar", href: address("ar") },
      { rel: "alternate", hrefLang: "x-default", href: address("en") },
    ],
  };
}

/**
 * The head of one version of a legal text. Search engines are kept to the version in force: an earlier or a
 * coming one, found on its own, would be taken for it.
 */
export function versionHead(path: LegalPath, day: LegalDay, locale: SiteLocale) {
  const { title, description } = HEADS[path][locale];
  const address = day === DAY_IN_FORCE ? path : versionPath(path, day);
  return {
    meta: [
      { title: title.replace(" | ", ` (${longDate(locale, dayOf(day))}) | `) },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "canonical", href: new URL(localePath(locale, address), ORIGIN).href }],
  };
}
