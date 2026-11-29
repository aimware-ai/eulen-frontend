import failureUrl from "../../../docs/design/playground/sounds/reference-error-subtle.wav?url";
import processingUrl from "../../../docs/design/playground/sounds/reference-loading-subtle.wav?url";
import successUrl from "../../../docs/design/playground/sounds/reference-success-subtle.wav?url";

/**
 * Eulen's three interface sounds (docs/design/15-sound.md §2, D5): the recordings the founders chose
 * by ear, delivered unchanged. They are 48 kHz, 24-bit stereo PCM WAV, which Web Audio decodes in
 * every supported browser without a codec (§7); they are imported from where they are committed, so
 * there is one copy of each.
 */
export const CUE_URLS = {
  processing: processingUrl,
  success: successUrl,
  failure: failureUrl,
} as const;

export type Cue = keyof typeof CUE_URLS;

export const CUES: readonly Cue[] = ["processing", "success", "failure"];

/** When several cues are asked for together, only the most important one plays (§4). */
export const CUE_PRIORITY: Record<Cue, number> = { processing: 0, success: 1, failure: 2 };
