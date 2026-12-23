import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSearchShortcut } from "./shortcut";

const search = vi.fn<() => void>();

function Page({ on = true }: { on?: boolean }) {
  useSearchShortcut(on ? search : null);
  return (
    <>
      <textarea aria-label="Message" />
      <textarea aria-label="Document" onKeyDown={(event) => event.preventDefault()} />
      {/* As Base UI draws a dialog: the role on a plain element. */}
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role */}
      <div role="dialog" aria-label="Rename">
        <input aria-label="Name" />
      </div>
    </>
  );
}

const press = (name: string, init: Record<string, unknown> = {}) =>
  fireEvent.keyDown(screen.getByRole("textbox", { name }), {
    // An Arabic keyboard's letter on the same key.
    key: "ن",
    code: "KeyK",
    ctrlKey: true,
    ...init,
  });

beforeEach(() => search.mockClear());

describe("the search shortcut", () => {
  it("opens search from a field, on any keyboard, and keeps the key from the browser", () => {
    render(<Page />);
    // `fireEvent` answers false when the key's own action was prevented.
    expect(press("Message")).toBe(false);
    expect(search).toHaveBeenCalledOnce();
  });

  it("leaves the key to a document that has taken it, and to an open dialog", () => {
    render(<Page />);
    press("Document");
    expect(press("Name")).toBe(true);
    expect(search).not.toHaveBeenCalled();
  });

  it("answers no other chord, nor the key held down, nor while it is off", () => {
    const view = render(<Page />);
    press("Message", { shiftKey: true });
    press("Message", { altKey: true });
    press("Message", { ctrlKey: false });
    press("Message", { code: "KeyJ" });
    press("Message", { repeat: true });
    view.rerender(<Page on={false} />);
    press("Message");
    expect(search).not.toHaveBeenCalled();
  });
});
