// First, so the page has every style from the start, in this order.
// oxlint-disable-next-line import/no-unassigned-import -- a list of stylesheets, which are imported the same way.
import "./styles";
import type { SiteLocale } from "../../locales";
import type { SiteFooterProps } from "../site-footer/SiteFooter";
import { Hero } from "./Hero";
import {
  Bed,
  Council,
  Draft,
  Groups,
  Library,
  Memory,
  No,
  Plans,
  Quiz,
  Research,
  Show,
  SiteFooter,
  Think,
  Watch,
} from "./scenes";
import { useTabbed } from "./tabbed";
import { TopBar } from "./TopBar";
import { VisitProvider } from "./visit";
import type { StillUpWords } from "./words";

export interface HomeLinks {
  /** This page, and this page in the other language. */
  home: string;
  language: string;
  product: string;
  institutions: string;
  pricing: string;
}

/** Home, "Still up?": see still-up.css for the idea it is built on. */
export function StillUp({
  locale,
  words,
  links,
  foot,
}: {
  locale: SiteLocale;
  words: StillUpWords;
  links: HomeLinks;
  /** The same object for as long as the page is open (later.tsx). */
  foot: SiteFooterProps;
}) {
  const { start } = words.header;
  useTabbed();
  return (
    <VisitProvider>
      <div className="up">
        <TopBar locale={locale} words={words.header} links={links} />
        <main id="main" tabIndex={-1}>
          <Hero locale={locale} words={{ ...words.hero, start }} tour="#show" />
          <Show locale={locale} words={words.show} />
          <Draft locale={locale} words={words.draft} />
          <Think locale={locale} words={words.think} />
          <Research locale={locale} words={words.research} />
          <Library locale={locale} words={words.library} />
          <Groups locale={locale} words={words.groups} />
          <Quiz locale={locale} words={words.quiz} />
          <Council locale={locale} words={words.council} />
          <Watch locale={locale} words={words.watch} />
          <Plans locale={locale} words={words.plans} compare={links.pricing} />
          <Memory locale={locale} words={words.memory} />
          <No locale={locale} words={words.no} start={start} />
          <Bed locale={locale} words={words.bed} start={start} />
        </main>
        <SiteFooter {...foot} />
      </div>
    </VisitProvider>
  );
}
