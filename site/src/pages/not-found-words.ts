import type { NotFoundWords } from "../components/not-found/NotFound";
import type { SiteLocale } from "../locales";

/** Not found's words (docs/design/45-site-not-found.md §2). */
export const NOT_FOUND_WORDS: Record<SiteLocale, NotFoundWords> = {
  en: {
    heading: "There's no page at this address.",
    home: { label: "Go to Home", href: "/" },
    more: [
      { label: "Product", href: "/product" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  ar: {
    heading: "لا توجد صفحة على هذا العنوان.",
    home: { label: "اذهب إلى الصفحة الرئيسية", href: "/ar" },
    more: [
      { label: "المنتج", href: "/ar/product" },
      { label: "الأسعار", href: "/ar/pricing" },
    ],
  },
};

/** The page's title: its heading, without the full stop. */
export function notFoundTitle(locale: SiteLocale): string {
  return `${NOT_FOUND_WORDS[locale].heading.replace(/\.$/, "")} | Eulen`;
}
