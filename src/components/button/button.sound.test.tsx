import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

// The buttons decide which cue to ask for; the sound layer decides whether it plays (15-sound.md §5).
const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
  soundInput: () => "mouse",
}));

const { Button, ButtonLink, IconButton } = await import("./Button");
const { ButtonGroup, ButtonGroupItem } = await import("./ButtonGroup");
const { LinkButton } = await import("./LinkButton");

afterEach(() => {
  cues.length = 0;
});

describe("button sounds", () => {
  it("presses by prominence: filled actions normal, quiet variants and icons subtle", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Button>Save</Button>
        <Button variant="ghost">Skip</Button>
        <IconButton label="Search" variant="accent">
          ×
        </IconButton>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));
    await user.click(screen.getByRole("button", { name: "Search" }));
    expect(cues).toEqual([
      ["tap", { input: "mouse", emphasis: "normal" }],
      ["tap", { input: "mouse", emphasis: "subtle" }],
      ["tap", { input: "mouse", emphasis: "subtle" }],
    ]);
  });

  it("lets a handler that prevents the default play its own cue instead", async () => {
    const user = userEvent.setup();
    render(<Button onClick={(event) => event.preventDefault()}>Audition</Button>);
    await user.click(screen.getByRole("button", { name: "Audition" }));
    expect(cues).toEqual([]);
  });

  it("travels for links and presses quietly for text actions", async () => {
    const user = userEvent.setup();
    render(
      <>
        <ButtonLink href="#guide">Guide</ButtonLink>
        <LinkButton href="#sources">Sources</LinkButton>
        <LinkButton>Open</LinkButton>
      </>,
    );
    await user.click(screen.getByRole("link", { name: "Guide" }));
    await user.click(screen.getByRole("link", { name: "Sources" }));
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(cues.map(([name, options]) => [name, options?.["emphasis"]])).toEqual([
      ["navigate", "normal"],
      ["navigate", "subtle"],
      ["tap", "subtle"],
    ]);
  });

  it("toggles a group choice, going back when it turns off", async () => {
    const user = userEvent.setup();
    render(
      <ButtonGroup aria-label="Marks">
        <ButtonGroupItem selected={false}>Bold</ButtonGroupItem>
        <ButtonGroupItem selected>Italic</ButtonGroupItem>
      </ButtonGroup>,
    );
    await user.click(screen.getByRole("button", { name: "Bold" }));
    await user.click(screen.getByRole("button", { name: "Italic" }));
    const toggles = cues
      .filter(([name]) => name === "toggle")
      .map(([, options]) => options?.["direction"]);
    expect(toggles).toEqual(["forward", "back"]);
  });
});
