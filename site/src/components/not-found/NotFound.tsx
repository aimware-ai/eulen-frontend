import { useId } from "react";
import { Action } from "../action/Action";
import "./not-found.css";

/** A place the page leads on to. */
export interface NotFoundLink {
  label: string;
  href: string;
}

export interface NotFoundWords {
  /** The one sentence: the address has no page. */
  heading: string;
  /** The way on first: Home, the page's one emphasized action. */
  home: NotFoundLink;
  /** Then the pages most looked for (Product, Pricing). */
  more: readonly NotFoundLink[];
}

/**
 * What an address the site does not have shows (docs/design/45-site-not-found.md; wireframe sheet 09):
 * it says plainly that there is no page here and offers the way on, Home first, then the two pages most
 * looked for. The page around it keeps the full header and footer, so every other page is one step away.
 */
export function NotFound({ words }: { words: NotFoundWords }) {
  const heading = useId();
  return (
    <section className="not-found" aria-labelledby={heading}>
      <h1 id={heading} className="not-found-heading">
        {words.heading}
      </h1>
      <div className="not-found-ways">
        <Action variant="primary" href={words.home.href}>
          {words.home.label}
        </Action>
        {words.more.map((link) => (
          <Action key={link.href} variant="outline" href={link.href}>
            {link.label}
          </Action>
        ))}
      </div>
    </section>
  );
}
