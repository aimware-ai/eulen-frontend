import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Download } from "lucide-react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BUTTON_SIZES, BUTTON_VARIANTS, Button, ButtonLink, IconButton } from "./Button";

/** A button whose label changes once it is pressed. */
function Toggle() {
  const [saved, setSaved] = useState(false);
  return <Button onClick={() => setSaved(true)}>{saved ? "Saved" : "Save changes"}</Button>;
}

/** Three buttons, relabeled together when the interface language changes. */
function Relabeled({ language }: { language: "en" | "ar" }) {
  return (
    <>
      <Button>{language === "en" ? "Save" : "حفظ"}</Button>
      <Button>{language === "en" ? "Share" : "مشاركة"}</Button>
      <Button>{language === "en" ? "Delete" : "حذف"}</Button>
    </>
  );
}

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
});

/** What a `ResizeObserver` reports of an element, as far as a button reads it. */
interface SizeReport {
  target: HTMLElement;
  contentRect: { width: number };
}

describe("Button", () => {
  it("is a native button of type button, with every variant and size exposed to the styles", () => {
    render(
      <>
        {BUTTON_VARIANTS.map((variant) =>
          BUTTON_SIZES.map((size) => (
            <Button key={`${variant}-${size}`} variant={variant} size={size}>
              {`${variant} ${size}`}
            </Button>
          )),
        )}
      </>,
    );
    const button = screen.getByRole("button", { name: "accent lg" });
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("data-variant", "accent");
    expect(button).toHaveAttribute("data-size", "lg");
    expect(screen.getAllByRole("button")).toHaveLength(
      BUTTON_VARIANTS.length * BUTTON_SIZES.length,
    );
  });

  it("defaults to a medium primary button", () => {
    render(<Button>Save changes</Button>);
    const button = screen.getByRole("button", { name: "Save changes" });
    expect(button).toHaveAttribute("data-variant", "primary");
    expect(button).toHaveAttribute("data-size", "md");
    expect(button).not.toHaveAttribute("data-static");
  });

  it("submits a form only when asked to", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(event: SubmitEvent) => void>((event) => event.preventDefault());
    render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent)}>
        <Button>Plain</Button>
        <Button type="submit">Send</Button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "Plain" }));
    expect(onSubmit).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("hides decorative icons from assistive technology and marks their side", () => {
    render(
      <Button
        leadingIcon={<Download data-testid="lead" />}
        trailingIcon={<Download data-testid="trail" />}
      >
        Download
      </Button>,
    );
    const lead = screen.getByTestId("lead").parentElement;
    const trail = screen.getByTestId("trail").parentElement;
    expect(lead).toHaveAttribute("aria-hidden", "true");
    expect(lead).toHaveAttribute("data-icon", "start");
    expect(trail).toHaveAttribute("data-icon", "end");
    expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();
  });

  it("while loading: announces the loading label, stays focused and ignores presses", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    function Saving() {
      const [loading, setLoading] = useState(false);
      return (
        <Button
          loading={loading}
          loadingLabel="Saving"
          onClick={() => {
            onClick();
            setLoading(true);
          }}
        >
          Save changes
        </Button>
      );
    }
    render(<Saving />);
    const button = screen.getByRole("button", { name: "Save changes" });
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-loading");
    expect(button).toHaveAccessibleName("Saving");
    expect(button).toHaveFocus();
    expect(button.querySelector(".eulen-spinner")).not.toBeNull();

    await user.click(button);
    await user.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("disables natively, and can stay focusable when disabled", () => {
    render(
      <>
        <Button disabled>Unavailable</Button>
        <Button disabled focusableWhenDisabled>
          Still focusable
        </Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Unavailable" })).toBeDisabled();
    const focusable = screen.getByRole("button", { name: "Still focusable" });
    expect(focusable).toHaveAttribute("aria-disabled", "true");
    act(() => focusable.focus());
    expect(focusable).toHaveFocus();
  });

  it("keeps a name given by the caller", () => {
    render(<Button aria-label="Close panel">×</Button>);
    expect(screen.getByRole("button", { name: "Close panel" })).toBeInTheDocument();
  });

  it("turns its motion off when motion is reduced", () => {
    document.documentElement.setAttribute("data-reduce-motion", "");
    render(<Button>Calm</Button>);
    expect(screen.getByRole("button", { name: "Calm" })).toHaveAttribute("data-reduced-motion");
  });

  it("animates a label change through an inert copy of the previous content", async () => {
    const user = userEvent.setup();
    render(<Toggle />);
    const button = screen.getByRole("button", { name: "Save changes" });
    await user.click(button);
    expect(button).toHaveAccessibleName("Saved");
    const layer = button.querySelector(".eulen-button-morph");
    expect(layer).not.toBeNull();
    expect(layer).toHaveAttribute("aria-hidden", "true");
    expect(layer?.textContent).toBe("Save changes");
    expect(layer?.querySelector("[id]")).toBeNull();
  });

  it("measures every button whose label changed before drawing any of their changes", async () => {
    // A new interface language relabels every button at once. Each button measuring its new width
    // after another has put its previous label on top would make the browser lay out the page again
    // for every button (seconds on a page of hundreds).
    const { rerender } = render(<Relabeled language="en" />);
    const contents = new Set<Element>(document.querySelectorAll(".eulen-button-content"));
    expect(contents.size).toBe(3);
    const steps: ("measure" | "draw")[] = [];
    const record = (step: "measure" | "draw") => {
      if (steps.at(-1) !== step) steps.push(step);
    };
    const getStyle = window.getComputedStyle.bind(window);
    const measured = vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      if (contents.has(element)) record("measure");
      return getStyle(element, pseudo);
    });
    // The content puts the previous label on top by appending it.
    const drawn = [...contents].map((content) => {
      const append = content.append.bind(content);
      return vi.spyOn(content, "append").mockImplementation((...nodes) => {
        record("draw");
        append(...nodes);
      });
    });
    try {
      await act(async () => {
        rerender(<Relabeled language="ar" />);
        await Promise.resolve();
      });
    } finally {
      measured.mockRestore();
      for (const spy of drawn) spy.mockRestore();
    }
    expect(document.querySelectorAll(".eulen-button-morph")).toHaveLength(3);
    // Every previous label goes on top, then every button is measured once: never in turns.
    expect(steps).toEqual(["draw", "measure"]);
  });

  it("leaves no copy on screen when a change fails, and still morphs the next one", async () => {
    const { rerender } = render(<Relabeled language="en" />);
    const [first] = document.querySelectorAll<HTMLElement>(".eulen-button-content");
    if (!first) throw new Error("No button content.");
    // Putting the previous label on top fails once, for one button.
    const append = first.append.bind(first);
    const failing = vi.spyOn(first, "append").mockImplementationOnce(() => {
      throw new Error("The copy could not be placed");
    });
    // The failure is thrown on its own, after the batch, as the observer's own would have been.
    const thrown: unknown[] = [];
    const schedule = globalThis.queueMicrotask.bind(globalThis);
    const caught = vi.spyOn(globalThis, "queueMicrotask").mockImplementation((callback) => {
      schedule(() => {
        try {
          callback();
        } catch (error) {
          thrown.push(error);
        }
      });
    });
    try {
      await act(async () => {
        rerender(<Relabeled language="ar" />);
        await Promise.resolve();
      });
      await act(() => Promise.resolve());
      expect(thrown).toHaveLength(1);
      // The failed button shows its new label alone; the others morph.
      expect(first.querySelector(".eulen-button-morph")).toBeNull();
      expect(first).toHaveTextContent("حفظ");
      expect(document.querySelectorAll(".eulen-button-morph")).toHaveLength(2);

      // It still listens: its next change morphs.
      failing.mockImplementation(append);
      await act(async () => {
        rerender(<Relabeled language="en" />);
        await Promise.resolve();
      });
      expect(first.querySelector(".eulen-button-morph")).not.toBeNull();
    } finally {
      caught.mockRestore();
      failing.mockRestore();
    }
  });

  it("reads its resting size after the browser's own layout, never while mounting", async () => {
    // Reading it while mounting forced a layout of the page before its first paint, once per button:
    // most of the sign-in page's Total Blocking Time (FRONTEND_TECH_STACK.md §8.1 B).
    const observers: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly callback: (entries: SizeReport[]) => void) {}
        observe(target: HTMLElement) {
          observers.push(() =>
            this.callback([{ target, contentRect: { width: target.offsetWidth } }]),
          );
        }
        disconnect() {
          // Nothing is observed once the test ends.
        }
      },
    );
    const getStyle = window.getComputedStyle.bind(window);
    const measured = vi.spyOn(window, "getComputedStyle").mockImplementation(getStyle);
    // Laid out, as a shown button is (jsdom lays nothing out, so every width would read as zero).
    const laidOut = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(80);
    try {
      const { rerender } = render(<Relabeled language="en" />);
      expect(measured).not.toHaveBeenCalled();

      // Relabeled before its first layout: nothing was drawn to move from, so nothing animates.
      await act(async () => {
        rerender(<Relabeled language="ar" />);
        await Promise.resolve();
      });
      expect(document.querySelectorAll(".eulen-button-morph")).toHaveLength(0);

      // The observer's first report, right after layout, is where the size is read.
      act(() => {
        for (const report of observers) report();
      });
      expect(measured).toHaveBeenCalled();

      // From then on a change animates from what is on screen.
      await act(async () => {
        rerender(<Relabeled language="en" />);
        await Promise.resolve();
      });
      expect(document.querySelectorAll(".eulen-button-morph")).toHaveLength(3);
    } finally {
      laidOut.mockRestore();
      measured.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("does not grow from nothing when a hidden button is shown and relabeled at once", async () => {
    const observers: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly callback: (entries: SizeReport[]) => void) {}
        observe(target: HTMLElement) {
          observers.push(() =>
            this.callback([{ target, contentRect: { width: target.offsetWidth } }]),
          );
        }
        disconnect() {
          // Nothing is observed once the test ends.
        }
      },
    );
    const report = () =>
      act(() => {
        for (const each of observers) each();
      });
    // Hidden (`display: none` above the button) until it is shown: no width, then 80 px.
    let shown = false;
    const width = vi
      .spyOn(HTMLElement.prototype, "offsetWidth", "get")
      .mockImplementation(() => (shown ? 80 : 0));
    try {
      const { rerender } = render(<Relabeled language="en" />);
      const measured = vi.spyOn(window, "getComputedStyle");
      report();
      // Reading the style of what is not drawn can apply styles that had just arrived, and resize the
      // button within its own report: WebKit logs that as an error.
      expect(measured).not.toHaveBeenCalled();
      measured.mockRestore();
      const contents = [...document.querySelectorAll<HTMLElement>(".eulen-button-content")];
      expect(contents).toHaveLength(3);

      // Shown and relabeled in the same task, before the observer reports its size: nothing was on
      // screen to move from, so the new label stands at once, with no width eased up from zero.
      shown = true;
      await act(async () => {
        rerender(<Relabeled language="ar" />);
        await Promise.resolve();
      });
      expect(document.querySelectorAll(".eulen-button-morph")).toHaveLength(0);
      for (const content of contents) expect(content.style.width).toBe("");
      expect(contents.map((content) => content.textContent)).toEqual(["حفظ", "مشاركة", "حذف"]);

      // Once it is laid out and reported, its next change morphs from what is on screen.
      report();
      await act(async () => {
        rerender(<Relabeled language="en" />);
        await Promise.resolve();
      });
      expect(document.querySelectorAll(".eulen-button-morph")).toHaveLength(3);
    } finally {
      width.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});

