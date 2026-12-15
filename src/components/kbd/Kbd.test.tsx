import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Kbd } from "./Kbd";

describe("Kbd", () => {
  it("draws the key as a kbd hidden from assistive technology", () => {
    render(
      <button type="button" aria-keyshortcuts="Space">
        Show answer <Kbd>Space</Kbd>
      </button>,
    );
    const button = screen.getByRole("button", { name: "Show answer" });
    const cap = button.querySelector("kbd");
    expect(cap).not.toBeNull();
    expect(cap).toHaveAttribute("aria-hidden", "true");
    expect(cap).toHaveTextContent("Space");
  });

  it("keeps a caller's class beside its own", () => {
    const { container } = render(<Kbd className="extra">1</Kbd>);
    expect(container.querySelector("kbd")).toHaveClass("eulen-kbd", "extra");
  });
});
