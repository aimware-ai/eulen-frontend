import type { LegalRow, LegalWords } from "../components/legal/LegalText";
import type { SiteLocale } from "../locales";
import { PRIVACY_EMAIL } from "./privacy-words";

/*
 * What the Privacy Policy and the Terms share (docs/design/54-site-legal-texts.md). In both, "we" is the
 * company and "Eulen" is the service. The founders approved both on 2026-12-26.
 */

/** What a text says of its other versions, above it (docs/design/54-site-legal-texts.md §9). */
export const VERSION_WORDS: Record<
  SiteLocale,
  Record<"coming" | "earlier" | "notYet" | "replaced" | "read" | "inForce", string>
> = {
  en: {
    coming: "A new version takes effect on {date}.",
    earlier: "This version replaced that of {date}.",
    notYet: "This version takes effect on {date}. Until then, another version applies.",
    replaced: "This version, of {date}, no longer applies.",
    read: "Read that version",
    inForce: "Read the version in force",
  },
  ar: {
    coming: "تسري نسخة جديدة من {date}.",
    earlier: "حلّت هذه النسخة محل نسخة {date}.",
    notYet: "تسري هذه النسخة من {date}. وحتى ذلك اليوم تسري نسخة أخرى.",
    replaced: "لم تعد هذه النسخة، المؤرخة في {date}، سارية.",
    read: "اقرأ تلك النسخة",
    inForce: "اقرأ النسخة السارية",
  },
};

/** The company's registered details, as the founders gave them on 2026-12-25. */
export const COMPANY: Record<SiteLocale, readonly LegalRow[]> = {
  en: [
    { term: "Legal name", text: "Masar Al-Hadaf for Software (مسار الهدف للبرمجيات)" },
    { term: "Registration number", text: "84584" },
    {
      term: "Address",
      text: "Apartment 7, Floor 5, Building 1, Tla' Al-Ali-17, Tla' Al-Ali, Amman, Jordan",
    },
  ],
  ar: [
    { term: "الاسم القانوني", text: "مسار الهدف للبرمجيات" },
    { term: "رقم التسجيل", text: "٨٤٥٨٤" },
    { term: "العنوان", text: "الأردن، عمّان، تلاع العلي، تلاع العلي-١٧، بناية ١، طابق ٥، شقة ٧" },
  ],
};

const address = (email: string) => ({ label: email, href: `mailto:${email}` });

const ADDRESSES = {
  email: address(PRIVACY_EMAIL),
  support: address("support@eulen.ai"),
  institutions: address("institutions@eulen.ai"),
};

/** Each language's furniture: everything but a document's own title, lead and sections. */
export const LEGAL_FRAME: Record<
  SiteLocale,
  Pick<LegalWords, "version" | "governs" | "contents" | "law" | "section" | "links">
> = {
  en: {
    version: "Version of {date}",
    governs: "Written in Arabic and English. If the two differ, the Arabic text prevails.",
    contents: "Contents",
    law: "In the law",
    section: "section {number}",
    links: {
      ...ADDRESSES,
      plain: { label: "Privacy and security", href: "/privacy-and-security" },
      privacy: { label: "Privacy Policy", href: "/privacy" },
      terms: { label: "Terms", href: "/terms" },
    },
  },
  ar: {
    version: "نسخة {date}",
    governs: "كُتب هذا النص بالعربية والإنجليزية. وإن اختلف النصان، فالمعتمد هو النص العربي.",
    contents: "المحتويات",
    law: "في القانون",
    section: "القسم {number}",
    links: {
      ...ADDRESSES,
      plain: { label: "الخصوصية والأمان", href: "/ar/privacy-and-security" },
      privacy: { label: "سياسة الخصوصية", href: "/ar/privacy" },
      terms: { label: "الشروط", href: "/ar/terms" },
    },
  },
};
