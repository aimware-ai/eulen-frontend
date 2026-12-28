import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type EyeHost, EyeRig, type Gesture, gestureOffset } from "./rig";
import { POSE_KEYS } from "../../../../src/components/eulen-character/states";

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = vi.fn<() => void>();
      disconnect = vi.fn<() => void>();
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

function host() {
  const draw = vi.fn<EyeHost["draw"]>();
  return { element: document.createElement("div"), centre: () => ({ x: 100, y: 100 }), draw };
}

// A rig opens with motion reduced, so each pose is drawn at once.
describe("EyeRig", () => {
  it("draws on the host that holds it, in the pose it is given", () => {
    const rig = new EyeRig({ lidLeft: 1 });
    const word = host();
    rig.attach(word);
    rig.pose({ smile: 1 });
    expect(word.draw).toHaveBeenLastCalledWith(expect.objectContaining({ lidLeft: 1, smile: 1 }));
  });

  it("keeps its new host when the one before it lets go late", () => {
    const rig = new EyeRig();
    const word = host();
    const scene = host();
    const leaveWord = rig.attach(word);
    const leaveScene = rig.attach(scene);
    leaveWord();
    rig.pose({ lidRight: 1 });
    expect(scene.draw).toHaveBeenLastCalledWith(expect.objectContaining({ lidRight: 1 }));
    expect(word.draw).not.toHaveBeenCalled();

    leaveScene();
    scene.draw.mockClear();
    rig.pose({ lidRight: 0 });
    expect(scene.draw).not.toHaveBeenCalled();
  });

  it("looks toward a place on the page, and straight ahead when there is none", () => {
    const rig = new EyeRig();
    const word = host();
    rig.attach(word);
    rig.lookAt({ kind: "at", point: () => ({ x: 900, y: 100 }) });
    const [looking] = word.draw.mock.lastCall!;
    expect(looking.gazeX).toBeGreaterThan(0.5);
    expect(looking.gazeY).toBeCloseTo(0);
    rig.lookAt({ kind: "at", point: () => null });
    expect(word.draw).toHaveBeenLastCalledWith(expect.objectContaining({ gazeX: 0, gazeY: 0 }));
  });
});

describe("gestures", () => {
  const all: Gesture[] = ["no", "yes", "poke-left", "poke-right", "wink", "blink"];

  it.each(all)("%s starts and ends where the eyes were", (gesture) => {
    const moved = [0, 5_000].flatMap((t) =>
      POSE_KEYS.filter((key) => Math.abs(gestureOffset(gesture, t)[key]) > 1e-9),
    );
    expect(moved).toEqual([]);
  });

  it("shut the eye that was poked for longer than the other", () => {
    const late = gestureOffset("poke-left", 630);
    expect(late.lidLeft).toBe(1);
    expect(late.lidRight).toBe(0);
  });

  it("blinks by itself only for a few seconds after the visitor last did something", () => {
    vi.useFakeTimers();
    let seen: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = vi.fn<() => void>();
        disconnect = vi.fn<() => void>();
        constructor(callback: NonNullable<typeof seen>) {
          seen = callback;
        }
      },
    );
    const rig = new EyeRig();
    const play = vi.spyOn(rig, "play");
    const leave = rig.attach(host());
    rig.setMotion(false);
    seen?.([{ isIntersecting: true }]);
    vi.advanceTimersByTime(4_500);
    expect(play).toHaveBeenCalledWith("blink");
    vi.advanceTimersByTime(500);
    play.mockClear();
    vi.advanceTimersByTime(60_000);
    expect(play).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(4_500);
    expect(play).toHaveBeenCalledWith("blink");
    leave();
    vi.useRealTimers();
  });
});
