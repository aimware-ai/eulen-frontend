import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const frameData = { timestamp: 0 };
const read = vi.fn<(process: () => void, keepAlive?: boolean) => void>();
const renderStep = vi.fn<(process: () => void, keepAlive?: boolean) => void>();
const cancelFrame = vi.fn<(process: () => void) => void>();
vi.mock("motion", () => ({
  frame: { read, render: renderStep },
  cancelFrame,
  frameData,
  MotionGlobalConfig: { skipAnimations: false },
}));

const { EulenCharacter } = await import("./index");

beforeEach(() => {
  read.mockClear();
  renderStep.mockClear();
  cancelFrame.mockClear();
});

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
});

/** Runs frames until the character stops asking for them, or `limit` ms pass; returns the time. */
function runFrames(limit: number): number {
  const step = renderStep.mock.calls.at(-1)?.[0];
  const readStep = read.mock.calls.at(-1)?.[0];
  if (step === undefined || readStep === undefined) return 0;
  const stopsBefore = cancelFrame.mock.calls.length;
  for (let at = 0; at <= limit; at += 1_000 / 60) {
    frameData.timestamp += 1_000 / 60;
    readStep();
    step();
    if (cancelFrame.mock.calls.length > stopsBefore) return at;
  }
  return limit;
}

describe("EulenCharacter", () => {
  it("is decorative by default: hidden from assistive technology", () => {
    const { container } = render(<EulenCharacter state="idle" />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("role");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("is an image with its name where it carries meaning", () => {
    render(<EulenCharacter state="thinking" label="Eulen is thinking" />);
    expect(screen.getByRole("img", { name: "Eulen is thinking" })).toBeInTheDocument();
  });

  it("states its state and size, and follows a new state", () => {
    const { container, rerender } = render(<EulenCharacter state="idle" size="large" />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("data-state", "idle");
    expect(svg).toHaveAttribute("data-size", "large");
    rerender(<EulenCharacter state="working" size="large" />);
    expect(svg).toHaveAttribute("data-state", "working");
  });

  it("draws each state's still pose before anything moves", () => {
    const { container } = render(<EulenCharacter state="sleeping" />);
    const resting = container.querySelectorAll<SVGPathElement>(
      ".eulen-character-closed:not(.eulen-character-content)",
    );
    expect([...resting].map((line) => line.getAttribute("opacity"))).toEqual(["1", "1"]);
  });

  it("writes no style attribute into its markup, which the site's content policy refuses", () => {
    for (const state of ["idle", "sleeping", "completed"] as const) {
      expect(renderToString(<EulenCharacter state={state} />)).not.toMatch(/\sstyle=/);
    }
  });

  it("moves on Motion's frame loop, and stops when it leaves", () => {
    const { unmount } = render(<EulenCharacter state="idle" />);
    expect(read).toHaveBeenCalledWith(expect.any(Function), true);
    expect(renderStep).toHaveBeenCalledWith(expect.any(Function), true);
    unmount();
    expect(cancelFrame).toHaveBeenCalledTimes(2);
  });

  it("holds still under Eulen's reduce-motion setting: no frame loop at all", () => {
    document.documentElement.setAttribute("data-reduce-motion", "");
    render(<EulenCharacter state="thinking" ambient="loop" />);
    expect(read).not.toHaveBeenCalled();
    expect(renderStep).not.toHaveBeenCalled();
  });

  it("draws thinking's three dots, and says how long their bounce may run", () => {
    const { container, rerender } = render(<EulenCharacter state="thinking" ambient="loop" />);
    const svg = container.querySelector("svg")!;
    expect(svg.querySelectorAll(".eulen-character-dot")).toHaveLength(3);
    expect(svg).toHaveAttribute("data-motion", "loop");
    rerender(<EulenCharacter state="thinking" />);
    expect(svg).toHaveAttribute("data-motion", "brief");
    rerender(<EulenCharacter state="thinking" beat={null} />);
    expect(svg).toHaveAttribute("data-motion", "paced");
  });

  it("gives each character its own mask names", () => {
    const { container } = render(
      <>
        <EulenCharacter state="idle" />
        <EulenCharacter state="idle" />
      </>,
    );
    const ids = [...container.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  describe("paced by a beat", () => {
    it("holds still on arrival, then plays its state's motion when the beat moves on", () => {
      const { rerender } = render(<EulenCharacter state="working" beat={null} />);
      // Its first frame finds nothing to move, and it stops.
      expect(runFrames(2_000)).toBeLessThan(100);
      rerender(<EulenCharacter state="working" beat={1} />);
      // The beat plays the state's motion, briefly: it moves for seconds, then stops within 5 s.
      const moved = runFrames(10_000);
      expect(moved).toBeGreaterThan(3_000);
      expect(moved).toBeLessThan(5_000);
    });

    it("plays its motion when its state changes while it is shown", () => {
      const { rerender } = render(<EulenCharacter state="thinking" beat={null} />);
      expect(runFrames(2_000)).toBeLessThan(100);
      rerender(<EulenCharacter state="listening" beat={null} />);
      expect(runFrames(10_000)).toBeGreaterThan(3_000);
    });

    it("without a beat, plays its state's motion on arrival", () => {
      render(<EulenCharacter state="working" />);
      expect(runFrames(10_000)).toBeGreaterThan(3_000);
    });
  });
});