describe("IconButton", () => {
  it("is square and named by its label", () => {
    render(
      <IconButton label="Search" variant="ghost">
        <Download />
      </IconButton>,
    );
    const button = screen.getByRole("button", { name: "Search" });
    expect(button).toHaveAttribute("data-icon-only");
    expect(button.querySelector("svg")?.closest("[aria-hidden='true']")).not.toBeNull();
  });

  it("keeps its name while loading", () => {
    render(
      <IconButton label="Refresh" loading>
        <Download />
      </IconButton>,
    );
    const button = screen.getByRole("button", { name: "Refresh" });
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});

describe("ButtonLink", () => {
  it("is a real link with the button's look", () => {
    render(
      <ButtonLink href="/guide" variant="outline" size="sm">
        Read the guide
      </ButtonLink>,
    );
    const link = screen.getByRole("link", { name: "Read the guide" });
    expect(link).toHaveAttribute("href", "/guide");
    expect(link).toHaveClass("eulen-button");
    expect(link).toHaveAttribute("data-variant", "outline");
    expect(link).toHaveAttribute("data-size", "sm");
  });

  it("renders a router link through render", () => {
    render(
      <ButtonLink
        href="/pricing"
        render={({ children, ...props }) => (
          <a {...props} data-router="">
            {children}
          </a>
        )}
        trailingIcon={<Download />}
      >
        Plans
      </ButtonLink>,
    );
    const link = screen.getByRole("link", { name: "Plans" });
    expect(link).toHaveAttribute("data-router");
    expect(link).toHaveAttribute("href", "/pricing");
  });
});
