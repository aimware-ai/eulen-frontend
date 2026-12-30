import type { SiteLocale } from "../../locales";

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
  /** Its citation is marked `[1]`, after the words the page bears out. */
  answer: string;
  /** Where the page says it, or null when it doesn't. */
  mark: MarkId | null;
}

export type AppLabel =
  | "chat.status.sources"
  | "answer.citation.one"
  | "source.list"
  | "source.count"
  | "source.hide"
  | "source.page"
  | "followUps.label";

export type ChangeId = "opening" | "very" | "studies";

/** One paragraph of the draft, and the words in it Eulen suggests changing. */
export interface DraftChange {
  id: ChangeId;
  before: string;
  was: string;
  /** What stands there once the change is accepted; empty when the words simply go. */
  becomes: string;
  after: string;
}

/** One criterion of Eulen's feedback on the draft, with the words of the draft it is about. */
export interface DraftCriterion {
  name: string;
  level: "beginning" | "developing";
  says: string;
  about: ChangeId | "ending";
  next?: string;
}

export type WriterLabel =
  | "writer.review.title"
  | "writer.review.asked"
  | "writer.review.count"
  | "writer.review.left"
  | "writer.review.change"
  | "writer.review.accept"
  | "writer.review.reject"
  | "writer.review.accepted"
  | "writer.review.rejected"
  | "writer.review.acceptAll"
  | "writer.review.rejectAll"
  | "writer.review.finish"
  | "writer.review.applying"
  | "writer.review.applied"
  | "writer.review.discarded"
  | "writer.review.added"
  | "writer.review.removed"
  | "writer.feedback.title"
  | "writer.feedback.level.beginning"
  | "writer.feedback.level.developing"
  | "writer.feedback.next"
  | "writer.feedback.show"
  | "writer.feedback.quoteGone";

/** How much Eulen thinks first: the levels `eulen-backend` publishes, least to most (`GET /v1/capabilities`). */
export const LEVELS = ["none", "low", "high", "max"] as const;
export type Level = (typeof LEVELS)[number];

export type ThinkingLabel =
  | "composerControls.thinking.title"
  | `composerControls.thinking.level.${Level}`
  | `composerControls.thinking.level.${Level}.description`
  | "composerControls.research.trigger"
  | "composerControls.council.trigger";

export type ResearchLabel =
  | "run.research"
  | "run.queued"
  | "answer.citation.one"
  | "source.list"
  | "source.count"
  | "source.hide";

/**
 * The studies the example's report rests on, as it numbers them. They are real, and what the report says of
 * each is what it found: Yoo 2007 (Nature Neuroscience), Newbury 2021 (Psychological Bulletin), Thacher 2008
 * (Behavioral Sleep Medicine), Okano 2019 (npj Science of Learning), and PNAS 10.1073/pnas.2528246123.
 */
export const RESEARCH_SOURCES: readonly string[] = [
  "A deficit in the ability to form new human memories without sleep",
  "Sleep deprivation and memory: Meta-analytic reviews of studies on sleep deprivation before and after learning",
  "University students and the “all nighter”: Correlates and patterns of students’ engagement in a single night of total sleep deprivation",
  "Sleep quality, duration, and consistency are associated with better academic performance in college students",
  "Protecting episodic memory after sleep loss: Similar benefits of exercise and naps via distinct neural contributions",
];

/** One part of the researched question: what is asked, the two searches made for it, and what came of it. */
export interface ResearchPart {
  ask: string;
  searches: readonly [string, string];
  found: string;
}

/** One thing in the student's Library. */
export type ShelfItem = {
  title: string;
  tags: readonly string[];
  /** Which of the courses it is in. */
  course: 0 | 1 | 2;
  /** Left out on a small screen. */
  extra?: boolean;
} & (
  | { kind: "upload"; pages: number }
  | { kind: "upload"; mime: string; bytes: number }
  | { kind: "passage"; page: number }
  | { kind: "reference"; authors: readonly string[]; year: string }
);

/** A course, and the first thing worth doing in it: an exam in so many days, or so many cards. */
export interface ShelfCourse {
  name: string;
  code: string;
  next: { kind: "exam" | "due" | "fresh"; count: number };
}

export type LibraryLabel =
  | "library.title"
  | "courses.title"
  | "searchField.clear"
  | "library.search.label"
  | "library.search.count"
  | "library.kind.label"
  | "library.kind.all"
  | "library.kind.files"
  | "library.kind.recordings"
  | "library.kind.passages"
  | "library.kind.references"
  | "library.list.label"
  | "library.none.title"
  | "library.none.body"
  | "library.none.clear"
  | "library.kindLine.upload"
  | "library.kindLine.passage"
  | "library.kindLine.reference"
  | "library.page"
  | "library.pages"
  | "library.authorsYear"
  | "courses.active.title"
  | "courses.course.back"
  | "courses.next.title"
  | "courses.next.exam"
  | "courses.dates.cards.review"
  | "courses.cards.due"
  | "courses.cards.review"
  | "courses.cards.fresh"
  | "courses.cards.start"
  | "courses.materials.title";

