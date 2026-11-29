import { CUE_PRIORITY, CUE_URLS, CUES, type Cue } from "./cues";

/** Cues asked for this close together are one moment: only the most important plays. */
export const COALESCE_MS = 60;
/** After a cue plays, nothing else plays for this long (15-sound.md §4). */
export const QUIET_WINDOW_MS = 2000;
/** A cue that cannot play within this long of being asked for is dropped, never played late (§5). */
export const STALE_MS = 1000;
/** With nothing playing for this long, the audio device is suspended (§7). */
export const IDLE_SUSPEND_MS = 30_000;

/** A sound that has started; stopping it silences it at once. */
export interface PlayingSound {
  stop(): void;
}

/**
 * The audio device, as the engine needs it. In the browser it wraps a Web Audio `AudioContext`
 * (`sound.tsx`); tests supply their own. `state` follows `AudioContext.state`, which some browsers
 * also set to "interrupted" (a phone call, the device sleeping).
 */
export interface AudioOutput<Buffer> {
  readonly state: string;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
  decode(data: ArrayBuffer): Promise<Buffer>;
  /** Starts a decoded sound; `onEnded` runs when it finishes on its own. */
  start(buffer: Buffer, onEnded: () => void): PlayingSound;
}

export interface EngineEnvironment<Buffer> {
  /** Opens the audio device, or returns `null` where the browser has none or refuses one. */
  createOutput(): AudioOutput<Buffer> | null;
  fetchBytes(url: string): Promise<ArrayBuffer>;
  now(): number;
  isHidden(): boolean;
  isEnabled(): boolean;
  setTimer(run: () => void, ms: number): number;
  clearTimer(id: number): void;
}

interface Request {
  cue: Cue;
  at: number;
}

/**
 * Plays Eulen's three cues under the approved rules (15-sound.md §4–§7): nothing before the first
 * user gesture; nothing while the tab is hidden or sound is off; one cue per moment (the most
 * important), then a two-second quiet window; stale cues dropped; no queue that could pile up into a
 * burst; the device suspended after idle and resumed on use; turning sound off mutes at once.
 */
export class SoundEngine<Buffer> {
  private output: AudioOutput<Buffer> | null = null;
  private unlocked = false;
  private readonly buffers = new Map<Cue, Buffer>();
  private loading: Promise<void> | null = null;
  private pending: Request[] = [];
  private flushTimer: number | null = null;
  private idleTimer: number | null = null;
  private lastPlayedAt = Number.NEGATIVE_INFINITY;
  private readonly playing = new Set<PlayingSound>();

  constructor(private readonly env: EngineEnvironment<Buffer>) {}

  /**
   * Called on every user gesture (pointer or key). The first one opens the audio device inside the
   * gesture, as browsers require, and starts decoding the cues; later ones resume a device the
   * browser suspended or interrupted (sleep, backgrounding, a phone call).
   */
  onGesture(): void {
    this.unlocked = true;
    if (!this.env.isEnabled()) return;
    const output = this.ensureOutput();
    if (!output) return;
    if (output.state !== "running") output.resume().catch(() => undefined);
    this.loading ??= this.startLoad(output);
  }

  /** Asks for a cue. It plays at most once, and only if every rule allows it. */
  cue(cue: Cue): void {
    if (!this.allowed()) return;
    this.pending.push({ cue, at: this.env.now() });
    this.flushTimer ??= this.env.setTimer(() => {
      this.flushTimer = null;
      void this.flush();
    }, COALESCE_MS);
  }

  /** Sound turned off: silence what is ringing, drop what is waiting, release the audio device. */
  mute(): void {
    this.pending = [];
    if (this.flushTimer !== null) this.env.clearTimer(this.flushTimer);
    this.flushTimer = null;
    this.clearIdleTimer();
    for (const sound of this.playing) {
      try {
        sound.stop();
      } catch {
        // Already stopped.
      }
    }
    this.playing.clear();
    const output = this.output;
    this.output = null;
    // Decoded cues outlive the device; any unfinished load restarts on the next device.
    this.loading = this.buffers.size === CUES.length ? Promise.resolve() : null;
    if (output) output.close().catch(() => undefined);
  }

  private allowed(): boolean {
    return (
      this.unlocked &&
      this.env.isEnabled() &&
      !this.env.isHidden() &&
      this.env.now() - this.lastPlayedAt >= QUIET_WINDOW_MS
    );
  }

  private async flush(): Promise<void> {
    const requests = this.pending;
    this.pending = [];
    const chosen = requests.reduce<Request | null>(
      (best, request) =>
        best === null || CUE_PRIORITY[request.cue] > CUE_PRIORITY[best.cue] ? request : best,
      null,
    );
    if (!chosen || !this.allowed()) return;

    const output = this.ensureOutput();
    if (!output) return;
    try {
      await (this.loading ?? this.startLoad(output));
    } catch {
      // The cue files could not be loaded; sound is the third channel, so nothing is lost.
      // `startLoad` has already cleared the failed load, so the next gesture or cue tries again.
      return;
    }
    // The rules are checked again: decoding takes time, and things may have changed meanwhile.
    // Nothing reopens the device here: if sound was turned off meanwhile, it stays released.
    const buffer = this.buffers.get(chosen.cue);
    if (buffer === undefined || !this.allowed() || this.env.now() - chosen.at > STALE_MS) return;
    const current = this.output;
    if (!current) return;
    this.play(current, buffer);
  }

  /**
   * Starts loading the cues and records the load as the current one. Its failure is handled here,
   * where the promise is created, so no rejection goes unhandled; a failed load is forgotten only if
   * it is still the current one, so a stale failure never clears a newer load.
   */
  private startLoad(output: AudioOutput<Buffer>): Promise<void> {
    const loading = this.load(output);
    this.loading = loading;
    loading.catch(() => {
      if (this.loading === loading) this.loading = null;
    });
    return loading;
  }

  private play(output: AudioOutput<Buffer>, buffer: Buffer): void {
    if (output.state !== "running") output.resume().catch(() => undefined);
    const sound = output.start(buffer, () => this.playing.delete(sound));
    this.playing.add(sound);
    this.lastPlayedAt = this.env.now();
    this.scheduleIdleSuspend();
  }

  /** The open audio device, opening one if needed; `null` where sound is unavailable. */
  private ensureOutput(): AudioOutput<Buffer> | null {
    this.output ??= this.env.createOutput();
    return this.output;
  }

  private async load(output: AudioOutput<Buffer>): Promise<void> {
    await Promise.all(
      CUES.filter((cue) => !this.buffers.has(cue)).map(async (cue) => {
        const bytes = await this.env.fetchBytes(CUE_URLS[cue]);
        this.buffers.set(cue, await output.decode(bytes));
      }),
    );
  }

  private scheduleIdleSuspend(): void {
    this.clearIdleTimer();
    this.idleTimer = this.env.setTimer(() => {
      this.idleTimer = null;
      if (this.playing.size === 0) this.output?.suspend().catch(() => undefined);
    }, IDLE_SUSPEND_MS);
  }

  private clearIdleTimer(): void {
    if (this.idleTimer !== null) this.env.clearTimer(this.idleTimer);
    this.idleTimer = null;
  }
}
