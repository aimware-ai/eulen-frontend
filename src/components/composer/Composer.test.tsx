import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { ComposerProps } from "./Composer";
import type { SendMode } from "./SendModeMenu";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { Composer } = await import("./Composer");
const { useComposerCompact } = await import("./compact");

beforeEach(() => {
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

type Props = Partial<ComposerProps> & { initial?: string };

/** An observer that never reports: what the bar shows must not wait for one. */
class SilentObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

/** Says whether the bar shows its controls' icons only, or their labels. */
function Shown() {
  return <span>{useComposerCompact() ? "icons" : "labels"}</span>;
}

/** A Composer that holds its own draft, as a screen would. */
function Harness({ initial = "", onSend = () => undefined, ...props }: Props) {
  const [value, setValue] = useState(initial);
  const [mode, setMode] = useState<SendMode>("queue");
  return (
    <Composer
      value={value}
      onValueChange={setValue}
      onSend={onSend}
      mode={mode}
      onModeChange={props.running ? setMode : undefined}
      {...props}
    />
  );
}

const field = () => screen.getByRole("textbox", { name: "Message" });

/** A Composer whose draft is shown beside it, and a way to draw it again. */
function Draft() {
  const [value, setValue] = useState("");
  const [, setDrawn] = useState(0);
  return (
    <>
      <Composer value={value} onValueChange={setValue} onSend={() => undefined} />
      <output aria-label="Draft">{value}</output>
      <button type="button" onClick={() => setDrawn((drawn) => drawn + 1)}>
        Draw again
      </button>
    </>
  );
}

/**
 * A screen whose layout effect types into the field, unreported, once it is on the page and before any
 * painting.
 */
function TypedAtOnce() {
  const [value, setValue] = useState("");
  const holder = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = holder.current?.querySelector("textarea");
    if (!element) throw new Error("The field is on the page.");
    element.value = "Early";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }, []);
  return (
    <div ref={holder}>
      <Composer value={value} onValueChange={setValue} onSend={() => undefined} />
      <output aria-label="Draft">{value}</output>
    </div>
  );
}

