import type { IntlShape } from "react-intl";
import type { RecapFacts } from "./api";
import type { MessageId } from "./messages";

/**
 * The picture of a week a student may share (33-dashboard.md D25): its dates and its counts, drawn on
 * their device. What a card may hold is `CardFacts` and nothing else. A recap's topics are conversation
 * titles, and its summary, courses and task results are drawn from private work, so none of them can
 * reach the drawing: it is never handed them.
 */
export type CardFacts = Pick<
  RecapFacts,
  | "week_start"
  | "week_end"
  | "days_studied"
  | "streak_days"
  | "turns"
  | "cards_reviewed"
  | "pages_read"
  | "milestones"
>;

/** A recap's week in the interface's words: "November 30 – December 6". */
export function weekWords(intl: IntlShape, start: string, end: string | null): string {
  const first = Date.parse(`${start}T12:00:00Z`);
  const words = { day: "numeric", month: "long", timeZone: "UTC" } as const;
  return end === null
    ? intl.formatDate(first, words)
    : intl.formatDateTimeRange(first, Date.parse(`${end}T12:00:00Z`), words);
}

/** Only what a card may hold, taken out by name. */
export function cardFacts(facts: RecapFacts): CardFacts {
  return {
    week_start: facts.week_start,
    week_end: facts.week_end,
    days_studied: facts.days_studied,
    streak_days: facts.streak_days,
    turns: facts.turns,
    cards_reviewed: facts.cards_reviewed,
    pages_read: facts.pages_read,
    milestones: facts.milestones,
  };
}

export interface CardWords {
  title: string;
  dates: string;
  figures: { label: string; value: string }[];
}

/** The card's words, in the interface's language and digits: the recap's own facts, by the same names. */
export function cardWords(intl: IntlShape, facts: CardFacts, dates: string): CardWords {
  const t = (id: MessageId, values?: Record<string, number>) => intl.formatMessage({ id }, values);
  const run = (days: number) => t("dashboard.streak.days", { days });
  const figures = [
    {
      label: t("dashboard.recap.daysStudied"),
      value: t("dashboard.recap.daysStudied.value", { days: facts.days_studied, total: 7 }),
    },
  ];
  const add = (label: MessageId, value: string, shown: boolean) => {
    if (shown) figures.push({ label: t(label), value });
  };
  add("dashboard.recap.streak", run(facts.streak_days), facts.streak_days > 0);
  add("dashboard.recap.turns", intl.formatNumber(facts.turns), facts.turns > 0);
  add("dashboard.recap.cards", intl.formatNumber(facts.cards_reviewed), facts.cards_reviewed > 0);
  add("dashboard.recap.pages", intl.formatNumber(facts.pages_read), facts.pages_read > 0);
  add(
    "dashboard.recap.milestones",
    intl.formatList(facts.milestones.map(run), { type: "conjunction" }),
    facts.milestones.length > 0,
  );
  return { title: t("dashboard.share.card"), dates, figures };
}

/** The card read aloud: every word on it, in its order. */
export function cardText(words: CardWords): string {
  return [
    words.title,
    words.dates,
    ...words.figures.map(({ label, value }) => `${label}: ${value}`),
  ].join("\n");
}

/** The picture's side, in pixels: square, which every place a picture is posted shows whole. */
export const CARD_SIZE = 1080;
const MARGIN = 96;
const COLUMN = (CARD_SIZE - 2 * MARGIN) / 2;
const FIRST_ROW = 420;
const ROW = 190;

/** How the canvas is dressed where it stands: the interface's typeface, colors and direction. */
export interface CardStyle {
  family: string;
  wordmark: string;
  ink: string;
  quiet: string;
  ground: string;
  direction: "ltr" | "rtl";
}

/** What the drawing uses of a canvas. */
export type CardCanvas = Pick<
  CanvasRenderingContext2D,
  "direction" | "fillRect" | "fillStyle" | "fillText" | "font" | "textAlign" | "textBaseline"
> & { measureText: (text: string) => { width: number } };

/** Draws the card. Text is placed from the reading start, so Arabic fills the card from the right. */
export function drawCard(context: CardCanvas, words: CardWords, style: CardStyle): void {
  context.fillStyle = style.ground;
  context.fillRect(0, 0, CARD_SIZE, CARD_SIZE);
  context.direction = style.direction;
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
  const from = (offset: number) =>
    style.direction === "rtl" ? CARD_SIZE - MARGIN - offset : MARGIN + offset;
  /** One line, set smaller where its words are longer than its place. */
  const line = (
    text: string,
    at: { offset: number; y: number; room: number },
    set: { size: number; weight: number; color: string; family?: string },
  ) => {
    const font = (size: number) => `${set.weight} ${size}px ${set.family ?? style.family}`;
    context.font = font(set.size);
    const width = context.measureText(text).width;
    if (width > at.room) context.font = font(Math.floor((set.size * at.room) / width));
    context.fillStyle = set.color;
    context.fillText(text, from(at.offset), at.y);
  };
  const across = CARD_SIZE - 2 * MARGIN;
  line(
    words.title,
    { offset: 0, y: 180, room: across },
    { size: 80, weight: 600, color: style.ink },
  );
  line(
    words.dates,
    { offset: 0, y: 252, room: across },
    { size: 40, weight: 400, color: style.quiet },
  );
  words.figures.forEach(({ label, value }, index) => {
    const offset = (index % 2) * COLUMN;
    const y = FIRST_ROW + Math.floor(index / 2) * ROW;
    const room = COLUMN - 32;
    line(value, { offset, y, room }, { size: 60, weight: 600, color: style.ink });
    line(label, { offset, y: y + 52, room }, { size: 32, weight: 400, color: style.quiet });
  });
  line(
    "Eulen",
    { offset: 0, y: CARD_SIZE - MARGIN, room: across },
    { size: 44, weight: 500, color: style.ink, family: style.wordmark },
  );
}
