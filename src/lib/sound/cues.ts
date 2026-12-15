import type { PlayOptions, SoundName, ThemeName } from "cuelume";

/**
 * Eulen's sound library (docs/design/15-sound.md §2): fourteen cues, one per interface job,
 * synthesized live by Cuelume (MIT) in four materials. Components ask for a cue by its job.
 */
export type Cue = Extract<
  SoundName,
  | "tap"
  | "type"
  | "select"
  | "toggle"
  | "open"
  | "close"
  | "navigate"
  | "success"
  | "warning"
  | "error"
  | "loading"
  | "ready"
  | "attention"
  | "count"
>;

export const CUES: readonly Cue[] = [
  "tap",
  "type",
  "select",
  "toggle",
  "open",
  "close",
  "navigate",
  "success",
  "warning",
  "error",
  "loading",
  "ready",
  "attention",
  "count",
];

/** How a cue is shaped for this moment: how much it matters, which way it moved, what did it. */
export type CueOptions = Pick<PlayOptions, "emphasis" | "direction" | "input" | "key" | "duration">;

export type Material = ThemeName;

export const MATERIALS: readonly Material[] = ["default", "mech", "bubble", "press"];

/** Eulen's material (§3): every cue, everywhere in the product. */
export const EULEN_MATERIAL: Material = "bubble";

/**
 * The cues one moment can raise compete, and the most specific plays (§5): a menu item that is chosen
 * also closes its menu, an item that is toggled was also pressed. Outcomes outrank interaction, and a
 * question that blocks the student outranks everything.
 */
export const CUE_RANK: Record<Cue, number> = {
  tap: 0,
  type: 0,
  count: 1,
  navigate: 2,
  close: 3,
  open: 4,
  select: 5,
  toggle: 5,
  loading: 6,
  ready: 6,
  success: 7,
  warning: 7,
  error: 7,
  attention: 8,
};

/** Cues that report what the system did, rather than what the student touched (§2). */
export const OUTCOMES: ReadonlySet<Cue> = new Set<Cue>([
  "success",
  "warning",
  "error",
  "ready",
  "attention",
]);
