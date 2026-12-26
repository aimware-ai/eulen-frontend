import { useParams } from "@tanstack/react-router";
import { appLink } from "../app-links";
import { Closing } from "../components/home/Sections";
import { Product } from "../components/product/Product";
import { SiteFooter } from "../components/site-footer/SiteFooter";
import { SiteHeader } from "../components/site-header/SiteHeader";
import { localeOf, type SiteLocale } from "../locales";
import { footerWords } from "./footer-words";
import { headerWords } from "./header-words";
import { HOME_WORDS } from "./home-words";
import { MOMENTS_WORDS } from "./moments-words";
import { PRODUCT_MESSAGES, PRODUCT_WORDS } from "./product-words";
import "./review.css";

/*
 * The review of Product (development server only; routes/{-$locale}/preview_.product.tsx;
 * docs/design/52-site-product.md), drawn as it will be: the full header and footer around it, the site's
 * closing band at its end, and which plans include each part read from the backend the development
 * server points at (`VITE_API_URL`). Home and Pricing are review pages until they have their own.
 */

const HOME: Record<SiteLocale, string> = { en: "/preview", ar: "/ar/preview" };
const HERE: Record<SiteLocale, string> = { en: "/preview/product", ar: "/ar/preview/product" };
const PRICING: Record<SiteLocale, string> = { en: "/preview/pricing", ar: "/ar/preview/pricing" };

export function ProductReview() {
  const params = useParams({ strict: false });
  const locale = localeOf(params.locale) ?? "en";
  const other: SiteLocale = locale === "en" ? "ar" : "en";
  const signUp = appLink("/sign-up", locale);
  return (
    <div className="review">
      <SiteHeader
        locale={locale}
        words={headerWords(locale, HOME[locale], MOMENTS_WORDS[locale])}
        home={HOME[locale]}
        main="main"
      />
      <main id="main" tabIndex={-1}>
        <Product
          locale={locale}
          words={PRODUCT_WORDS[locale]}
          messages={PRODUCT_MESSAGES[locale]}
          apiOrigin={import.meta.env.VITE_API_URL}
          links={{ signUp, pricing: PRICING[locale] }}
          closing={
            <div className="home-morning product-closing">
              <Closing
                words={HOME_WORDS[locale].closing}
                links={{ signUp, signIn: appLink("/sign-in", locale) }}
              />
            </div>
          }
        />
      </main>
      <SiteFooter {...footerWords(locale, HERE[other])} />
    </div>
  );
}