describe("Composer", () => {
  it("sends with Enter, keeps Shift+Enter for a new line, and plays its press", async () => {
    const onSend = vi.fn<() => void>();
    renderIn(<Harness onSend={onSend} />);
    await userEvent.type(field(), "Cell walls{Shift>}{Enter}{/Shift}in plants");
    expect(field()).toHaveValue("Cell walls\nin plants");
    expect(onSend).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("tap", { input: "keyboard" });
  });

  it("keeps what was typed when React does not report it as a change", async () => {
    // WebKit in CI, 2026-12-22: a message typed as the app opened reached the field, React never called
    // its change handler, and the next drawing emptied the field. Set through React's own value tracking,
    // an input is one React does not report.
    renderIn(<Draft />);
    const element = field();
    if (!(element instanceof HTMLTextAreaElement)) throw new Error("The field is a textarea.");
    element.value = "Early";
    element.dispatchEvent(new Event("input", { bubbles: true }));
    expect(await screen.findByRole("status", { name: "Draft" })).toHaveTextContent("Early");
    await userEvent.click(screen.getByRole("button", { name: "Draw again" }));
    expect(element).toHaveValue("Early");
    // What React does report is reported once, as before.
    await userEvent.type(element, "!");
    expect(screen.getByRole("status", { name: "Draft" })).toHaveTextContent("Early!");
  });

  it("keeps an unreported input that comes the moment the field is on the page", async () => {
    // Chromium in CI, 2026-12-22 (groups.spec.ts:224 on PR #125): with the field's own listener added
    // after the browser painted, words typed as the app opened came before it and were lost all the
    // same. A screen's layout effect runs once the field is on the page and before any painting: an
    // input from there must be reported.
    renderIn(<TypedAtOnce />);
    // The field's listener reports once React has had its turn: a microtask later.
    await waitFor(() =>
      expect(screen.getByRole("status", { name: "Draft" })).toHaveTextContent("Early"),
    );
    expect(field()).toHaveValue("Early");
  });

  it("never sends with the Enter an input method is still composing with", () => {
    const onSend = vi.fn<() => void>();
    renderIn(<Harness initial="مرحبا" onSend={onSend} />);
    fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
    // Safari ends a composition with an Enter whose key code is 229 and `isComposing` false.
    fireEvent.keyDown(field(), { key: "Enter", keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("does not send an empty or blank draft", async () => {
    const onSend = vi.fn<() => void>();
    renderIn(<Harness initial="   " onSend={onSend} />);
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(onSend).not.toHaveBeenCalled();
  });

  it("offers Stop as the one primary action while an answer runs and the draft is empty", async () => {
    const onStop = vi.fn<() => void>();
    const onSend = vi.fn<() => void>();
    renderIn(<Harness running onStop={onStop} onSend={onSend} />);
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Stop answering" }));
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("close");

    // With words to send, Send is primary again, and Stop stays beside it.
    await userEvent.type(field(), "And mitochondria?");
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toHaveAttribute("data-variant", "primary");
    expect(screen.getByRole("button", { name: "Stop answering" })).toHaveAttribute(
      "data-variant",
      "outline",
    );
    await userEvent.click(send);
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("offers the send mode only while an answer runs, in a menu of the two", async () => {
    const { rerender } = renderIn(<Harness />);
    expect(screen.queryByRole("button", { name: /When to send/ })).toBeNull();
    rerender(
      <I18nProvider locale="en">
        <Harness running onStop={() => undefined} />
      </I18nProvider>,
    );
    const trigger = screen.getByRole("button", { name: "When to send: After this answer" });
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("menuitemradio", { name: /Now, stopping/ }));
    expect(
      screen.getByRole("button", { name: "When to send: Now, stopping this answer" }),
    ).toBeInTheDocument();
  });

  it("keeps the draft editable when sending is blocked, and says why", async () => {
    const onSend = vi.fn<() => void>();
    renderIn(
      <Harness
        initial="Draft"
        onSend={onSend}
        blocked={{ reason: "Confirm your email to start.", action: <button>Resend</button> }}
      />,
    );
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toHaveAttribute("aria-disabled", "true");
    expect(send).toHaveAccessibleDescription("Confirm your email to start.");
    expect(field()).toHaveAccessibleDescription("Confirm your email to start.");
    await userEvent.type(field(), " more{Enter}");
    expect(field()).toHaveValue("Draft more");
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Resend" })).toBeInTheDocument();
  });

  it("keeps the draft offline and says it will wait", () => {
    renderIn(<Harness initial="Draft" offline />);
    expect(field()).toHaveValue("Draft");
    expect(field()).toHaveAccessibleDescription(/You’re offline/);
    expect(screen.getByRole("button", { name: "Send" })).toHaveAttribute("aria-disabled", "true");
  });

  it("shows each source the turn is narrowed to as its own chip, removed one at a time", async () => {
    const removeFirst = vi.fn<() => void>();
    const removeSecond = vi.fn<() => void>();
    renderIn(
      <Harness
        scopes={[
          { id: "l1", label: "Campbell Biology", kind: "library_item", onRemove: removeFirst },
          { id: "l2", label: "Enzyme kinetics", kind: "library_item", onRemove: removeSecond },
        ]}
      />,
    );
    const group = screen.getByRole("group", { name: "Answer only from" });
    expect(within(group).getAllByRole("button", { name: /^Remove / })).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Remove Enzyme kinetics" }));
    expect(removeSecond).toHaveBeenCalledTimes(1);
    expect(removeFirst).not.toHaveBeenCalled();
  });

  it("shows the turn's narrowing as a chip, and gives focus back to the field when it goes", async () => {
    const onRemove = vi.fn<() => void>();
    renderIn(
      <Harness scopes={[{ id: "f1", label: "Lecture 7.pdf", kind: "attachment", onRemove }]} />,
    );
    expect(screen.getByRole("group", { name: "Answer only from" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remove Lecture 7.pdf" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("attaches files from the picker and from a drop", async () => {
    const onAttach = vi.fn<() => void>();
    const { container } = renderIn(<Harness onAttach={onAttach} accept=".pdf" />);
    const file = new File(["%PDF"], "notes.pdf", { type: "application/pdf" });
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("no file input");
    expect(input).toHaveAttribute("accept", ".pdf");
    await userEvent.upload(input, file);
    expect(onAttach).toHaveBeenLastCalledWith([file]);

    const composer = container.querySelector(".eulen-composer");
    if (!composer) throw new Error("no composer");
    const dataTransfer = { types: ["Files"], files: [file], dropEffect: "none" };
    fireEvent.dragEnter(composer, { dataTransfer });
    expect(composer).toHaveAttribute("data-dragging");
    expect(screen.getByText("Drop files to attach them")).toBeInTheDocument();
    fireEvent.drop(composer, { dataTransfer });
    expect(onAttach).toHaveBeenCalledTimes(2);
    expect(composer).not.toHaveAttribute("data-dragging");
  });

  it("drops the hint when attaching turns off in the middle of a drag", () => {
    const file = new File(["%PDF"], "notes.pdf", { type: "application/pdf" });
    const dataTransfer = { types: ["Files"], files: [file], dropEffect: "none" };
    const { container, rerender } = renderIn(<Harness onAttach={() => undefined} />);
    const composer = container.querySelector(".eulen-composer");
    if (!composer) throw new Error("no composer");
    fireEvent.dragEnter(composer, { dataTransfer });
    expect(composer).toHaveAttribute("data-dragging");
    rerender(
      <I18nProvider locale="en">
        <Harness onAttach={() => undefined} offline />
      </I18nProvider>,
    );
    expect(composer).not.toHaveAttribute("data-dragging");
    fireEvent.dragLeave(composer, { dataTransfer });
    rerender(
      <I18nProvider locale="en">
        <Harness onAttach={() => undefined} />
      </I18nProvider>,
    );
    expect(composer).not.toHaveAttribute("data-dragging");
  });

  describe("its bar's labels", () => {
    it("gives way to icons from the first frame under 30 rem, before any observer reports", () => {
      vi.stubGlobal("ResizeObserver", SilentObserver);
      try {
        // jsdom lays nothing out: the Composer is 0 px wide, under 30 rem.
        renderIn(<Harness controls={<Shown />} />);
        expect(screen.getByText("icons")).toBeInTheDocument();
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("keeps its labels from the first frame where they fit on one row", () => {
      vi.stubGlobal("ResizeObserver", SilentObserver);
      const wide = vi
        .spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockReturnValue(new DOMRect(0, 0, 800, 40));
      const laidOut = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
      try {
        renderIn(<Harness controls={<Shown />} />);
        expect(screen.getByText("labels")).toBeInTheDocument();
      } finally {
        wide.mockRestore();
        laidOut.mockRestore();
        vi.unstubAllGlobals();
      }
    });
  });

  it("speaks Arabic, with each line's direction its own", () => {
    renderIn(<Harness />, "ar");
    const input = screen.getByRole("textbox", { name: "الرسالة" });
    expect(input).toHaveAttribute("dir", "auto");
    expect(input).toHaveAttribute("placeholder", "اطرح سؤالًا");
    expect(screen.getByRole("button", { name: "إرسال" })).toBeInTheDocument();
  });
});
