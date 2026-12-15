/**
 * A long job's answer arrives all at once, right before its end (20-chat.md §20, T7; §21): it is
 * revealed calmly in place, as a streamed answer is, then the stored message takes its place. Shared by
 * Deep research and Council.
 */

/** The fewest and most milliseconds a report takes to appear, and its pace in between. */
const REVEAL_MIN_MS = 1_200;
const REVEAL_MAX_MS = 4_000;
const REVEAL_MS_PER_CHARACTER = 0.35;

/**
 * How long a report of `length` characters takes to appear: about as long as reading its first lines,
 * never long enough to keep the student waiting for words that are already here. Instant when motion is
 * reduced, or when nobody is looking.
 */
export function revealDuration(length: number, reduced: boolean, hidden: boolean): number {
  if (reduced || hidden) return 0;
  return Math.round(
    Math.min(REVEAL_MAX_MS, Math.max(REVEAL_MIN_MS, length * REVEAL_MS_PER_CHARACTER)),
  );
}

/**
 * The part of `text` shown `elapsed` ms into a reveal of `duration` ms: a share of it by time, ended at
 * a word's end, so a word is never cut (Arabic letters stay joined) and the renderer is never handed half
 * a markdown token more often than a stream would hand it one.
 */
export function revealedText(text: string, elapsed: number, duration: number): string {
  if (duration <= 0 || elapsed >= duration) return text;
  const share = Math.max(0, elapsed) / duration;
  const end = Math.floor(text.length * share);
  if (end >= text.length) return text;
  const space = text.lastIndexOf(" ", end);
  const newline = text.lastIndexOf("\n", end);
  return text.slice(0, Math.max(space, newline, 0));
}
