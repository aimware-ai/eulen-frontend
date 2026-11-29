import { beforeEach, describe, expect, it } from "vitest";
import { CUE_URLS, CUES, type Cue } from "./cues";
import {
  type AudioOutput,
  COALESCE_MS,
  type EngineEnvironment,
  IDLE_SUSPEND_MS,
  QUIET_WINDOW_MS,
  SoundEngine,
  STALE_MS,
} from "./engine";

/** A stand-in audio device that records what would have been played. Buffers are the cue names. */
class FakeOutput implements AudioOutput<string> {
  state = "suspended";
  readonly started: string[] = [];
  readonly stopped: string[] = [];
  closed = false;
  private readonly endedListeners: (() => void)[] = [];

  /** Every sound started so far reaches its end, as a real recording would after a few hundred ms. */
  finishAll() {
    for (const listener of this.endedListeners.splice(0)) listener();
  }
  resume() {
    this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.state = "suspended";
    return Promise.resolve();
  }
  close() {
    this.state = "closed";
    this.closed = true;
    return Promise.resolve();
  }
  decode(data: ArrayBuffer) {
    return Promise.resolve(new TextDecoder().decode(data));
  }
  start(buffer: string, onEnded: () => void) {
    this.started.push(buffer);
    this.endedListeners.push(onEnded);
    return { stop: () => this.stopped.push(buffer) };
  }
}

const CUE_FOR_URL = new Map<string, Cue>(CUES.map((cue) => [CUE_URLS[cue], cue]));

/** A manual clock and timers, so every rule is tested to the millisecond. */
function setup() {
  let time = 1000;
  let nextId = 1;
  const timers = new Map<number, { at: number; run: () => void }>();
  const contexts: FakeOutput[] = [];
  const state = { hidden: false, enabled: true, fetchDelayMs: 0, fetchFails: false };

  const env: EngineEnvironment<string> = {
    createOutput: () => {
      const context = new FakeOutput();
      contexts.push(context);
      return context;
    },
    fetchBytes: (url) =>
      new Promise((resolve, reject) => {
        const finish = () =>
          state.fetchFails
            ? reject(new Error("offline"))
            : resolve(new TextEncoder().encode(CUE_FOR_URL.get(url) ?? url).buffer);
        if (state.fetchDelayMs === 0) finish();
        else env.setTimer(finish, state.fetchDelayMs);
      }),
    now: () => time,
    isHidden: () => state.hidden,
    isEnabled: () => state.enabled,
    setTimer: (run, ms) => {
      const id = nextId++;
      timers.set(id, { at: time + ms, run });
      return id;
    },
    clearTimer: (id) => {
      timers.delete(id);
    },
  };

  /** Moves the clock forward, running due timers and letting promises settle in between. */
  async function advance(ms: number) {
    const end = time + ms;
    for (;;) {
      await Promise.resolve();
      await Promise.resolve();
      const due = [...timers.entries()]
        .filter(([, timer]) => timer.at <= end)
        .toSorted((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]);
      time = Math.max(time, due[1].at);
      due[1].run();
    }
    time = end;
    for (let i = 0; i < 5; i++) await Promise.resolve();
  }

  const engine = new SoundEngine(env);
  const played = () => contexts.flatMap((context) => context.started);
  return { engine, state, contexts, advance, played };
}

let t: ReturnType<typeof setup>;

beforeEach(() => {
  t = setup();
});

