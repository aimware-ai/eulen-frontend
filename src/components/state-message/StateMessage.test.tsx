import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<(name: string) => void>(),
  soundInput: () => "mouse",
}));

const { StateMessage } = await import("./index");
const { Placeholder } = await import("../placeholder");

function renderIn(ui: ReactNode) {
  return render(<I18nProvider locale="en">{ui}</I18nProvider>);
}

describe("StateMessage", () => {
  it("shows an empty view with Eulen's character, heading and action, and announces nothing", () => {
    const { container } = renderIn(
      <StateMessage
        tone="empty"
        title="What are we working on?"
        character="idle"
        action={<button type="button">New chat</button>}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "What are we working on?" }),
    ).toBeVisible();
    const character = container.querySelector(".eulen-character");
    expect(character).toHaveAttribute("data-state", "idle");
    expect(character).toHaveAttribute("data-size", "large");
    expect(character).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("draws a problem's character smaller, and none where none is asked for", () => {
    const { container, rerender } = renderIn(
      <StateMessage
        tone="unavailable"
        title="This conversation isn’t available"
        character="failed"
      />,
    );
    expect(container.querySelector(".eulen-character")).toHaveAttribute("data-size", "medium");
    rerender(
      <I18nProvider locale="en">
        <StateMessage tone="unavailable" title="This conversation isn’t available" />
      </I18nProvider>,
    );
    expect(container.querySelector(".eulen-character")).toBeNull();
  });

  it("announces a failure at once, with its action and copyable reference", () => {
    renderIn(
      <StateMessage
        tone="failure"
        headingLevel={1}
        title="Couldn’t open this conversation"
        action={<button type="button">Try again</button>}
        reference="req_123"
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Couldn’t open this conversation");
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(alert).toHaveTextContent("req_123");
  });
});

describe("Placeholder", () => {
  it("holds a place without being read", () => {
    const { container } = render(<Placeholder variant="rows" count={4} />);
    const placeholder = container.firstElementChild;
    expect(placeholder).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll(".eulen-placeholder-row")).toHaveLength(4);
  });

  it("keeps a picture's proportions", () => {
    const { container } = render(<Placeholder variant="block" ratio={0.75} />);
    expect(container.firstElementChild).toHaveStyle({ aspectRatio: "0.75" });
  });
});
