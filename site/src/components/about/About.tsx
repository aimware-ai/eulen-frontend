import { type ReactNode, useId, useRef } from "react";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import type { MarkKind } from "../pen-marks/marks";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import "./about.css";

/**
 * A run of words with one part marked by the pen: `before`, the marked words, `after`. The marked words
 * are a span the mark is drawn on; the sentence reads as one, with nothing added for assistive
 * technology.
 */
export interface MarkedText {
  before: string;
  marked: string;
  after: string;
}

export interface Principle {
  title: string;
  text: string;
}

export interface Founder {
  name: string;
  role: string;
}

export interface ContactRow {
  /** Who it is for. */
  label: string;
  /** The address, written left to right in either language. */
  address: string;
}

export interface AboutWords {
  /** The page's heading, with Eulen's name ringed. */
  heading: MarkedText;
  /** Why Eulen exists, in Eulen's voice: a few short paragraphs, one of them with a phrase underlined. */
  story: readonly (string | MarkedText)[];
  /** The name's story: one line ending on "owls", where the feather is drawn, then what they stand for. */
  name: { heading: string; line: MarkedText; text: string };
  principles: { heading: string; items: readonly Principle[] };
  /** The makers' own part, in their "we". */
  makers: { heading: string; text: string; founders: readonly Founder[] };
  contact: { heading: string; rows: readonly ContactRow[] };
}

function Marked({ text, kind, when }: { text: MarkedText; kind: MarkKind; when?: "hover" }) {
  return (
    <>
      {text.before}
      <span className="about-marked" {...penMark(kind, { when })}>
        {text.marked}
      </span>
      {text.after}
    </>
  );
}

export interface AboutProps {
  words: AboutWords;
  /** The closing band the site's pages end with. */
  closing: ReactNode;
}

/**
 * About (docs/design/48-site-about.md): why Eulen exists, told by Eulen in one
 * reading column, the story of its name, what it keeps to, who makes it, in the makers' own words, and
 * how to reach them, then the site's closing. A pen marks it here and there, as a student marks a page:
 * Eulen's name ringed, a phrase underlined, a star before each principle, a brace joining the founders;
 * and, for whoever lingers, a feather by "owls" and a ring round an address under the pointer.
 */
export function About({ words, closing }: AboutProps) {
  const root = useRef<HTMLElement>(null);
  const heading = useId();
  const name = useId();
  const principles = useId();
  const makers = useId();
  const contact = useId();

  return (
    <article ref={root} className="about" aria-labelledby={heading}>
      <PenMarks root={root} />
      <header className="about-opening">
        <EulenCharacter state="idle" className="about-eulen" />
        <h1 id={heading} className="about-heading">
          <Marked text={words.heading} kind="ring" />
        </h1>
      </header>

      <div className="about-story">
        {words.story.map((paragraph) => (
          <p key={typeof paragraph === "string" ? paragraph : paragraph.marked}>
            {typeof paragraph === "string" ? (
              paragraph
            ) : (
              <Marked text={paragraph} kind="underline" />
            )}
          </p>
        ))}
      </div>

      <section className="about-section about-name" aria-labelledby={name}>
        <h2 id={name} className="about-subheading">
          {words.name.heading}
        </h2>
        <p className="about-name-line">
          <Marked text={words.name.line} kind="feather" when="hover" />
        </p>
        <p className="about-text">{words.name.text}</p>
      </section>

      <section className="about-section" aria-labelledby={principles}>
        <h2 id={principles} className="about-subheading">
          {words.principles.heading}
        </h2>
        <ul className="about-principles">
          {words.principles.items.map((item, index) => (
            <li key={item.title} className="about-principle">
              <span
                className="about-star"
                aria-hidden="true"
                {...penMark("star", { delay: index * 180 })}
              />
              <h3 className="about-principle-title">{item.title}</h3>
              <p className="about-text">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="about-section" aria-labelledby={makers}>
        <h2 id={makers} className="about-subheading">
          {words.makers.heading}
        </h2>
        <p className="about-text">{words.makers.text}</p>
        <ul className="about-founders" {...penMark("brace")}>
          {words.makers.founders.map((founder) => (
            <li key={founder.name} className="about-founder">
              <span className="about-founder-name">{founder.name}</span>
              <span className="about-founder-role">{founder.role}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="contact" className="about-section" aria-labelledby={contact}>
        <h2 id={contact} className="about-subheading">
          {words.contact.heading}
        </h2>
        <dl className="about-contact">
          {words.contact.rows.map((row) => (
            <div key={row.address} className="about-contact-row">
              <dt className="about-contact-label">{row.label}</dt>
              <dd className="about-contact-address">
                <a href={`mailto:${row.address}`} dir="ltr" {...penMark("ring", { when: "hover" })}>
                  {row.address}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {closing}
    </article>
  );
}