/** Who is in the example's study group: someone by their name, or the visitor. */
export interface GroupMember {
  /** Absent for the visitor. */
  name?: string;
  role: "owner" | "contributor" | "reader";
}

/** A question asked in the group's conversation, and Eulen's answer to it. */
export interface GroupTurn {
  ask: string;
  answer: string;
}

/** A conversation shared with the group. `by` is a place in the group's members. */
export interface GroupThread {
  title: string;
  by: number;
  turns: readonly (GroupTurn & { by: number })[];
  /** What the visitor can ask in it next. */
  next: readonly GroupTurn[];
}

export type GroupLabel =
  | "groups.threads.heading"
  | "groups.threads.meta"
  | "groups.members.heading"
  | "groups.role.owner"
  | "groups.role.contributor"
  | "groups.role.reader"
  | "groups.member.you"
  | "chat.members.named"
  | "chat.status.preparing"
  | "message.author.you"
  | "followUps.label"
  | "person.unnamed"
  | "avatar.presence.online"
  | "avatar.presence.away"
  | "avatar.presence.offline"
  | "cards.kind.flashcards"
  | "cards.count"
  | "cards.group.heading"
  | "cards.group.sharedBy"
  | "cards.group.add"
  | "cards.group.addLabel"
  | "cards.group.added";

export type CouncilLabel = "run.council" | "run.queued" | "run.council.step" | "run.council.done";

/** One view of Council's question: its conclusion, where it stands after the others, and all of it. */
export interface CouncilView {
  says: string;
  review: string;
  full: string;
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
    links: { product: string; pricing: string; institutions: string };
    signIn: string;
    start: string;
    language: string;
  };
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
    /** The app's own labels in this exchange, held to its catalog by words.test.ts. */
    app: Record<AppLabel, string>;
  };
  draft: {
    headline: string;
    lead: string;
    file: string;
    /** The lead where a small screen shows the shorter draft. */
    leadSmall: string;
    /** What the student asked Eulen for. */
    asked: string;
    changes: readonly DraftChange[];
    ending: { was: string; label: string };
    feedback: readonly DraftCriterion[];
    yours: string;
    thanks: string;
    again: string;
    plan: string;
    /** The Writer's own labels, held to its catalog by words.test.ts. */
    app: Record<WriterLabel, string>;
  };
  think: {
    headline: string;
    lead: string;
    /** The question in the composer, as it is read out. */
    example: string;
    /** A question each level suits. */
    questions: Record<Level, string>;
    plan: string;
    /** The composer's own labels, held to the app's catalog by words.test.ts. */
    app: Record<ThinkingLabel, string>;
  };
  research: {
    headline: string;
    lead: string;
    plan: string;
    question: string;
    parts: readonly [ResearchPart, ResearchPart, ResearchPart];
    /** The report's paragraphs, citing `RESEARCH_SOURCES` by number. */
    report: readonly string[];
    /** The app's own labels, held to its catalog by words.test.ts. */
    app: Record<ResearchLabel, string>;
  };
  library: {
    headline: string;
    lead: string;
    plan: string;
    /** What Eulen looks for first: in the title of one of the items, and a tag of another. */
    search: string;
    items: readonly ShelfItem[];
    courses: readonly [ShelfCourse, ShelfCourse, ShelfCourse];
    /** The app's own labels, held to its catalog by words.test.ts. */
    app: Record<LibraryLabel, string>;
  };
  groups: {
    headline: string;
    lead: string;
    plan: string;
    /** The example group's name. */
    name: string;
    members: readonly GroupMember[];
    threads: readonly [GroupThread, ...GroupThread[]];
    cards: { title: string; count: number; by: number };
    /** The app's own labels, held to its catalogs by words.test.ts. */
    app: Record<GroupLabel, string>;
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
    plan: string;
    question: string;
    /** The four views, in the order the backend convenes them: precise, lateral, practical, skeptical. */
    views: readonly [CouncilView, CouncilView, CouncilView, CouncilView];
    answer: readonly string[];
    /** The app's own labels, held to its catalog by words.test.ts. */
    app: Record<CouncilLabel, string>;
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
    /** What the pen underlines in it stands between brackets. */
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
  };
}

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
