/**
 * The words of Home's sections after Moments (docs/design/41-site-bridge-and-page.md), one object per
 * language, given by the page that draws them. Working copy for the founders' review: every claim is
 * one the app and `eulen-backend` bear out today (§5 of that document lists each claim's grounds).
 */

export interface Behavior {
  title: string;
  text: string;
}

export interface AnswersWords {
  heading: string;
  lead: string;
  cited: Behavior;
  unsure: Behavior;
  drafts: Behavior;
}

/**
 * From an answer to cards (docs/design/41-site-bridge-and-page.md §3): an answer, and the flashcards
 * made from it, side by side, with what making cards means in three facts.
 */
export interface ReviseWords {
  heading: string;
  lead: string;
  /** The first window's caption: the answer. */
  answer: string;
  /** The second's: the cards made from it. */
  cards: string;
  facts: readonly [Behavior, Behavior, Behavior];
}

/** ICU messages, read with the page's formatter so amounts and plurals follow the language. */
export interface PlansWords {
  heading: string;
  lead: string;
  compare: string;
  free: string;
  noCard: string;
  /** `{price}` per year, and per month. */
  perYear: string;
  perMonth: string;
  /** `{price}`, the daily equivalent: under a monthly price. */
  daily: string;
  /** `{price}`, the monthly equivalent: under a yearly price. */
  monthly: string;
  loading: string;
  failed: string;
  unavailable: string;
}

export interface CommitmentsWords {
  heading: string;
  items: readonly [Behavior, Behavior, Behavior, Behavior];
  more: string;
}

export interface InstitutionsWords {
  heading: string;
  text: string;
  action: string;
}

export interface QuestionsWords {
  heading: string;
  items: readonly { question: string; answer: string }[];
}

export interface ClosingWords {
  heading: string;
  text: string;
  primary: string;
  secondary: string;
}

export interface HomeWords {
  answers: AnswersWords;
  revise: ReviseWords;
  plans: PlansWords;
  commitments: CommitmentsWords;
  institutions: InstitutionsWords;
  questions: QuestionsWords;
  closing: ClosingWords;
}
