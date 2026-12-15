import { CUE_RANK, type Cue, type CueOptions, OUTCOMES } from "./cues";

/** A tap waits this long for a richer cue from the same press (a menu opens a frame after it). */
export const TAP_HOLD_MS = 24;
/** A tap this soon after a richer cue belongs to the same gesture and stays silent. */
export const GESTURE_MS = 250;
/** The same cue again this soon is dropped, so a dragged control ticks instead of buzzing. */
export const REPEAT_MS = 50;
/** After an outcome plays, outcomes of no higher rank stay silent this long: one report per moment. */
export const OUTCOME_WINDOW_MS = 2000;

export interface SoundEnvironment {
  /** Plays a cue now (Cuelume's `play`). */
  play(cue: Cue, options: CueOptions): void;
  /** Turns the synthesizer on or off; off silences anything ringing at once. */
  setEnabled(enabled: boolean): void;
  now(): number;
  isHidden(): boolean;
  isEnabled(): boolean;
  setTimer(run: () => void, ms: number): number;
  clearTimer(id: number): void;
}

interface Request {
  cue: Cue;
  options: CueOptions;
}

/**
 * Decides which requested cues play (15-sound.md §5): nothing while sound is off or the tab is hidden;
 * one cue per gesture, the most specific; no repeats faster than a tick; one outcome per moment.
 */
export class SoundEngine {
  private pending: Request | null = null;
  private timer: number | null = null;
  private lastRichAt = Number.NEGATIVE_INFINITY;
  private lastOutcome: { at: number; rank: number } = { at: Number.NEGATIVE_INFINITY, rank: -1 };
  private readonly lastPlayed = new Map<Cue, number>();

  constructor(private readonly env: SoundEnvironment) {}

  /** Asks for a cue. It plays at most once, within a frame, and only if the rules allow it. */
  cue(cue: Cue, options: CueOptions = {}): void {
    if (!this.audible()) return;
    const waiting = this.pending;
    if (waiting && CUE_RANK[waiting.cue] > CUE_RANK[cue]) return;
    this.pending = { cue, options };
    // A tap waits for a richer cue of the same press; anything richer plays on the next tick.
    if (cue === "tap" && waiting) return;
    if (this.timer !== null) this.env.clearTimer(this.timer);
    this.timer = this.env.setTimer(() => this.flush(), cue === "tap" ? TAP_HOLD_MS : 0);
  }

  /** Sound turned on or off. Off silences what is ringing and drops what is waiting. */
  setEnabled(enabled: boolean): void {
    if (!enabled) {
      this.pending = null;
      if (this.timer !== null) this.env.clearTimer(this.timer);
      this.timer = null;
    }
    this.env.setEnabled(enabled);
  }

  private audible(): boolean {
    return this.env.isEnabled() && !this.env.isHidden();
  }

  private flush(): void {
    this.timer = null;
    const request = this.pending;
    this.pending = null;
    if (!request || !this.audible()) return;
    const { cue, options } = request;
    const now = this.env.now();
    const rank = CUE_RANK[cue];
    if (cue === "tap" && now - this.lastRichAt < GESTURE_MS) return;
    if (now - (this.lastPlayed.get(cue) ?? Number.NEGATIVE_INFINITY) < REPEAT_MS) return;
    if (
      OUTCOMES.has(cue) &&
      now - this.lastOutcome.at < OUTCOME_WINDOW_MS &&
      rank <= this.lastOutcome.rank
    ) {
      return;
    }
    this.lastPlayed.set(cue, now);
    if (rank > CUE_RANK.type) this.lastRichAt = now;
    if (OUTCOMES.has(cue)) this.lastOutcome = { at: now, rank };
    this.env.play(cue, options);
  }
}
