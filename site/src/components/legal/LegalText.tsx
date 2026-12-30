import { Fragment, type ReactNode, useId, useMemo } from "react";
import { Contents, useCurrentPart } from "../contents/Contents";
import "./legal.css";

/** Something said of a term: a kind of data, a right, one of the company's details. */
export interface LegalRow {
  term: string;
  text: string;
}

/**
 * One numbered clause. Its sentences may carry `{name}` for one of the document's links, and `{#id}` for
 * another of its sections, which is set with that section's number: a reference can't fall out of date.
 */
export interface LegalClause {
  text: string;
  items?: readonly string[];
  rows?: readonly LegalRow[];
}

export interface LegalSection {
  /** The section's address (`/terms#paying`); fixed once the document is published. */
  id: string;
  title: string;
  clauses: readonly LegalClause[];
  /** The provisions the section rests on, each a law's name with its articles. */
  law?: readonly string[];
}

export interface LegalWords {
  title: string;
  lead: readonly string[];
  /** "Version of {date}": what a person accepts is a version, named by its day. */
  version: string;
  /** Which language's text governs. */
  governs: string;
  /** The contents' name. */
  contents: string;
  /** What the line of provisions under a section is called. */
  law: string;
  /** How a sentence names another section: "section {number}". */
  section: string;
  links: Readonly<Record<string, { label: string; href: string }>>;
  sections: readonly LegalSection[];
}

const PLACEHOLDER = /(\{#?[\w-]+\})/;

/** Words and the space after them, so what follows is read and copied apart from them. */
const spaced = (words: string) => `${words} `;

/** A clause's address: its section's, and its place there (`paying-3`). */
export const clauseId = (section: string, position: number) => `${section}-${position + 1}`;

export interface LegalTextProps {
  words: LegalWords;
  /** The version's day, already formatted for the language. */
  version: string;
  /** How this version stands to the others, each with where to read the one it speaks of. */
  notes: readonly { text: string; link: { label: string; href: string } }[];
  /** A number in the language's digits. */
  number: (value: number) => string;
}

/**
 * A legal text (docs/design/54-site-legal-texts.md): the one template of the Privacy Policy and the
 * Terms. Its title and version, then numbered sections of numbered clauses, each with an address so that
 * support can point to it, with the contents beside them (a closed row above when narrow).
 */
export function LegalText({ words, version, notes, number }: LegalTextProps) {
  const heading = useId();
  const ids = useMemo(() => words.sections.map((section) => section.id), [words]);
  const current = useCurrentPart(ids);

  const sentence = (text: string): ReactNode =>
    text.split(PLACEHOLDER).map((piece, position) => {
      // A sentence's pieces never reorder, so its position is each piece's identity.
      const key = `${position}:${piece}`;
      if (!PLACEHOLDER.test(piece)) return <Fragment key={key}>{piece}</Fragment>;
      const name = piece.slice(1, -1);
      if (name === "date") return <time key={key}>{version}</time>;
      if (name.startsWith("#")) {
        const at = ids.indexOf(name.slice(1));
        return (
          <a key={key} className="legal-link" href={name}>
            {words.section.replace("{number}", number(at + 1))}
          </a>
        );
      }
      const link = words.links[name];
      if (link === undefined) return null;
      return (
        <a
          key={key}
          className="legal-link"
          href={link.href}
          dir={link.href.startsWith("mailto:") ? "ltr" : undefined}
        >
          {link.label}
        </a>
      );
    });

  return (
    <article className="legal" aria-labelledby={heading}>
      <header className="legal-head">
        <h1 id={heading} className="legal-title">
          {words.title}
        </h1>
        <div className="legal-lead">
          {words.lead.map((text) => (
            <p key={text}>{sentence(text)}</p>
          ))}
        </div>
        <div className="legal-version">
          <p>{sentence(words.version)}</p>
          {notes.map(({ text, link }) => (
            <p key={link.href}>
              {spaced(text)}
              <a className="legal-link" href={link.href}>
                {link.label}
              </a>
            </p>
          ))}
          <p>{words.governs}</p>
        </div>
      </header>
      <div className="legal-body">
        <Contents
          label={words.contents}
          items={words.sections.map((section, at) => ({
            id: section.id,
            label: section.title,
            number: number(at + 1),
          }))}
          current={current}
        />
        <div className="legal-sections">
          {words.sections.map((section, at) => (
            <section
              key={section.id}
              id={section.id}
              className="legal-section"
              aria-labelledby={`${section.id}-title`}
            >
              <h2 id={`${section.id}-title`} className="legal-section-title">
                <span className="legal-section-number">{spaced(number(at + 1))}</span>
                <span>{section.title}</span>
              </h2>
              {section.clauses.map((clause, position) => (
                <div key={clause.text} id={clauseId(section.id, position)} className="legal-clause">
                  <p>
                    <span className="legal-clause-number">
                      {spaced([at + 1, position + 1].map(number).join("."))}
                    </span>
                    {sentence(clause.text)}
                  </p>
                  {clause.items === undefined ? null : (
                    <ul className="legal-list">
                      {clause.items.map((item) => (
                        <li key={item}>{sentence(item)}</li>
                      ))}
                    </ul>
                  )}
                  {clause.rows === undefined ? null : (
                    <dl className="legal-rows">
                      {clause.rows.map((row) => (
                        <div key={row.term}>
                          <dt>{row.term}</dt>
                          <dd>{sentence(row.text)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              ))}
              {section.law === undefined ? null : (
                <p className="legal-law">
                  <span className="legal-law-label">{words.law}</span>
                  {section.law.map((provision) => (
                    <span key={provision}>{provision}</span>
                  ))}
                </p>
              )}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
