import { type ReactNode, useRef } from "react";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import { ContourField } from "../contour-field/ContourField";
import "./site-hero.css";

export interface SiteHeroProps {
  /** The hero's own words and actions: its heading, its sentence and the way in. */
  children: ReactNode;
  /** The id of the heading that names the section. */
  labelledBy?: string | undefined;
  /** What the hero shows of the product, under its words: Eulen's Chat playing a conversation. */
  showcase?: ReactNode;
}

/**
 * The Home page's hero (docs/design/39-site-hero-and-footer.md §2): the page's words at the reading
 * start, Eulen at the end looking at the visitor, and Eulen's contour field behind both, its rings
 * spreading out from Eulen's outline across the whole section, strongest beside Eulen. The rings arrive
 * once, spreading from Eulen, and the pointer lifts them where it passes; Eulen's eyes follow it.
 * Behind the words the rings recede, so the words always stand on an almost plain ground.
 */
export function SiteHero({ children, labelledBy, showcase }: SiteHeroProps) {
  const figure = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  return (
    <section
      className="site-hero"
      aria-labelledby={labelledBy}
      data-showcase={showcase === undefined ? undefined : ""}
    >
      <ContourField anchor={figure} quiet={content} className="site-hero-field" interactive />
      <div className="site-hero-content" ref={content}>
        {children}
      </div>
      <div className="site-hero-figure" ref={figure}>
        <EulenCharacter state="idle" className="site-hero-character" />
      </div>
      {showcase === undefined ? null : (
        <div className="site-hero-showcase" id="demonstration">
          {showcase}
        </div>
      )}
    </section>
  );
}
