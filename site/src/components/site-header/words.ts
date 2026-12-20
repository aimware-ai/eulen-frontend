/**
 * The words of the site's header (docs/design/38-site-structure.md §3), one object per language, given
 * by the page that draws it with every address already in that language.
 */

export interface HeaderLink {
  label: string;
  href: string;
}

/** One of the Product page's chapters, as Product's panel lists it. */
export interface HeaderChapter extends HeaderLink {
  /** What the student does with it, in one line. Left out in the narrow menu. */
  text: string;
}

export interface HeaderGroup {
  title: string;
  chapters: readonly HeaderChapter[];
}

export interface HeaderWords {
  /** The skip link, first on the page. */
  skip: string;
  /** The bar's navigation, named apart from the footer's. */
  navLabel: string;
  /** The name the brand's link is read by: the name itself, so speaking it reaches the link. */
  home: string;
  product: string;
  pricing: HeaderLink;
  institutions: HeaderLink;
  /** In the narrow menu only: the wide bar leaves it to the footer. */
  about: HeaderLink;
  /** The other language, named in itself; its link is to this same page in it. */
  language: { label: string; lang: string };
  signIn: HeaderLink;
  startFree: HeaderLink;
  menu: string;
  close: string;
  panel: {
    /** The three groups of the Product page's chapters, by what the student does. */
    groups: readonly [HeaderGroup, HeaderGroup, HeaderGroup];
    momentsTitle: string;
    /** Home's moments, each to its place on Home, in Home's order. */
    moments: readonly HeaderLink[];
    featuredTitle: string;
    /** A still of Home's demonstration, and the link to it. */
    featured: HeaderLink & { image: string };
    /** All of Product, Also in Eulen, Privacy and security; then Compare plans, at the row's end. */
    onward: readonly HeaderLink[];
    compare: HeaderLink;
  };
}
