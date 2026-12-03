import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ItemHighlight } from "./ItemHighlight";

/**
 * The sliding highlight over focusable options (09-motion.md §4.10). jsdom lays nothing out, so each
 * option is given a place: 44 px rows, one under the other, inside the list.
 */

const TINT = ["data-variant"];

function List({ unavailable = "" }: { unavailable?: string }) {
  return (
    <div data-testid="list">
      <ItemHighlight
        items=".option"
        pointable={(option) => option.dataset.name !== unavailable}
        attributes={TINT}
      />
      {["One", "Two", "Three"].map((name) => (
        <button key={name} type="button" className="option" data-name={name}>
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}

function laidOut(unavailable = "") {
  render(<List unavailable={unavailable} />);
  const list = screen.getByTestId("list");
  const options = screen.getAllByRole("button");
  options.forEach((option, index) => {
    Object.defineProperties(option, {
      offsetParent: { get: () => list },
      offsetLeft: { get: () => 4 },
      offsetTop: { get: () => 4 + index * 46 },
      offsetWidth: { get: () => 200 },
      offsetHeight: { get: () => 44 },
    });
  });
  const surface = list.querySelector<HTMLElement>(".eulen-highlight");
  if (!surface) throw new Error("no highlight");
  return { list, options, surface };
}

describe("ItemHighlight", () => {
  it("is hidden from assistive technology and unlit until an option is reached", () => {
    const { surface } = laidOut();
    expect(surface).toHaveAttribute("aria-hidden", "true");
    expect(surface).not.toHaveAttribute("data-visible");
  });

  it("fades in on the first option the pointer reaches, then glides to the next", () => {
    const { list, options, surface } = laidOut();
    fireEvent.pointerEnter(list);
    fireEvent.pointerOver(options[0]!);
    expect(surface).toHaveAttribute("data-visible");
    expect(surface).toHaveAttribute("data-instant");
    expect(surface.style.translate).toBe("4px 4px");
    expect(surface.style.width).toBe("200px");
    expect(surface.style.height).toBe("44px");

    // The pointer over the words inside an option is over the option.
    fireEvent.pointerOver(options[2]!.firstElementChild!);
    expect(surface).not.toHaveAttribute("data-instant");
    expect(surface.style.translate).toBe("4px 96px");
  });

  it("holds its option between options and over one the pointer cannot take", () => {
    const { list, options, surface } = laidOut("Two");
    fireEvent.pointerEnter(list);
    fireEvent.pointerOver(options[0]!);
    fireEvent.pointerOver(list);
    expect(surface.style.translate).toBe("4px 4px");
    fireEvent.pointerOver(options[1]!);
    expect(surface.style.translate).toBe("4px 4px");
    expect(surface).toHaveAttribute("data-visible");
  });

  it("fades out where it is when the pointer leaves, and glides from there to the next option", () => {
    const { list, options, surface } = laidOut();
    fireEvent.pointerEnter(list);
    fireEvent.pointerOver(options[0]!);
    fireEvent.pointerLeave(list);
    expect(surface).not.toHaveAttribute("data-visible");
    expect(surface.style.translate).toBe("4px 4px");

    fireEvent.pointerEnter(list);
    fireEvent.pointerOver(options[1]!);
    expect(surface).toHaveAttribute("data-visible");
    expect(surface).not.toHaveAttribute("data-instant");
    expect(surface.style.translate).toBe("4px 50px");
  });

  it("follows keyboard focus, even onto an option the pointer cannot take", () => {
    const { options, surface } = laidOut("Two");
    options[1]!.focus();
    expect(surface).toHaveAttribute("data-visible");
    expect(surface.style.translate).toBe("4px 50px");
    options[2]!.focus();
    expect(surface.style.translate).toBe("4px 96px");
  });

  it("goes back to the keyboard's option when the pointer leaves, and out when focus leaves", () => {
    const { list, options, surface } = laidOut();
    options[0]!.focus();
    fireEvent.pointerEnter(list);
    fireEvent.pointerOver(options[2]!);
    expect(surface.style.translate).toBe("4px 96px");
    fireEvent.pointerLeave(list);
    expect(surface.style.translate).toBe("4px 4px");
    expect(surface).toHaveAttribute("data-visible");

    options[0]!.blur();
    expect(surface).not.toHaveAttribute("data-visible");
  });

  it("takes the tint of the option it is on, as the option's tint changes", async () => {
    const { list, options, surface } = laidOut();
    fireEvent.pointerEnter(list);
    fireEvent.pointerOver(options[0]!);
    expect(surface).not.toHaveAttribute("data-variant");
    options[0]!.dataset.variant = "band";
    // The change is seen by a MutationObserver, after this task.
    await Promise.resolve();
    expect(surface).toHaveAttribute("data-variant", "band");
  });

  it("settles on a tinted option: its own tint does not set it moving again", async () => {
    const { list, options, surface } = laidOut();
    options[1]!.dataset.variant = "band";
    fireEvent.pointerEnter(list);
    fireEvent.pointerOver(options[1]!);
    expect(surface).toHaveAttribute("data-variant", "band");
    // Were the surface's own change observed as a move, this task would never come.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(surface.style.translate).toBe("4px 50px");
  });
});
