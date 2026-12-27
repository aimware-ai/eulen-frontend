// First, so every scene's own stylesheet comes after it and has the last word.
import "./still-up.css";
import { useState } from "react";
import type { SiteLocale } from "../../locales";
import { Bed } from "./Bed";
import { Council } from "./Council";
import { Draft } from "./Draft";
import { Foot, type FootWords } from "./Foot";
import { Hero } from "./Hero";
import { Memory } from "./Memory";
import { No } from "./No";
import { Plans } from "./Plans";
import { Quiz } from "./Quiz";
import { Show } from "./Show";
import { TopBar } from "./TopBar";
import { VisitProvider } from "./visit";
import { Watch } from "./Watch";
import { WORDS } from "./words";

export interface HomeLinks {
  /** This page, and this page in the other language. */
  home: string;
  language: string;
  institutions: string;
  pricing: string;
}

/** Home, "Still up?": see still-up.css for the idea it is built on. */
export function StillUp({
  locale,
  links,
  foot,
}: {
  locale: SiteLocale;
  links: HomeLinks;
  foot: FootWords;
}) {
  const words = WORDS[locale];
  const { start } = words.header;
  /** The last scene's light, which the site's links under it go dark with. */
  const [dark, setDark] = useState(false);
  return (
    <VisitProvider>
      <div className="up" data-dark={dark ? "" : undefined}>
        <TopBar locale={locale} words={words.header} pause={words.pause} links={links} />
        <main id="main" tabIndex={-1}>
          <Hero locale={locale} words={{ ...words.hero, start, pause: words.pause }} tour="#show" />
          <Show locale={locale} words={words.show} />
          <Draft locale={locale} words={words.draft} />
          <Quiz locale={locale} words={words.quiz} />
          <Council locale={locale} words={words.council} />
          <Watch locale={locale} words={words.watch} />
          <Memory locale={locale} words={words.memory} />
          <No locale={locale} words={words.no} start={start} />
          <Plans locale={locale} words={words.plans} compare={links.pricing} />
          <Bed locale={locale} words={words.bed} start={start} dark={dark} onDark={setDark} />
        </main>
        <Foot words={foot} dark={dark} />
      </div>
    </VisitProvider>
  );
}