describe("SoundEngine", () => {
  it("plays nothing before the first user gesture, and drops what was asked for meanwhile", async () => {
    t.engine.cue("success");
    await t.advance(500);
    expect(t.contexts).toHaveLength(0);

    t.engine.onGesture();
    await t.advance(500);
    expect(t.played()).toEqual([]);
  });

  it("creates the audio context inside the first gesture and plays a cue once", async () => {
    t.engine.onGesture();
    expect(t.contexts).toHaveLength(1);
    expect(t.contexts[0]?.state).toBe("running");

    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual(["success"]);
  });

  it("plays only the most important cue when several arrive together", async () => {
    t.engine.onGesture();
    t.engine.cue("processing");
    t.engine.cue("success");
    t.engine.cue("failure");
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual(["failure"]);
  });

  it("keeps a two-second quiet window after a cue", async () => {
    t.engine.onGesture();
    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);

    await t.advance(1000);
    t.engine.cue("failure");
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual(["success"]);

    await t.advance(QUIET_WINDOW_MS);
    t.engine.cue("failure");
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual(["success", "failure"]);
  });

  it("stays silent while the tab is hidden", async () => {
    t.engine.onGesture();
    t.state.hidden = true;
    t.engine.cue("failure");
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual([]);
  });

  it("drops a cue that becomes hidden before it can play", async () => {
    t.engine.onGesture();
    t.engine.cue("success");
    t.state.hidden = true;
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual([]);
  });

  it("drops a cue that could not play within a second of being asked for", async () => {
    t.state.fetchDelayMs = STALE_MS + 500;
    t.engine.onGesture();
    t.engine.cue("success");
    await t.advance(STALE_MS + 600);
    expect(t.played()).toEqual([]);

    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual(["success"]);
  });

  it("plays nothing and opens no audio device while sound is off", async () => {
    t.state.enabled = false;
    t.engine.onGesture();
    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);
    expect(t.contexts).toHaveLength(0);
    expect(t.played()).toEqual([]);
  });

  it("mutes at once: stops a sound that is ringing and releases the device", async () => {
    t.engine.onGesture();
    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);

    t.state.enabled = false;
    t.engine.mute();

    const [first] = t.contexts;
    expect(first?.stopped).toEqual(["success"]);
    expect(first?.closed).toBe(true);
  });

  it("mutes at once: a cue waiting to play never plays", async () => {
    t.engine.onGesture();
    t.engine.cue("failure");

    t.state.enabled = false;
    t.engine.mute();
    await t.advance(COALESCE_MS + 1);

    expect(t.played()).toEqual([]);
  });

  it("plays again after sound is turned back on, on a fresh audio device", async () => {
    t.engine.onGesture();
    t.state.enabled = false;
    t.engine.mute();

    t.state.enabled = true;
    t.engine.onGesture();
    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);
    expect(t.contexts).toHaveLength(2);
    expect(t.contexts[1]?.started).toEqual(["success"]);
  });

  it("suspends the device after idle and resumes it on the next cue or gesture", async () => {
    t.engine.onGesture();
    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);
    t.contexts[0]?.finishAll();
    await t.advance(IDLE_SUSPEND_MS + 1);
    expect(t.contexts[0]?.state).toBe("suspended");

    t.engine.cue("failure");
    await t.advance(COALESCE_MS + 1);
    expect(t.contexts[0]?.state).toBe("running");
    expect(t.played()).toEqual(["success", "failure"]);
  });

  it("recovers a device the browser interrupted, on the next gesture", () => {
    t.engine.onGesture();
    const [context] = t.contexts;
    if (!context) throw new Error("expected a context");
    context.state = "interrupted";
    t.engine.onGesture();
    expect(context.state).toBe("running");
  });

  it("stays silent, loads nothing and throws nothing where the browser has no audio device", async () => {
    const fetched: string[] = [];
    const engine = new SoundEngine<string>({
      createOutput: () => null,
      fetchBytes: (url) => {
        fetched.push(url);
        return Promise.resolve(new ArrayBuffer(0));
      },
      now: () => 0,
      isHidden: () => false,
      isEnabled: () => true,
      setTimer: (run) => {
        run();
        return 1;
      },
      clearTimer: () => undefined,
    });
    expect(() => {
      engine.onGesture();
      engine.cue("failure");
      engine.mute();
    }).not.toThrow();
    await Promise.resolve();
    expect(fetched).toEqual([]);
  });

  it("leaves no unhandled rejection when the first gesture's load fails, and retries on the next", async () => {
    // Vitest fails the run on any unhandled rejection, so waiting real macrotasks is the check.
    t.state.fetchFails = true;
    t.engine.onGesture();
    // Real macrotasks, so Node reports any rejection nobody handled.
    await new Promise((resolve) => setTimeout(resolve, 20));
    await new Promise((resolve) => setTimeout(resolve, 20));

    t.state.fetchFails = false;
    t.engine.onGesture();
    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual(["success"]);
  });

  it("opens no audio device again when sound is turned off during the first load", async () => {
    t.state.fetchDelayMs = 500;
    t.engine.onGesture();
    t.engine.cue("success");
    await t.advance(COALESCE_MS + 1);

    t.state.enabled = false;
    t.engine.mute();
    await t.advance(600);

    expect(t.contexts).toHaveLength(1);
    expect(t.contexts[0]?.closed).toBe(true);
    expect(t.played()).toEqual([]);
  });

  it("fails quietly when the cue files cannot be loaded", async () => {
    t.state.fetchFails = true;
    t.engine.onGesture();
    t.engine.cue("failure");
    await t.advance(COALESCE_MS + 1);
    expect(t.played()).toEqual([]);
  });
});
