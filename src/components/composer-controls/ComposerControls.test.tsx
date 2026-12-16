import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { SkillCategory, ThinkingLevel } from "./ComposerControls";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { CouncilControl, DeepResearchConfirm, DeepResearchControl, SkillsControl, ThinkingControl } =
  await import("./index");
const { Composer } = await import("../composer");
const { ResearchSuggestion } = await import("../run-status");
const { UsageHint } = await import("../usage-hint");

beforeEach(() => {
  cue.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const LEVELS: ThinkingLevel[] = [
  { id: "none", label: "Quick", description: "Answers right away" },
  { id: "low", label: "Light" },
  { id: "high", label: "Deep" },
  { id: "max", label: "Deepest", locked: true },
];

describe("ThinkingControl", () => {
  it("names its level in its trigger, checks it in the menu, and changes it", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(id: string) => void>();
    renderIn(<ThinkingControl levels={LEVELS} value="low" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: "Thinking: Light" }));
    expect(
      await screen.findByRole("group", { name: "How much should Eulen think first?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: /Light/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await user.click(screen.getByRole("menuitemradio", { name: /Deep\b/ }));
    expect(onValueChange).toHaveBeenCalledWith("high");
  });

  it("shows a level the plan does not include as locked, not choosable, and ends with See plans", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(id: string) => void>();
    const onSeePlans = vi.fn<() => void>();
    renderIn(
      <ThinkingControl
        levels={LEVELS}
        value="low"
        onValueChange={onValueChange}
        onSeePlans={onSeePlans}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Thinking: Light" }));
    const locked = await screen.findByRole("menuitemradio", { name: /Deepest.*Not in your plan/ });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    await user.click(locked);
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("menuitem", { name: "See plans" }));
    expect(onSeePlans).toHaveBeenCalledTimes(1);
  });
});

const CATEGORIES: SkillCategory[] = [
  {
    id: "citation",
    name: "Citation style",
    skills: [
      { id: "apa", name: "APA 7", description: "American Psychological Association" },
      { id: "ieee", name: "IEEE" },
    ],
  },
];

function SkillsHarness() {
  const [value, setValue] = useState<Record<string, string | null>>({});
  return (
    <SkillsControl
      categories={CATEGORIES}
      value={value}
      onValueChange={(category, skill) => setValue({ ...value, [category]: skill })}
    />
  );
}

describe("SkillsControl", () => {
  it("offers None first and one skill per category, and names what is chosen", async () => {
    const user = userEvent.setup();
    renderIn(<SkillsHarness />);
    await user.click(screen.getByRole("button", { name: "Skills" }));
    const group = await screen.findByRole("group", { name: "Citation style" });
    expect(group).toBeInTheDocument();
    const rows = screen.getAllByRole("menuitemradio");
    expect(rows[0]).toHaveAccessibleName("None");
    await user.click(screen.getByRole("menuitemradio", { name: /APA 7/ }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Skills: APA 7" })).toBeVisible(),
    );
  });
});

/** A toggle whose state the test reads, as the composer holds it. */
function Toggles({ initial = "message" }: { initial?: "message" | "research" | "council" }) {
  const [sendWith, setSendWith] = useState(initial);
  return (
    <>
      <DeepResearchControl
        state="available"
        active={sendWith === "research"}
        onActiveChange={(on) => setSendWith(on ? "research" : "message")}
      />
      <CouncilControl
        state="available"
        active={sendWith === "council"}
        onActiveChange={(on) => setSendWith(on ? "council" : "message")}
      />
      <output data-testid="with">{sendWith}</output>
    </>
  );
}

function Confirm({ onStart }: { onStart: () => void | Promise<unknown> }) {
  const [open, setOpen] = useState(true);
  return <DeepResearchConfirm open={open} onOpenChange={setOpen} onStart={onStart} />;
}

describe("DeepResearchControl and CouncilControl", () => {
  it("turns on and off, one at a time, with the toggle cue, and starts nothing by itself", async () => {
    const user = userEvent.setup();
    renderIn(<Toggles />);
    const research = screen.getByRole("button", { name: "Deep research" });
    const council = screen.getByRole("button", { name: "Council" });
    expect(research).toHaveAttribute("aria-pressed", "false");
    await user.click(research);
    expect(research).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(council);
    expect(council).toHaveAttribute("aria-pressed", "true");
    expect(research).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("with")).toHaveTextContent("council");
    await user.click(council);
    expect(screen.getByTestId("with")).toHaveTextContent("message");
    expect(
      cue.mock.calls.filter(([name]) => name === "toggle").map(([, o]) => o?.["direction"]),
    ).toEqual(["forward", "forward", "back"]);
  });

  it("is shown locked where the plan has neither, explaining itself with See plans", async () => {
    const user = userEvent.setup();
    const onActiveChange = vi.fn<(on: boolean) => void>();
    const onSeePlans = vi.fn<() => void>();
    renderIn(
      <>
        <DeepResearchControl
          state="locked"
          active={false}
          onActiveChange={onActiveChange}
          onSeePlans={onSeePlans}
        />
        <CouncilControl state="locked" active={false} onActiveChange={onActiveChange} />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Deep research, not in your plan" }));
    expect(
      await screen.findByText("Deep research isn’t part of your plan. See which plans include it."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "See plans" }));
    expect(onSeePlans).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Council, not in your plan" })).not.toHaveAttribute(
      "aria-pressed",
    );
    expect(onActiveChange).not.toHaveBeenCalled();
  });

  it("names itself in Arabic", () => {
    renderIn(<Toggles initial="council" />, "ar");
    expect(screen.getByRole("button", { name: "المجلس" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "بحث معمّق" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

describe("DeepResearchConfirm", () => {
  it("asks first, naming the cost, and keeps Start pending until the run starts", async () => {
    const user = userEvent.setup();
    const { promise: started, resolve: finish } = Promise.withResolvers<void>();
    const onStart = vi.fn<() => Promise<void>>(() => started);
    renderIn(<Confirm onStart={onStart} />);
    const dialog = await screen.findByRole("dialog", { name: "Start deep research?" });
    expect(dialog).toHaveAccessibleDescription(
      "Deep research pulls from more sources and takes a few minutes. It uses your deep research allowance for this window.",
    );
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Starting" })).toHaveAttribute("aria-busy", "true");
    finish();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("closes on Never mind without starting", async () => {
    const user = userEvent.setup();
    const onStart = vi.fn<() => void>();
    renderIn(<Confirm onStart={onStart} />);
    await user.click(await screen.findByRole("button", { name: "Never mind" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(onStart).not.toHaveBeenCalled();
  });
});

/** Reports every observed element as 300 px wide: a Composer under 30 rem. */
class NarrowObserver implements ResizeObserver {
  readonly #callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
  }
  observe(target: Element) {
    this.report(target, 300);
  }
  protected report(target: Element, width: number) {
    const entry: ResizeObserverEntry = {
      target,
      contentRect: new DOMRectReadOnly(0, 0, width, 48),
      borderBoxSize: [],
      contentBoxSize: [],
      devicePixelContentBoxSize: [],
    };
    this.#callback([entry], this);
  }
  unobserve() {
    return undefined;
  }
  disconnect() {
    return undefined;
  }
}

/** Reports every observed element as 800 px wide: a Composer with room for its labels, or not. */
class WideObserver extends NarrowObserver {
  override observe(target: Element) {
    this.report(target, 800);
  }
}

/**
 * Lays the bar's controls out as the browser would: side by side on one row, or with the last one on
 * a second row. jsdom draws no layout, so the boxes are given.
 */
function layOutBar(secondRow: boolean) {
  return vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
    this: Element,
  ) {
    const row = this.parentElement;
    if (!row?.classList.contains("eulen-composer-bar")) return new DOMRect(0, 0, 800, 48);
    const index = [...row.children].indexOf(this);
    const last = index === row.children.length - 1;
    const top = secondRow && last ? 36 : 0;
    return new DOMRect(index * 40, top, 32, 32);
  });
}

describe("Composer with its controls", () => {
  it("shows the labels while the bar holds them on one row", async () => {
    vi.stubGlobal("ResizeObserver", WideObserver);
    const boxes = layOutBar(false);
    renderIn(
      <Composer
        value=""
        onValueChange={() => undefined}
        onSend={() => undefined}
        controls={<ThinkingControl levels={LEVELS} value="low" onValueChange={() => undefined} />}
      />,
    );
    const trigger = await screen.findByRole("button", { name: "Thinking: Light" });
    expect(trigger).toHaveTextContent("Light");
    boxes.mockRestore();
  });

  it("shows only icons where the labels would wrap the bar, even over 30 rem", async () => {
    vi.stubGlobal("ResizeObserver", WideObserver);
    const boxes = layOutBar(true);
    renderIn(
      <Composer
        value=""
        onValueChange={() => undefined}
        onSend={() => undefined}
        controls={<ThinkingControl levels={LEVELS} value="low" onValueChange={() => undefined} />}
      />,
    );
    const trigger = await screen.findByRole("button", { name: "Thinking: Light" });
    expect(trigger).not.toHaveTextContent("Light");
    boxes.mockRestore();
  });

  it("shows only icons, named and with tooltips, under 30 rem", async () => {
    vi.stubGlobal("ResizeObserver", NarrowObserver);
    renderIn(
      <Composer
        value=""
        onValueChange={() => undefined}
        onSend={() => undefined}
        controls={<ThinkingControl levels={LEVELS} value="low" onValueChange={() => undefined} />}
      />,
    );
    const trigger = await screen.findByRole("button", { name: "Thinking: Light" });
    expect(trigger).not.toHaveTextContent("Light");
  });

  it("shows chosen skills as removable chips, and offers a suggestion to accept or close", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn<() => void>();
    const onAccept = vi.fn<() => void>();
    const onDismiss = vi.fn<() => void>();
    renderIn(
      <Composer
        value="Cite these in APA"
        onValueChange={() => undefined}
        onSend={() => undefined}
        skills={[{ id: "apa", label: "APA 7", onRemove }]}
        suggestion={{
          key: "apa",
          message: "Use APA 7 for this message?",
          acceptLabel: "Use",
          onAccept,
          onDismiss,
        }}
      />,
    );
    expect(screen.getByRole("group", { name: "Skills for this message" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove APA 7" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Use APA 7 for this message?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close suggestion" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Use APA 7 for this message?")).not.toBeInTheDocument();
    expect(onAccept).not.toHaveBeenCalled();
  });
});

function ListHarness({ onChoose }: { onChoose: (id: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <Composer
      value={value}
      onValueChange={setValue}
      onSend={() => undefined}
      menus={[
        {
          trigger: "/",
          label: "Skills",
          empty: "No skills match",
          items: (query) =>
            [
              { id: "apa", label: "APA 7" },
              { id: "ieee", label: "IEEE" },
            ].filter((item) => item.label.toLowerCase().includes(query.toLowerCase())),
          onChoose: (item) => onChoose(item.id),
        },
      ]}
    />
  );
}

describe("Composer's lists (/ and @)", () => {
  it("opens on / at the start of a word, keeps focus in the field, and chooses with the keys", async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn<(id: string) => void>();
    renderIn(<ListHarness onChoose={onChoose} />);
    const field = screen.getByRole("textbox", { name: "Message" });
    await user.type(field, "Please /");
    const list = screen.getByRole("listbox", { name: "Skills" });
    expect(list).toBeInTheDocument();
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute("aria-controls", list.id);
    expect(field).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[0]?.id);
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "IEEE" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(onChoose).toHaveBeenCalledWith("ieee");
    // The typed word leaves the draft, and nothing was sent.
    expect(field).toHaveValue("Please ");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("filters by what follows the character, says when nothing matches, and closes on Escape", async () => {
    const user = userEvent.setup();
    renderIn(<ListHarness onChoose={() => undefined} />);
    const field = screen.getByRole("textbox", { name: "Message" });
    await user.type(field, "/ap");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await user.type(field, "x");
    expect(screen.getByText("No skills match")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByText("No skills match")).not.toBeInTheDocument();
    expect(field).toHaveValue("/apx");
  });

  it("opens again at a place closed with Escape once that word is gone", async () => {
    const user = userEvent.setup();
    renderIn(<ListHarness onChoose={() => undefined} />);
    const field = screen.getByRole("textbox", { name: "Message" });
    await user.type(field, "/");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.type(field, "{Backspace}/");
    expect(screen.getByRole("listbox", { name: "Skills" })).toBeInTheDocument();
  });

  it("points the field at no list while nothing matches", async () => {
    const user = userEvent.setup();
    renderIn(<ListHarness onChoose={() => undefined} />);
    const field = screen.getByRole("textbox", { name: "Message" });
    await user.type(field, "/zz");
    expect(screen.getByText("No skills match")).toBeInTheDocument();
    expect(field).not.toHaveAttribute("aria-controls");
  });

  it("does not open for a / inside a word", async () => {
    const user = userEvent.setup();
    renderIn(<ListHarness onChoose={() => undefined} />);
    await user.type(screen.getByRole("textbox", { name: "Message" }), "and/or");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});

describe("UsageHint", () => {
  it("draws nothing within the allowance, and names each pool near its limit apart", () => {
    const { container, rerender } = renderIn(<UsageHint near={[]} />);
    expect(container.querySelector(".eulen-usage-hint")).toBeEmptyDOMElement();
    rerender(
      <I18nProvider locale="en">
        <UsageHint near={["web_search"]} />
      </I18nProvider>,
    );
    expect(screen.getByText("You’ve used most of your web searches for now.")).toBeInTheDocument();
    expect(screen.queryByText(/messages/)).not.toBeInTheDocument();
  });

  it("sounds `warning`, subtle, once when a pool reaches near here, never on arrival", () => {
    const { rerender } = renderIn(<UsageHint near={["general"]} />);
    expect(cue).not.toHaveBeenCalled();
    rerender(
      <I18nProvider locale="en">
        <UsageHint near={["general", "web_search"]} />
      </I18nProvider>,
    );
    expect(cue).toHaveBeenCalledWith("warning", { emphasis: "subtle" });
    cue.mockClear();
    rerender(
      <I18nProvider locale="en">
        <UsageHint near={["general", "web_search"]} />
      </I18nProvider>,
    );
    expect(cue).not.toHaveBeenCalled();
  });
});

describe("ResearchSuggestion", () => {
  it("offers Go deeper and Not now, read politely", async () => {
    const user = userEvent.setup();
    const onAccept = vi.fn<() => void>();
    const onDismiss = vi.fn<() => void>();
    renderIn(<ResearchSuggestion onAccept={onAccept} onDismiss={onDismiss} />);
    expect(screen.getByRole("status")).toHaveTextContent(/needs more than a quick answer/);
    await user.click(screen.getByRole("button", { name: "Go deeper" }));
    await user.click(screen.getByRole("button", { name: "Not now" }));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
