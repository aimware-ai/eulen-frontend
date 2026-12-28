import { Fragment, type ReactNode, useId, useMemo, useRef } from "react";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import { Contents, useCurrentPart } from "../contents/Contents";
import type { MarkedWords } from "../institutions/Institutions";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import "./privacy.css";

/**
 * The parts of the page's full account, in its order; each id is the part's address on the page
 * (`/privacy-and-security#memory`), so none of them changes once the page is published.
 */
export const PARTS = [
  "who",
  "keep",
  "memory",
  "who-sees",
  "how-long",
  "export-and-delete",
  "institution",
  "paying",
  "protection",
  "device",
  "rights",
  "age",
  "laws",
  "changes",
] as const;

export type PartId = (typeof PARTS)[number];

/** A term and what is said of it: a kind of data, a right, a law. */
export interface TermWords {
  term: string;
  /** A law's official Arabic title, shown beside its English name on the English page. */
  original?: string;
  /** May carry `{email}`, where the address to write to is set as a link. */
  text: string;
}

/**
 * One block of a part. Every sentence may carry `{email}`, where the address to write to is set as a
 * link, so a sentence is never assembled from pieces.
 */
export type BlockWords =
  | { kind: "text"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "list"; items: readonly string[] }
  | { kind: "terms"; rows: readonly TermWords[] };

export interface PartWords {
  id: PartId;
  title: string;
  blocks: readonly BlockWords[];
  /** The provisions the part rests on, each a law's name with its articles. */
  law: readonly string[];
}

export interface PrivacyWords {
  /** The page's heading, with the words the pen underlines. */
  heading: MarkedWords;
  lead: readonly string[];
  /** "Last updated {date}"; the date is formatted for the language by the page that draws this. */
  updated: string;
  short: {
    heading: string;
    answers: readonly { part: PartId; title: string; text: string }[];
  };
  full: {
    heading: string;
    /** The contents' name: "On this page". */
    contents: string;
    /** What the line of provisions under a part is called: "In the law". */
    law: string;
    parts: readonly PartWords[];
  };
  texts: {
    heading: string;
    text: string;
    links: readonly { label: string; href: string }[];
  };
}

const PLACEHOLDER = /(\{email\}|\{date\})/;

export interface PrivacyProps {
  words: PrivacyWords;
  /** The address people write to about their data. */
  email: string;
  /** The day the page's words were last changed, already formatted for the language. */
  updated: string;
}

/**
 * Privacy and security (docs/design/53-site-privacy-and-security.md): what happens to a person's work,
 * told by Eulen. The head, six answers in short that each open onto their full part, the full account
 * with the page's contents beside it and the law each part rests on under it, then the legal texts.
 * It ends there: this page sells nothing, so it has no closing band (38-site-structure.md §5).
 */
export function Privacy({ words, email, updated }: PrivacyProps) {
  const root = useRef<HTMLElement>(null);
  const heading = useId();
  const short = useId();
  const full = useId();
  const texts = useId();
  const current = useCurrentPart(useMemo(() => [...PARTS], []));
  const contents = words.full.parts.map((part) => ({ id: part.id, label: part.title }));

  /** A sentence with its placeholders set: the address as a link, the date as it was formatted. */
  const sentence = (text: string): ReactNode =>
    text.split(PLACEHOLDER).map((piece, position) => {
      // A sentence's pieces never reorder, so its position is each piece's identity.
      const key = `${position}:${piece}`;
      if (piece === "{email}") {
        return (
          <a key={key} className="privacy-link" href={`mailto:${email}`} dir="ltr">
            {email}
          </a>
        );
      }
      if (piece === "{date}") return <time key={key}>{updated}</time>;
      return <Fragment key={key}>{piece}</Fragment>;
    });

  const block = (words_: BlockWords, key: string): ReactNode => {
    if (words_.kind === "text") {
      return (
        <p key={key} className="privacy-text">
          {sentence(words_.text)}
        </p>
      );
    }
    if (words_.kind === "heading") {
      return (
        <h4 key={key} className="privacy-subheading">
          {words_.text}
        </h4>
      );
    }
    if (words_.kind === "list") {
      return (
        <ul key={key} className="privacy-list">
          {words_.items.map((item) => (
            <li key={item}>{sentence(item)}</li>
          ))}
        </ul>
      );
    }
    return (
      <dl key={key} className="privacy-terms">
        {words_.rows.map((row) => (
          <div key={row.term} className="privacy-term">
            <dt>
              {row.term}
              {row.original === undefined ? null : (
                <span className="privacy-original" lang="ar" dir="rtl">
                  {row.original}
                </span>
              )}
            </dt>
            <dd>{sentence(row.text)}</dd>
          </div>
        ))}
      </dl>
    );
  };

  return (
    <article ref={root} className="privacy" aria-labelledby={heading}>
      <PenMarks root={root} />

      <header className="privacy-head">
        <EulenCharacter state="idle" className="privacy-eulen" />
        <h1 id={heading} className="privacy-heading">
          {words.heading.before}
          <span className="privacy-marked" {...penMark("underline", { delay: 400 })}>
            {words.heading.marked}
          </span>
          {words.heading.after}
        </h1>
        <div className="privacy-lead">
          {words.lead.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="privacy-updated">{sentence(words.updated)}</p>
      </header>

      <section className="privacy-short" aria-labelledby={short}>
        <h2 id={short} className="privacy-section-heading">
          {words.short.heading}
        </h2>
        <ul className="privacy-answers">
          {words.short.answers.map((answer) => (
            <li key={answer.part} className="privacy-answer">
              <h3 className="privacy-answer-title">
                <a href={`#${answer.part}`}>{answer.title}</a>
              </h3>
              <p className="privacy-text">{sentence(answer.text)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="privacy-full" aria-labelledby={full}>
        <h2 id={full} className="privacy-section-heading">
          {words.full.heading}
        </h2>
        <div className="privacy-body">
          <Contents label={words.full.contents} items={contents} current={current} />
          <div className="privacy-parts">
            {words.full.parts.map((part) => (
              <section
                key={part.id}
                id={part.id}
                className="privacy-part"
                aria-labelledby={`${part.id}-title`}
              >
                <h3 id={`${part.id}-title`} className="privacy-part-title">
                  {part.title}
                </h3>
                {part.blocks.map((words_, position) =>
                  // A part's blocks never reorder, so its position is each block's identity.
                  block(words_, `${part.id}:${position}`),
                )}
                <p className="privacy-law">
                  <span className="privacy-law-label">{words.full.law}</span>
                  {part.law.map((provision) => (
                    <span key={provision} className="privacy-provision">
                      {provision}
                    </span>
                  ))}
                </p>
              </section>
            ))}
          </div>
        </div>
      </section>

      <section className="privacy-texts" aria-labelledby={texts}>
        <h2 id={texts} className="privacy-section-heading">
          {words.texts.heading}
        </h2>
        <p className="privacy-text">{words.texts.text}</p>
        <ul className="privacy-text-links">
          {words.texts.links.map((link) => (
            <li key={link.href}>
              <a className="privacy-link" href={link.href}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
