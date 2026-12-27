import type { SiteLocale } from "../../locales";
import type { EyePlace } from "./eye";

/**
 * The word whose letters are Eulen's eyes, in each language: the two l's of "I'll" and "Still", and the
 * two alefs of "أنا" ("I"). Both are pairs of upright bars, as the character's eyes are, so a headline can
 * look, blink and wink without a letter being added to it.
 *
 * Each is drawn on its face's own grid, in thousandths of an em: Inter's l and Rubik's alef at 600, a little
 * wider than the letters they stand for, since round ends lose ink. The Arabic word's other ink (the noon and
 * the hamza) is Rubik's own outline; only its two alefs are redrawn as bars, of one height.
 */
export interface WordShape {
  /** What it reads as. */
  text: string;
  /** The drawing's units in one em of the type it stands in. */
  em: number;
  /** How far the word advances the line. */
  width: number;
  /** How far the drawing reaches above the baseline, and below it. */
  rise: number;
  drop: number;
  eyes: readonly [EyePlace, EyePlace];
  /** How far a look carries the eyes, across and down. */
  travel: { x: number; y: number };
  /** The rest of the word: paths, with the transform each is set with. */
  ink: readonly { d: string; transform?: string }[];
}

const NOON =
  "M-4 -5Q-12 -5 -16 0Q-20 5 -20 12L-20 119Q-20 133 -12 138.5Q-4 144 10 144L18 144Q58 144 76 165.5Q94 187 94 231Q94 245 92.5 258.5Q91 272 88 287L71 365Q68 381 74 388.5Q80 396 94 399L160 413Q189 420 196 389L216 289Q221 267 223.5 242Q226 217 226 200Q226 108 180.5 51.5Q135 -5 45 -5ZM137 494Q131 488 121.5 488.5Q112 489 106 495L57 544Q50 551 50 560Q50 569 57 575L106 624Q112 631 121 631Q130 631 136 624L184 575Q201 558 186 543Z";
const HAMZA =
  "M66 667Q56 665 52 669Q48 673 48 681L48 709Q48 720 52 724.5Q56 729 65 731L92 739Q83 748 77.5 761Q72 774 72 790Q72 831 98.5 857.5Q125 884 171 884Q185 884 197.5 881Q210 878 217 874Q230 867 230 856L230 826Q230 813 218 817Q207 823 194 825.5Q181 828 168 828Q148 828 137 819.5Q126 811 126 797Q126 777 148.5 768Q171 759 206 766L239 773Q250 776 254.5 772.5Q259 769 259 760L259 731Q259 716 245 712Z";

/** The noon's joining stroke: its height, which the last alef's lid closes down to. */
const JOIN = 144;

export const WORD_SHAPES: Readonly<Record<SiteLocale, WordShape>> = {
  en: {
    text: "ll",
    em: 1000,
    width: 501,
    rise: 780,
    drop: 60,
    eyes: [
      { cx: 140, cy: -364, hw: 74, hh: 374, shut: 86 },
      { cx: 396, cy: -364, hw: 74, hh: 374, shut: 86 },
    ],
    travel: { x: 50, y: 24 },
    ink: [],
  },
  ar: {
    text: "أنا",
    em: 1000,
    width: 894,
    rise: 1000,
    drop: 60,
    eyes: [
      { cx: 148, cy: -370, hw: 71, hh: 380, floor: -JOIN },
      { cx: 741, cy: -370, hw: 71, hh: 380 },
    ],
    travel: { x: 34, y: 0 },
    ink: [
      { d: NOON, transform: "translate(308 0) scale(1 -1)" },
      { d: `M148 5H333V-${JOIN}H148Z` },
      { d: HAMZA, transform: "translate(588 -110) scale(1 -1)" },
    ],
  },
};
