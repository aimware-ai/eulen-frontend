import type { SiteLocale } from "../../locales";
import { AR } from "./words-ar";
import { EN } from "./words-en";

/**
 * Every word of Home, by scene. In a headline `{}` is where Eulen's eyes stand and `|` is a line's end
 * (Headline.tsx). Each claim is one `eulen-backend` and the app bear out; the examples (the page about
 * owls, the draft, the council's question, the week of checks) are examples, and say so.
 */

/** A passage's piece: plain, or one a question points to. */
export interface PagePiece {
  text: string;
  mark?: MarkId;
}
export type MarkId = "still" | "turn" | "ear";

export interface PageQuestion {
  id: string;
  ask: string;
  answer: string;
  /** Where the page says it, or null when it doesn't. */
  mark: MarkId | null;
}

/** A piece of the draft: plain, or one Eulen has a note on. */
export type DraftPiece = string | { note: NoteId };
export type NoteId = "opening" | "very" | "studies";

export interface DraftNote {
  was: string;
  /** What stands there once the note is taken; empty when the words simply go. */
  becomes: string;
  says: string;
  take: string;
}

export interface QuizChoice {
  text: string;
  /** What Eulen says to it. */
  reply: string;
  right?: boolean;
}

export type Phase = "night" | "dawn" | "day";

/** The hero's headline: a question in one or two pieces, and Eulen's reply. */
export interface HeroLine {
  first: string;
  second: string;
  reply: string;
  /** Each piece's width in ems of the display type, measured, so it can be set to fill the page. */
  fit: { line: number; first: number; second: number; reply: number };
}

/** Forms of a counted message, by the language's own plural rules; `other` is always there. */
export type Counted = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export interface StillUpWords {
  header: {
    skip: string;
    home: string;
    menu: string;
    links: { plans: string; questions: string; institutions: string };
    signIn: string;
    start: string;
    language: string;
  };
  pause: { close: string; open: string };
  hero: {
    night: HeroLine;
    day: HeroLine;
    lead: string;
    tour: string;
    note: string;
    clock: Record<Phase, string>;
    toNight: string;
    toNow: string;
    pokeLeft: string;
    pokeRight: string;
    pokes: readonly string[];
    revealed: string;
    revealedText: string;
  };
  show: {
    headline: string;
    lead: string;
    questions: string;
    page: {
      label: string;
      head: string;
      folio: number;
      title: string;
      paragraphs: readonly (readonly PagePiece[])[];
    };
    asks: readonly PageQuestion[];
    line: string;
    lines: string;
    nowhere: string;
  };
  draft: {
    headline: string;
    lead: string;
    file: string;
    paragraph: readonly DraftPiece[];
    notes: Record<NoteId, DraftNote>;
    keep: string;
    kept: string;
    taken: string;
    noteOf: string;
    ending: {
      was: string;
      says: string;
      label: string;
      placeholder: string;
      use: string;
      thanks: string;
    };
    done: string;
    again: string;
  };
  quiz: {
    headline: string;
    lead: string;
    turn: {
      ask: string;
      label: string;
      value: string;
      check: string;
      right: string;
      short: string;
      far: string;
    };
    questions: readonly { ask: string; choices: readonly QuizChoice[] }[];
    next: string;
    finish: string;
    score: string;
    results: readonly [string, string, string, string];
    after: string;
    plan: string;
    again: string;
  };
  council: {
    headline: string;
    lead: string;
    question: string;
    sides: readonly string[];
    verdict: string;
    verdictText: string;
    plan: string;
  };
  watch: {
    headline: string;
    lead: string;
    task: string;
    log: readonly { day: string; says: string; found?: boolean }[];
    after: string;
    more: string;
    plan: string;
  };
  memory: {
    headline: string;
    met: string;
    lead: string;
    came: string;
    skipped: string;
    poked: Counted;
    asked: string;
    took: string;
    wrote: string;
    scored: string;
    nothing: string;
    forget: string;
    forgetThis: string;
    forgetAll: string;
    forgotten: string;
    app: string;
  };
  no: {
    no: string;
    yes: string;
    title: string;
    items: readonly { ask: string; answer: string; yes?: boolean }[];
  };
  plans: {
    headline: string;
    lead: string;
    idle: { price: string; says: string; allowance: string };
    plus: { says: string; allowance: string };
    pro: { says: string; allowance: string };
    max: { says: string; allowance: string };
    start: string;
    choose: string;
    perYear: string;
    perMonth: string;
    monthly: string;
    loading: string;
    failed: string;
    offline: string;
    /** Read only where the page runs no scripts, and so can never ask for a price. */
    noScript: string;
    retry: string;
    compare: string;
  };
  bed: {
    night: string;
    day: string;
    nightLead: string;
    dayLead: string;
    lightOff: string;
    lightOn: string;
    goodNight: string;
    still: string;
  };
}

export const WORDS: Record<SiteLocale, StillUpWords> = { en: EN, ar: AR };

/** Puts values into a message's `{name}` places. */
export function fill(message: string, values: Readonly<Record<string, string | number>>): string {
  return message.replaceAll(/\{(\w+)\}/g, (place, name: string) =>
    values[name] === undefined ? place : String(values[name]),
  );
}

/** A counted message in the form its language's plural rules ask for. */
export function counted(locale: SiteLocale, forms: Counted, count: number): string {
  const form = forms[new Intl.PluralRules(locale).select(count)] ?? forms.other;
  return fill(form, { count: number(locale, count) });
}

/** The locale's own digits: Arabic-Indic in Arabic, as in the app (FRONTEND_TECH_STACK.md §5.4). */
export function numberLocale(locale: SiteLocale): string {
  return locale === "ar" ? "ar-u-nu-arab" : "en";
}

export function number(locale: SiteLocale, value: number): string {
  return new Intl.NumberFormat(numberLocale(locale), { useGrouping: false }).format(value);
}
