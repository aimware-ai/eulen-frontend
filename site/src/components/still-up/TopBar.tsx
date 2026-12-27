import { keepPlace } from "../site-header/place";
import { useEffect, useRef, useState } from "react";
import { EulenMark, EulenWordmark } from "../../../../src/components/brand";
import { appLink } from "../../app-links";
import { SITE_LOCALES, type SiteLocale } from "../../locales";
import { PauseOwl } from "./PauseControls";
import { ASKING, START, useSeen } from "./StartFree";
import type { StillUpWords } from "./words";
import "./top-bar.css";

/**
 * The page's header, on the hero's blue. Once it scrolls away Eulen comes along in the corner, with the way
 * in beside it for as long as the page has no other in view. On a small screen, where it would lie over
 * them, it also makes room for the parts that ask the visitor for something (top-bar.css).
 */
export function TopBar({
  locale,
  words,
  pause,
  links,
}: {
  locale: SiteLocale;
  words: StillUpWords["header"];
  pause: StillUpWords["pause"];
  links: { home: string; institutions: string; language: string };
}) {
  const bar = useRef<HTMLElement>(null);
  const [away, setAway] = useState(false);
  const startSeen = useSeen(START);
  const asking = useSeen(ASKING);
  const other: SiteLocale = locale === "en" ? "ar" : "en";

  useEffect(() => {
    const header = bar.current;
    if (header === null) return undefined;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setAway(!entry.isIntersecting);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <header ref={bar} className="up-bar">
      <a className="up-bar-skip" href="#main">
        {words.skip}
      </a>
      <a className="up-bar-home up-logo" href={links.home} aria-label={words.home}>
        <EulenMark />
        <EulenWordmark />
      </a>
      <nav className="up-bar-links" aria-label={words.menu}>
        <a className="up-bar-link up-bar-wide" href="#plans">
          {words.links.plans}
        </a>
        <a className="up-bar-link up-bar-wide" href="#questions">
          {words.links.questions}
        </a>
        <a className="up-bar-link up-bar-wide" href={links.institutions}>
          {words.links.institutions}
        </a>
        <a
          className="up-bar-link"
          href={links.language}
          lang={SITE_LOCALES[other].lang}
          dir={SITE_LOCALES[other].dir}
          onClick={keepPlace}
        >
          {words.language}
        </a>
        <a className="up-bar-link" href={appLink("/sign-in", locale)}>
          {words.signIn}
        </a>
      </nav>
      <div className="up-along" hidden={!away}>
        <PauseOwl words={pause} />
        <a
          className="up-along-start"
          href={appLink("/sign-up", locale)}
          data-out={startSeen ? "" : undefined}
          data-asking-seen={asking ? "" : undefined}
        >
          {words.start}
        </a>
      </div>
    </header>
  );
}
