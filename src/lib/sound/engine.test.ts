import { beforeEach, describe, expect, it } from "vitest";
import type { Cue, CueOptions } from "./cues";
import { GESTURE_MS, OUTCOME_WINDOW_MS, REPEAT_MS, SoundEngine, TAP_HOLD_MS } from "./engine";

/** A controllable clock and timer queue, and a record of what reached the synthesizer. */
function setup() {
  let now = 0;
  let nextId = 1;
  const timers = new Map<number, { at: number; run: () => void }>();
  const played: [Cue, CueOptions][] = [];
  const enabledCalls: boolean[] = [];
  const state = { enabled: true, hidden: false };
  const engine = new SoundEngine({
    play: (cue, options) => played.push([cue, options]),
    setEnabled: (enabled) => enabledCalls.push(enabled),
    now: () => now,
    isHidden: () => state.hidden,
    isEnabled: () => state.enabled,
    setTimer: (run, ms) => {
      const id = nextId++;
      timers.set(id, { at: now + ms, run });
      return id;
    },
    clearTimer: (id) => timers.delete(id),
  });
  /** Moves the clock forward, running every timer that falls due. */
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = [...timers.entries()]
        .filter(([, timer]) => timer.at <= end)
        .toSorted((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]);
      now = due[1].at;
      due[1].run();
    }
    now = end;
  };
  return { engine, played, enabledCalls, state, advance, names: () => played.map(([cue]) => cue) };
}

let t: ReturnType<typeof setup>;

beforeEach(() => {
  t = setup();
});

describe("SoundEngine", () => {
  it("plays a cue with the options it was asked for", () => {
    t.engine.cue("select", { emphasis: "subtle", direction: "back" });
    t.advance(1);
    expect(t.played).toEqual([["select", { emphasis: "subtle", direction: "back" }]]);
  });

  it("plays every cue in the library", () => {
    const cues: Cue[] = [
      "tap",
      "type",
      "select",
      "toggle",
      "open",
      "close",
      "navigate",
      "loading",
      "count",
      "success",
      "warning",
      "error",
      "ready",
      "attention",
    ];
    for (const cue of cues) {
      t.engine.cue(cue);
      t.advance(OUTCOME_WINDOW_MS + 1);
    }
    expect(t.names()).toEqual(cues);
  });

  it("lets a richer cue from the same press replace the tap", () => {
    t.engine.cue("tap");
    t.engine.cue("toggle", { direction: "forward" });
    t.advance(TAP_HOLD_MS + 1);
    expect(t.names()).toEqual(["toggle"]);
  });

  it("keeps the richer cue when a tap arrives after it", () => {
    t.engine.cue("open");
    t.engine.cue("tap");
    t.advance(TAP_HOLD_MS + 1);
    expect(t.names()).toEqual(["open"]);
  });

  it("silences a tap that follows a richer cue within the same gesture", () => {
    t.engine.cue("open");
    t.advance(1);
    t.advance(GESTURE_MS - TAP_HOLD_MS - 10);
    t.engine.cue("tap");
    t.advance(TAP_HOLD_MS + 1);
    expect(t.names()).toEqual(["open"]);
    t.advance(GESTURE_MS);
    t.engine.cue("tap");
    t.advance(TAP_HOLD_MS + 1);
    expect(t.names()).toEqual(["open", "tap"]);
  });

  it("drops the same cue repeated faster than a tick", () => {
    t.engine.cue("select");
    t.advance(1);
    t.advance(REPEAT_MS - 10);
    t.engine.cue("select");
    t.advance(1);
    t.advance(REPEAT_MS);
    t.engine.cue("select");
    t.advance(1);
    expect(t.names()).toEqual(["select", "select"]);
  });

  it("reports one outcome per moment, unless a more urgent one follows", () => {
    t.engine.cue("success");
    t.advance(1);
    t.advance(500);
    t.engine.cue("error");
    t.advance(1);
    t.engine.cue("attention");
    t.advance(1);
    expect(t.names()).toEqual(["success", "attention"]);
    t.advance(OUTCOME_WINDOW_MS);
    t.engine.cue("error");
    t.advance(1);
    expect(t.names()).toEqual(["success", "attention", "error"]);
  });

  it("stays silent while sound is off or the tab is hidden, checked again before playing", () => {
    t.state.enabled = false;
    t.engine.cue("success");
    t.advance(1);
    t.state.enabled = true;
    t.state.hidden = true;
    t.engine.cue("success");
    t.advance(1);
    t.state.hidden = false;
    t.engine.cue("success");
    t.state.hidden = true;
    t.advance(1);
    expect(t.played).toEqual([]);
  });

  it("turning sound off drops a waiting cue and silences the synthesizer at once", () => {
    t.engine.cue("tap");
    t.engine.setEnabled(false);
    t.advance(TAP_HOLD_MS + 1);
    expect(t.played).toEqual([]);
    expect(t.enabledCalls).toEqual([false]);
    t.engine.setEnabled(true);
    expect(t.enabledCalls).toEqual([false, true]);
  });
});
