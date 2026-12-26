import { useParams } from "@tanstack/react-router";
import type { FootWords } from "../components/still-up/Foot";
import { StillUp } from "../components/still-up/StillUp";
import { localeOf } from "../locales";
import { footerWords } from "./footer-words";

/** The pages that have a review of their own. */
const REVIEWED: readonly string[] = ["/pricing", "/institutions", "/about"];

/**
 * The footer's links, for the review: to a page's own review, or, while it has none, to the page that an
 * address with no page will show. The app's links and the other language's stay as they are.
 */
function inReview(words: FootWords, root: string): FootWords {
  const reviewOf = (href: string) => {
    const page = href.slice(root.length);
    return `${root}/preview${REVIEWED.includes(page.replace(/#.*/, "")) ? page : "/not-found"}`;
  };
  return {
    ...words,
    groups: words.groups.map((group) => ({
      ...group,
      links: group.links.map((link) =>
        link.external === true || link.lang !== undefined
          ? link
          : { ...link, href: reviewOf(link.href) },
      ),
    })),
  };
}

/** The new Home, for the founders to review (development server only; routes/{-$locale}/preview_.home.tsx). */
export function HomeReview() {
  const params = useParams({ strict: false });
  const locale = localeOf(params.locale) ?? "en";
  const [root, other] = locale === "ar" ? ["/ar", ""] : ["", "/ar"];
  const language = `${other}/preview/home`;
  return (
    <StillUp
      locale={locale}
      links={{
        home: `${root}/preview/home`,
        language,
        institutions: `${root}/preview/institutions`,
        pricing: `${root}/preview/pricing`,
      }}
      foot={inReview(footerWords(locale, language), root)}
    />
  );
}
