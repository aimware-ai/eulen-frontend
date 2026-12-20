import { ArrowRight } from "lucide-react";
import { type MouseEvent, type ReactNode, useId } from "react";
import type { HeaderLink, HeaderWords } from "./words";

export interface ProductPanelProps {
  id: string;
  open: boolean;
  words: HeaderWords["panel"];
  /** A link in it was chosen. */
  onChoose: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/** A column's title, naming its list. A paragraph, not a heading: the header comes before the page's `h1`. */
function Column({ title, children }: { title: string; children: ReactNode }) {
  const heading = useId();
  return (
    <div className="site-panel-column">
      <p className="site-panel-title" id={heading}>
        {title}
      </p>
      <ul className="site-panel-list" aria-labelledby={heading}>
        {children}
      </ul>
    </div>
  );
}

function Onward({ link, onChoose }: { link: HeaderLink; onChoose: ProductPanelProps["onChoose"] }) {
  return (
    <a className="site-panel-onward" href={link.href} onClick={onChoose}>
      {link.label}
      <ArrowRight
        className="site-panel-arrow eulen-icon-directional"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </a>
  );
}

/**
 * Product's panel (docs/design/38-site-structure.md §3, §8; docs/design/44-site-header.md §2): under the
 * bar, as wide as the page's content, over the page, neither dimming nor moving it. The Product page's
 * seven chapters in three groups by what the student does, Home's five moments, a still of Home's
 * demonstration, then the onward links. Ordinary links, in lists named by their columns, that follows Product in the
 * document, so Tab goes from Product into it and on to Pricing. It is in the pre-rendered page whole,
 * hidden, and waits for nothing.
 */
export function ProductPanel({ id, open, words, onChoose }: ProductPanelProps) {
  return (
    <div id={id} className="site-panel" hidden={!open}>
      <div className="site-panel-grid">
        {words.groups.map((group) => (
          <Column key={group.title} title={group.title}>
            {group.chapters.map((chapter) => (
              <li key={chapter.href}>
                <a className="site-panel-chapter" href={chapter.href} onClick={onChoose}>
                  <span className="site-panel-name">{chapter.label}</span>
                  <span className="site-panel-text">{chapter.text}</span>
                </a>
              </li>
            ))}
          </Column>
        ))}
        <Column title={words.momentsTitle}>
          {words.moments.map((moment) => (
            <li key={moment.href}>
              <a className="site-panel-moment" href={moment.href} onClick={onChoose}>
                {moment.label}
              </a>
            </li>
          ))}
        </Column>
        <div className="site-panel-column site-panel-featured">
          <p className="site-panel-title">{words.featuredTitle}</p>
          <a className="site-panel-still" href={words.featured.href} onClick={onChoose}>
            <img
              className="site-panel-image"
              src={words.featured.image}
              alt=""
              width={720}
              height={450}
              loading="lazy"
              decoding="async"
            />
            <span className="site-panel-still-label">
              {words.featured.label}
              <ArrowRight
                className="site-panel-arrow eulen-icon-directional"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
          </a>
        </div>
      </div>
      <div className="site-panel-foot">
        {words.onward.map((link) => (
          <Onward key={link.href} link={link} onChoose={onChoose} />
        ))}
        <span className="site-panel-gap" />
        <Onward link={words.compare} onChoose={onChoose} />
      </div>
    </div>
  );
}
