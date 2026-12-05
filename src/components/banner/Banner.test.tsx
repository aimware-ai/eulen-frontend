import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue }));

const { Banner } = await import("./index");

beforeEach(() => {
  cue.mockClear();
});

describe("Banner", () => {
  it("states a limit politely, with its action, and sounds `warning`", () => {
    render(
      <Banner tone="warning" action={<button type="button">See plans</button>}>
        You’ve used most of today’s allowance.
      </Banner>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("You’ve used most of today’s allowance.");
    expect(screen.getByRole("button", { name: "See plans" })).toBeInTheDocument();
    expect(cue).toHaveBeenCalledWith("warning");
  });

  it("states a refusal at once and sounds `error`, again when a warning becomes one", () => {
    const { rerender } = render(<Banner tone="warning">Reconnecting…</Banner>);
    rerender(<Banner tone="failure">Eulen can’t connect right now.</Banner>);
    expect(screen.getByRole("alert")).toHaveTextContent("Eulen can’t connect right now.");
    expect(cue).toHaveBeenLastCalledWith("error");
  });
});
