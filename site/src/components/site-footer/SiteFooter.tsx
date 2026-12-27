import { keepPlace } from "../site-header/place";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { frame } from "motion";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import { pointerPoint, subscribePointer } from "../../../../src/components/eulen-character/pointer";
import "../../../../src/components/brand/brand.css";
import "../../../../src/styles/visually-hidden.css";
import "./site-footer.css";

export interface FooterLink {
  label: string;
  href: string;
  /** The link leaves the site (the app's sign-in): marked as such for every reader. */
  external?: boolean | undefined;
  /** The language of the label, where it is not the page's (the other language's own name). */
  lang?: string | undefined;
}

export interface FooterGroup {
  title: string;
  links: readonly FooterLink[];
}

export interface SiteFooterProps {
  groups: readonly FooterGroup[];
  /** The accessible name of the footer's navigation. */
  navLabel: string;
  /** Said after an external link's label, for those who cannot see its mark. */
  externalLabel: string;
  /** The line at the foot: the copyright, and anything that stands beside it. */
  legal: ReactNode;
}

/** The name, the same in every language (CLAUDE.md §1): never translated. */
const NAME = "Eulen";

/** The mark beside a link that leaves the site: a drawing, its meaning said in words beside it. */
const EXTERNAL_MARK = "↗";

/** How near the pointer must come, in CSS pixels from Eulen's middle, before Eulen wakes. */
const WAKE_DISTANCE = 260;

/**
 * Whether Eulen, at the end of the name, is awake: while the pointer is near it, or while the keyboard is
 * in the footer. Otherwise it sleeps.
 */
function useAwake(
  figure: RefObject<HTMLElement | null>,
  footer: RefObject<HTMLElement | null>,
): boolean {
  const [near, setNear] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const element = figure.current;
    if (element === null) return undefined;
    const check = () => {
      const point = pointerPoint();
      if (point === null) {
        setNear(false);
        return;
      }
      const box = element.getBoundingClientRect();
      const dx = point.x - (box.left + box.width / 2);
      const dy = point.y - (box.top + box.height / 2);
      setNear(Math.hypot(dx, dy) < WAKE_DISTANCE);
    };
    const stop = subscribePointer(() => frame.read(check));
    return stop;
  }, [figure]);

  useEffect(() => {
    const element = footer.current;
    if (element === null) return undefined;
    // Only the keyboard's focus wakes it: a click on a link is the pointer's, and the pointer has its own.
    // `:focus-visible` on the element that took focus: `:has()` would throw in the Firefox releases
    // before 121 that the app still supports.
    const enter = (event: FocusEvent) =>
      setFocused(event.target instanceof Element && event.target.matches(":focus-visible"));
    const leave = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (!(next instanceof Node && element.contains(next))) setFocused(false);
    };
    element.addEventListener("focusin", enter);
    element.addEventListener("focusout", leave);
    return () => {
      element.removeEventListener("focusin", enter);
      element.removeEventListener("focusout", leave);
    };
  }, [footer]);

  return near || focused;
}

/**
 * The site's footer (docs/design/39-site-hero-and-footer.md §3): a field of Royal Blue that closes every
 * page, its links in groups, and the name across its whole width with Eulen sitting at its end like a
 * full stop, asleep until the pointer or the keyboard comes near. The name and Eulen are a drawing, hidden from assistive
 * technology: the links and the line at the foot are the footer's content.
 */
export function SiteFooter({ groups, navLabel, externalLabel, legal }: SiteFooterProps) {
  const footer = useRef<HTMLElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const awake = useAwake(figure, footer);

  return (
    <footer className="site-footer" ref={footer}>
      <nav className="site-footer-nav" aria-label={navLabel}>
        {groups.map((group) => (
          <section className="site-footer-group" key={group.title}>
            <h2 className="site-footer-group-title">{group.title}</h2>
            <ul className="site-footer-links">
              {group.links.map((link) => (
                <li key={link.href}>
                  <a
                    className="site-footer-link"
                    href={link.href}
                    lang={link.lang}
                    onClick={link.lang === undefined ? undefined : keepPlace}
                  >
                    {link.label}
                    {link.external === true ? (
                      <span className="site-footer-external">
                        <span aria-hidden="true">{EXTERNAL_MARK}</span>
                        <span className="eulen-visually-hidden"> {externalLabel}</span>
                      </span>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <div className="site-footer-signature" aria-hidden="true" dir="ltr">
        <span className="site-footer-name" lang="en" translate="no">
          {NAME}
        </span>
        <div className="site-footer-perch" ref={figure}>
          <EulenCharacter state={awake ? "idle" : "sleeping"} className="site-footer-character" />
        </div>
      </div>
      <div className="site-footer-base">{legal}</div>
    </footer>
  );
}
