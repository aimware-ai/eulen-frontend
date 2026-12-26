import { appLink } from "../app-links";
import { Product } from "../components/product/Product";
import { localePath } from "../locales";
import { PRODUCT_MESSAGES, PRODUCT_WORDS } from "./product-words";
import { SiteClosing, SitePage, useSiteLocale } from "./SitePage";

/**
 * Product (docs/design/52-site-product.md); which plans include each part is read from the backend
 * (`VITE_API_URL`).
 */
export function ProductPage() {
  const locale = useSiteLocale();
  return (
    <SitePage>
      <Product
        locale={locale}
        words={PRODUCT_WORDS[locale]}
        messages={PRODUCT_MESSAGES[locale]}
        apiOrigin={import.meta.env.VITE_API_URL}
        links={{ signUp: appLink("/sign-up", locale), pricing: localePath(locale, "/pricing") }}
        closing={<SiteClosing locale={locale} className="product-closing" />}
      />
    </SitePage>
  );
}
