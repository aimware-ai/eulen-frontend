import { type Ground, groundUnder } from "../site-header/ground";
import { keepPlace } from "../site-header/place";
import { type RefObject, useEffect, useRef, useState } from "react";
import { EulenMark, EulenWordmark } from "../../../../src/components/brand";
import { appLink } from "../../app-links";
import { SITE_LOCALES, type SiteLocale } from "../../locales";
import { ASKING, START, useSeen } from "./StartFree";
import type { StillUpWords } from "./words";

/** How often, at most, the corner looks at what it is over while the page moves, in milliseconds. */
const LOOK_MS = 90;

/** What an element fixed to the screen is over, looked at again as the page moves under it. */
function useGround(part: RefObject<HTMLElement | null>, shown: boolean): Ground | null {
  const [ground, setGround] = useState<Ground | null>(null);
  useEffect(() => {
    if (!shown) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      timer = undefined;
      const next = part.current === null ? null : groundUnder(part.current);
      if (next !== null) {
        setGround((now) => (now?.color === next.color && now.dark === next.dark ? now : next));
      }
    };
    const moved = () => {
      timer ??= setTimeout(look, LOOK_MS);
    };
    moved();
    window.addEventListener("scroll", moved, { passive: true });
    window.addEventListener("resize", moved);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", moved);
      window.removeEventListener("resize", moved);
    };
  }, [part, shown]);
  return ground;
}

/**
 * The page's header, on the hero's blue. Once it scrolls away Eulen comes along in the corner with the way
 * in, for as long as the page has no other in view, on the color of whatever it is over. On a small screen, where it would lie over
 * them, it also makes room for the parts that ask the visitor for something (top-bar.css).
 */
export function TopBar({
  locale,
  words,
  links,
}: {
  locale: SiteLocale;
  words: StillUpWords["header"];
  links: { home: string; product: string; institutions: string; language: string };
}) {
  const bar = useRef<HTMLElement>(null);
  const [away, setAway] = useState(false);
  const startSeen = useSeen(START);
  const asking = useSeen(ASKING);
  const along = useRef<HTMLAnchorElement>(null);
  const ground = useGround(along, away);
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
        <a className="up-bar-link up-bar-wide" href={links.product}>
          {words.links.product}
        </a>
        <a className="up-bar-link up-bar-plans" href="#plans">
          {words.links.pricing}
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
      <a
        ref={along}
        className="up-along"
        href={appLink("/sign-up", locale)}
        hidden={!away}
        style={ground === null ? undefined : { backgroundColor: ground.color }}
        data-on={ground?.dark === false ? "light" : undefined}
        data-out={startSeen ? "" : undefined}
        data-asking-seen={asking ? "" : undefined}
      >
        <EulenMark />
        {words.start}
      </a>
    </header>
  );
}
