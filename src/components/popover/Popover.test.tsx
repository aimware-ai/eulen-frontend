import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "keyboard" }));

const { Button } = await import("../button");
const { Popover, PopoverClose, PopoverContent, PopoverTrigger } = await import("./index");

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function Locked() {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline">Slides</Button>} />
      <PopoverContent
        title="Not in your plan"
        description="Slides come with Plus and above. See which plans include them."
      >
        <Button variant="outline" size="sm">
          See plans
        </Button>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Never rendered: each case must fail to compile, or the typecheck fails on its directive. A dialog is
 * always named.
 */
function unnamedPopovers() {
  return (
    <>
      {/* @ts-expect-error a title of nothing names nothing */}
      <PopoverContent title={undefined} />
      {/* @ts-expect-error null is not a name */}
      <PopoverContent title={null} />
      {/* @ts-expect-error neither a title nor a label */}
      <PopoverContent description="A few words." />
    </>
  );
}

beforeEach(() => {
  cue.mockClear();
});

describe("Popover", () => {
  it("opens a dialog named by its title and described by its words, and tells the trigger", async () => {
    const user = userEvent.setup();
    renderIn(<Locked />);
    const trigger = screen.getByRole("button", { name: "Slides" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Not in your plan" });
    expect(dialog).toHaveAccessibleDescription(
      "Slides come with Plus and above. See which plans include them.",
    );
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(cue).toHaveBeenCalledWith("open", { emphasis: "subtle" });
  });

  it("closes on Escape, returns focus to its trigger, and sounds `close`", async () => {
    const user = userEvent.setup();
    renderIn(<Locked />);
    await user.click(screen.getByRole("button", { name: "Slides" }));
    await screen.findByRole("dialog");
    cue.mockClear();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Slides" })).toHaveFocus();
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
  });

  it("is named by `aria-label` where a heading would only repeat its trigger", async () => {
    const user = userEvent.setup();
    renderIn(
      <Popover>
        <PopoverTrigger render={<Button>Deep research</Button>} />
        <PopoverContent
          aria-label="Deep research, not in your plan"
          description="Deep research isn’t part of your plan."
        />
      </Popover>,
    );
    await user.click(screen.getByRole("button", { name: "Deep research" }));
    expect(
      await screen.findByRole("dialog", { name: "Deep research, not in your plan" }),
    ).toHaveAccessibleDescription("Deep research isn’t part of your plan.");
  });

  it("moves focus into a small form, and its close button closes it", async () => {
    const user = userEvent.setup();
    renderIn(
      <Popover>
        <PopoverTrigger render={<Button>Rename</Button>} />
        <PopoverContent title="Rename this set">
          <label>
            Name
            <input defaultValue="Cell biology" />
          </label>
          <PopoverClose>Cancel</PopoverClose>
        </PopoverContent>
      </Popover>,
    );
    await user.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus());
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Rename" })).toHaveFocus();
  });

  it("keeps the interface's language and direction where it renders", async () => {
    const user = userEvent.setup();
    renderIn(
      <Popover>
        <PopoverTrigger render={<Button>الشرائح</Button>} />
        <PopoverContent title="ليس ضمن خطتك" />
      </Popover>,
      "ar",
    );
    await user.click(screen.getByRole("button", { name: "الشرائح" }));
    const dialog = await screen.findByRole("dialog", { name: "ليس ضمن خطتك" });
    expect(dialog).toHaveAttribute("dir", "rtl");
    expect(dialog).toHaveAttribute("lang", "ar");
  });

  it("is named by its type: no title of nothing, and never neither a title nor a label", () => {
    expect(unnamedPopovers).toBeTypeOf("function");
  });
});
