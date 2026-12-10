import { z } from "../../lib/api/zod";
import { type ContentProblem, type Kind, stableJson, unset } from "./kinds";

/**
 * A deck's content, as `eulen-backend` stores and validates it (`writer_content.SlidesContent`;
 * 31-writer-architecture.md §17.2): slides in order, each a title, bullets, at most one diagram (the
 * same block a document holds, drawn by the server) and speaker notes. Pure functions: the editor
 * (`SlidesEditor.tsx`) edits through them.
 */

const diagramSchema = z.object({
  type: z.literal("diagram"),
  format: z.string(),
  spec: z.string(),
});
export type SlideDiagram = z.output<typeof diagramSchema>;

export const slideSchema = z.object({
  title: z.string(),
  bullets: z.array(z.string()).default([]),
  diagram: diagramSchema.nullable().optional(),
  notes: z.string().nullable().optional(),
});
export type Slide = z.output<typeof slideSchema>;

/** `SlidesContent`. */
export const slidesContentSchema = z.object({ slides: z.array(slideSchema).min(1) });
export type SlidesContent = { slides: Slide[] };

/** The backend's bounds (`writer_content.Slide`, `SlidesContent`), held to before a save is sent. */
export const SLIDES_LIMITS = {
  slides: 300,
  title: 200,
  bullets: 50,
  notes: 5_000,
} as const;

/** A text's length in characters (code points), as the backend counts it. */
export function characters(text: string): number {
  return Array.from(text).length;
}

export function slidesProblem(content: SlidesContent): ContentProblem | null {
  if (content.slides.length > SLIDES_LIMITS.slides) {
    return { kind: "tooManySlides", count: content.slides.length };
  }
  for (const [index, slide] of content.slides.entries()) {
    const position = index + 1;
    if (characters(slide.title) > SLIDES_LIMITS.title) {
      return { kind: "slideTitleTooLong", position };
    }
    if (slide.bullets.length > SLIDES_LIMITS.bullets) return { kind: "tooManyBullets", position };
    if (slide.notes != null && characters(slide.notes) > SLIDES_LIMITS.notes) {
      return { kind: "notesTooLong", position };
    }
  }
  return null;
}

/**
 * A slide's value as a string: the same slide whatever order its keys arrived in, with no notes and
 * no diagram the same whether they are absent or null, as the backend's model has them.
 */
export function slideKey(slide: Slide): string {
  return stableJson(
    {
      title: slide.title,
      bullets: slide.bullets,
      diagram: slide.diagram ?? null,
      notes: slide.notes ?? null,
    },
    unset,
  );
}

export const SLIDES_KIND: Kind<SlidesContent, Slide> = {
  kind: "slides",
  parse: (raw) => {
    const parsed = slidesContentSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
  problem: slidesProblem,
  same: (a, b) =>
    a.slides.length === b.slides.length &&
    a.slides.every((slide, index) => {
      const other = b.slides[index];
      return other !== undefined && slideKey(slide) === slideKey(other);
    }),
  units: (content) => content.slides,
  key: slideKey,
  fromUnits: (units) => ({ slides: [...units] }),
};

/** A slide with nothing on it yet. */
export function blankSlide(): Slide {
  return { title: "", bullets: [] };
}

/** A new deck: one blank slide. */
export function emptySlides(): SlidesContent {
  return { slides: [blankSlide()] };
}

/** The deck with one slide changed. */
export function updateSlide(
  content: SlidesContent,
  index: number,
  change: (slide: Slide) => Slide,
): SlidesContent {
  return {
    slides: content.slides.map((slide, at) => (at === index ? change(slide) : slide)),
  };
}

/** The deck with a blank slide after `index`. */
export function insertSlide(content: SlidesContent, after: number): SlidesContent {
  const slides = [...content.slides];
  slides.splice(after + 1, 0, blankSlide());
  return { slides };
}

/** The deck with one slide moved one place earlier (-1) or later (+1); unchanged at either end. */
export function moveSlide(content: SlidesContent, index: number, by: -1 | 1): SlidesContent {
  const target = index + by;
  const moving = content.slides[index];
  const other = content.slides[target];
  if (moving === undefined || other === undefined) return content;
  const slides = [...content.slides];
  slides[target] = moving;
  slides[index] = other;
  return { slides };
}

/** The deck without one slide; a deck keeps at least one. */
export function removeSlide(content: SlidesContent, index: number): SlidesContent {
  if (content.slides.length <= 1) return content;
  return { slides: content.slides.filter((_, at) => at !== index) };
}

/** The deck with `slide` put back at `at` (clamped to the deck's end): a deleted slide's Undo. */
export function restoreSlide(content: SlidesContent, at: number, slide: Slide): SlidesContent {
  const slides = [...content.slides];
  slides.splice(Math.min(Math.max(at, 0), slides.length), 0, slide);
  return { slides };
}

/**
 * The first slide that differs between two versions of a deck, as an index into `after` (its last
 * slide where `after` is the shorter), or null when they are the same: the slide an undo or a redo
 * changed, so the editor can show it.
 */
export function changedSlide(before: SlidesContent, after: SlidesContent): number | null {
  const longest = Math.max(before.slides.length, after.slides.length);
  for (let index = 0; index < longest; index += 1) {
    const a = before.slides[index];
    const b = after.slides[index];
    if (a === undefined || b === undefined || slideKey(a) !== slideKey(b)) {
      return Math.min(index, after.slides.length - 1);
    }
  }
  return null;
}

/** Notes as stored: none rather than an empty text. */
export function notesValue(text: string): string | null {
  return text === "" ? null : text;
}
