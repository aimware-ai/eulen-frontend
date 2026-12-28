import { useId, useRef } from "react";
import type { SiteLocale } from "../../locales";
import { Action } from "../action/Action";
import { Questions } from "../home/Questions";
import type { QuestionsWords } from "../home/words";
import { penMark } from "../pen-marks/pen-mark";
import { PenMarks } from "../pen-marks/PenMarks";
import "../home/home.css";
import "./institutions.css";

/** Words with one part marked by the pen, the marked words a span the mark is drawn on. */
export interface MarkedWords {
  before: string;
  marked: string;
  after: string;
}

export interface InstitutionsWords {
  heading: string;
  lead: MarkedWords;
  contact: string;
  how: string;
  seat: {
    heading: string;
    text: string;
    /** The plan names a seat can be, in Latin script in either language. */
    plans: readonly string[];
    /** The fewest seats, and how the price per seat falls with more (given in conversation, Q5). */
    terms: string;
    compare: string;
  };
  steps: { heading: string; items: readonly { title: string; text: string }[] };
  students: {
    heading: string;
    items: readonly { title: string; text: string; link?: string }[];
  };
  questions: QuestionsWords;
  write: { heading: string; text: string; address: string };
}

export interface InstitutionsLinks {
  /** Pricing's comparison of the plans. */
  compare: string;
  /** Privacy and security, for "their work stays theirs". */
  privacy: string;
}

/**
 * Institutions (docs/design/49-site-institutions.md): for a university's or
 * college's administrator, who comes to decide and to talk, so its one emphasized action is writing to
 * us. What a seat is, the four steps from agreement to students using Eulen, what a seat means for the
 * students, the questions institutions ask, and the address, where the page ends. The makers speak,
 * in their "we". A pen marks it here and there: the lead's promise underlined, each step's number
 * written by hand, a star before each point for students, an arrow to the address, and a ring round
 * the address under the pointer.
 */
export function Institutions({
  locale,
  words,
  links,
}: {
  locale: SiteLocale;
  words: InstitutionsWords;
  links: InstitutionsLinks;
}) {
  const root = useRef<HTMLElement>(null);
  const heading = useId();
  const seat = useId();
  const steps = useId();
  const students = useId();
  const write = useId();
  const local = (href: string) => (locale === "ar" ? `/ar${href}` : href);

  return (
    <article ref={root} className="institutions" aria-labelledby={heading}>
      <PenMarks root={root} />

      <header className="institutions-head">
        <h1 id={heading} className="institutions-heading">
          {words.heading}
        </h1>
        <p className="home-lead">
          {words.lead.before}
          <span {...penMark("underline", { delay: 400 })}>{words.lead.marked}</span>
          {words.lead.after}
        </p>
        <div className="institutions-actions">
          <Action variant="primary" href="#contact">
            {words.contact}
          </Action>
          <Action variant="outline" href="#how">
            {words.how}
          </Action>
        </div>
      </header>

      <section className="institutions-section institutions-seat" aria-labelledby={seat}>
        <h2 id={seat} className="home-heading">
          {words.seat.heading}
        </h2>
        <p className="home-lead">{words.seat.text}</p>
        <ul className="institutions-plans">
          {words.seat.plans.map((plan) => (
            <li key={plan} className="institutions-plan" dir="ltr">
              {plan}
            </li>
          ))}
        </ul>
        <p className="home-lead">{words.seat.terms}</p>
        <a className="home-link" href={local(links.compare)}>
          {words.seat.compare}
        </a>
      </section>

      <section id="how" className="institutions-section" aria-labelledby={steps}>
        <h2 id={steps} className="home-heading">
          {words.steps.heading}
        </h2>
        <ol className="institutions-steps">
          {words.steps.items.map((step, index) => (
            <li key={step.title} className="institutions-step">
              <span
                className="institutions-step-number"
                aria-hidden="true"
                {...penMark("numeral", { digit: index + 1, delay: index * 220 })}
              />
              <h3 className="home-title">{step.title}</h3>
              <p className="home-text">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="institutions-section" aria-labelledby={students}>
        <h2 id={students} className="home-heading">
          {words.students.heading}
        </h2>
        <ul className="institutions-points">
          {words.students.items.map((item, index) => (
            <li key={item.title} className="institutions-point">
              <span
                className="institutions-star"
                aria-hidden="true"
                {...penMark("star", { delay: index * 180 })}
              />
              <h3 className="home-title">{item.title}</h3>
              <p className="home-text">{item.text}</p>
              {item.link === undefined ? null : (
                <a className="home-link" href={local(links.privacy)}>
                  {item.link}
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="institutions-section institutions-questions">
        <Questions words={words.questions} />
      </div>

      <section
        id="contact"
        className="institutions-section institutions-write"
        aria-labelledby={write}
      >
        <h2 id={write} className="home-heading">
          {words.write.heading}
        </h2>
        <p className="home-lead">{words.write.text}</p>
        <p className="institutions-address">
          <span {...penMark("arrow", { delay: 200 })}>
            <a
              href={`mailto:${words.write.address}`}
              dir="ltr"
              {...penMark("ring", { when: "hover" })}
            >
              {words.write.address}
            </a>
          </span>
        </p>
      </section>
    </article>
  );
}
