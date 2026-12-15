import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue }));

const { Banner } = await import("./index");

beforeEach(() => {
  cue.mockClear();
});

describe("Banner", () => {
  it("draws nothing while there is nothing to say", () => {
    const { container } = render(<Banner tone={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("is read, not heard, when it is already showing as its surface opens", () => {
    render(<Banner tone="failure">Eulen can’t connect right now.</Banner>);
    expect(screen.getByRole("alert")).toHaveTextContent("Eulen can’t connect right now.");
    expect(cue).not.toHaveBeenCalled();
  });

  it("states a limit politely when it appears, with its action, and sounds `warning`", () => {
    const { rerender } = render(<Banner tone={null} />);
    rerender(
      <Banner tone="warning" action={<button type="button">See plans</button>}>
        You’ve used most of today’s allowance.
      </Banner>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("You’ve used most of today’s allowance.");
    expect(screen.getByRole("button", { name: "See plans" })).toBeInTheDocument();
    expect(cue).toHaveBeenCalledWith("warning");
  });

  it("sounds `error` when a warning becomes a refusal", () => {
    const { rerender } = render(<Banner tone="warning">Reconnecting…</Banner>);
    rerender(<Banner tone="failure">Eulen can’t connect right now.</Banner>);
    expect(screen.getByRole("alert")).toHaveTextContent("Eulen can’t connect right now.");
    expect(cue).toHaveBeenLastCalledWith("error");
    expect(cue).toHaveBeenCalledTimes(1);
  });
});
