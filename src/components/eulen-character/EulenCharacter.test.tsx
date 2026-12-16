import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const read = vi.fn<(process: () => void, keepAlive?: boolean) => void>();
const renderStep = vi.fn<(process: () => void, keepAlive?: boolean) => void>();
const cancelFrame = vi.fn<(process: () => void) => void>();
vi.mock("motion", () => ({
  frame: { read, render: renderStep },
  cancelFrame,
  frameData: { timestamp: 0 },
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
    expect([...resting].map((line) => line.style.opacity)).toEqual(["1", "1"]);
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

  it("gives each character its own gradient and mask names", () => {
    const { container } = render(
      <>
        <EulenCharacter state="idle" />
        <EulenCharacter state="idle" />
      </>,
    );
    const ids = [...container.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
