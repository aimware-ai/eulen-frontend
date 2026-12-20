import type { SiteLocale } from "../locales";
import type { SiteFooterProps } from "../components/site-footer/SiteFooter";
import { appLink } from "../app-links";

/*
 * The footer's words on the review pages: the links' working labels (docs/design/39-site-hero-and-footer.md
 * §5), in both languages.
 */

type FooterWords = Pick<SiteFooterProps, "groups" | "navLabel" | "externalLabel" | "legal">;

/** The footer's words in a language; `otherLanguage` is this page's address in the other language. */
export function footerWords(locale: SiteLocale, otherLanguage: string): FooterWords {
  if (locale === "ar") {
    return {
      navLabel: "الموقع",
      externalLabel: "(يفتح التطبيق)",
      groups: [
        {
          title: "Eulen",
          links: [
            { label: "المنتج", href: "/ar/product" },
            { label: "الأسعار", href: "/ar/pricing" },
            { label: "المؤسسات", href: "/ar/institutions" },
          ],
        },
        {
          title: "الشركة",
          links: [
            { label: "من نحن", href: "/ar/about" },
            { label: "تواصل معنا", href: "/ar/about#contact" },
          ],
        },
        {
          title: "الثقة",
          links: [
            { label: "الخصوصية والأمان", href: "/ar/privacy-and-security" },
            { label: "سياسة الخصوصية", href: "/ar/privacy" },
            { label: "الشروط", href: "/ar/terms" },
          ],
        },
        {
          title: "اللغة",
          links: [
            { label: "English", href: otherLanguage, lang: "en" },
            { label: "تسجيل الدخول", href: appLink("/sign-in", locale), external: true },
          ],
        },
      ],
      // The app's own Arabic formatting (src/lib/i18n/locales.ts): Arabic-Indic digits.
      legal: `© ${new Intl.NumberFormat("ar-u-nu-arab", { useGrouping: false }).format(2026)} Aimware Labs`,
    };
  }
  return {
    navLabel: "Site",
    externalLabel: "(opens the app)",
    groups: [
      {
        title: "Eulen",
        links: [
          { label: "Product", href: "/product" },
          { label: "Pricing", href: "/pricing" },
          { label: "Institutions", href: "/institutions" },
        ],
      },
      {
        title: "Company",
        links: [
          { label: "About", href: "/about" },
          { label: "Contact", href: "/about#contact" },
        ],
      },
      {
        title: "Trust",
        links: [
          { label: "Privacy and security", href: "/privacy-and-security" },
          { label: "Privacy policy", href: "/privacy" },
          { label: "Terms", href: "/terms" },
        ],
      },
      {
        title: "Language",
        links: [
          { label: "العربية", href: otherLanguage, lang: "ar" },
          { label: "Sign in", href: appLink("/sign-in", locale), external: true },
        ],
      },
    ],
    legal: "© 2026 Aimware Labs",
  };
}
