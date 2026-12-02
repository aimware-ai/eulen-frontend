import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const {
  Card,
  CardAction,
  CardButton,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLink,
  CardMedia,
  CardTitle,
} = await import("./Card");

beforeEach(() => {
  cue.mockClear();
});

describe("Card", () => {
  it("is a plain outline surface of the middle size by default, with every part optional", () => {
    const { container } = render(
      <Card>
        <CardContent>Up to ten pages.</CardContent>
      </Card>,
    );
    const card = container.querySelector(".eulen-card");
    expect(card?.tagName).toBe("DIV");
    expect(card).toHaveAttribute("data-variant", "outline");
    expect(card).toHaveAttribute("data-size", "md");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("takes its variant and size, and renders as another element", () => {
    const { container } = render(
      <ul>
        <Card variant="filled" size="sm" render={<li />}>
          <CardContent>Notes</CardContent>
        </Card>
      </ul>,
    );
    const card = container.querySelector(".eulen-card");
    expect(card?.tagName).toBe("LI");
    expect(card).toHaveAttribute("data-variant", "filled");
    expect(card).toHaveAttribute("data-size", "sm");
  });

  it("titles at level 3 by default, at any level through render, with its words in their own direction", () => {
    render(
      <>
        <Card>
          <CardHeader>
            <CardTitle>Photosynthesis</CardTitle>
            <CardDescription>Cell Biology</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            {/* The element only: the title fills it with its words. */}
            {/* oxlint-disable-next-line jsx-a11y/heading-has-content */}
            <CardTitle render={<h2 />}>Enzymes</CardTitle>
          </CardHeader>
        </Card>
      </>,
    );
    expect(screen.getByRole("heading", { level: 3, name: "Photosynthesis" })).toHaveAttribute(
      "dir",
      "auto",
    );
    expect(screen.getByRole("heading", { level: 2, name: "Enzymes" })).toBeInTheDocument();
    expect(screen.getByText("Cell Biology")).toHaveAttribute("dir", "auto");
  });

  it("sizes media at 16 by 9 unless told otherwise, inset unless it bleeds", () => {
    const { container } = render(
      <Card>
        <CardMedia>
          <img src="data:," alt="" />
        </CardMedia>
        <CardMedia bleed ratio="2 / 1">
          <img src="data:," alt="" />
        </CardMedia>
      </Card>,
    );
    const [inset, bleed] = container.querySelectorAll<HTMLElement>(".eulen-card-media");
    expect(inset?.style.aspectRatio).toBe("16 / 9");
    expect(inset).not.toHaveAttribute("data-bleed");
    expect(bleed?.style.aspectRatio).toBe("2 / 1");
    expect(bleed).toHaveAttribute("data-bleed", "");
  });
});

describe("CardLink", () => {
  it("makes the title the card's one link, with the header's menu a separate button", async () => {
    const user = userEvent.setup();
    const onMore = vi.fn<() => void>();
    render(
      <Card>
        <CardHeader>
          <CardTitle>
            <CardLink href="#photosynthesis">Photosynthesis</CardLink>
          </CardTitle>
          <CardAction>
            <button type="button" onClick={onMore}>
              More actions
            </button>
          </CardAction>
        </CardHeader>
        <CardFooter>
          <span>Summary</span>
        </CardFooter>
      </Card>,
    );
    const link = screen.getByRole("link", { name: "Photosynthesis" });
    expect(link).toHaveAttribute("href", "#photosynthesis");
    expect(link).toHaveClass("eulen-card-primary");
    const more = screen.getByRole("button", { name: "More actions" });
    // Nothing interactive is nested in the link: the menu is a sibling, not a child.
    expect(link.contains(more)).toBe(false);
    expect(link.querySelector("a, button")).toBeNull();

    await user.click(link);
    expect(cue).toHaveBeenCalledWith("navigate", { input: "mouse", emphasis: "subtle" });
    cue.mockClear();
    await user.click(more);
    expect(onMore).toHaveBeenCalledTimes(1);
    expect(cue).not.toHaveBeenCalled();
  });

  it("plays no cue when its handler prevents the default", async () => {
    const user = userEvent.setup();
    render(
      <CardLink href="#x" onClick={(event) => event.preventDefault()}>
        Photosynthesis
      </CardLink>,
    );
    await user.click(screen.getByRole("link", { name: "Photosynthesis" }));
    expect(cue).not.toHaveBeenCalled();
  });

  it("keeps its role when disabled, and drops its address and tab stop", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    render(
      <CardLink href="#archive" disabled onClick={onClick}>
        Archive
      </CardLink>,
    );
    const link = screen.getByRole("link", { name: "Archive" });
    expect(link).not.toHaveAttribute("href");
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("tabindex", "-1");
    expect(link).toHaveAttribute("data-disabled", "");
    await user.click(link);
    expect(onClick).not.toHaveBeenCalled();
    expect(cue).not.toHaveBeenCalled();
  });

  it("renders a router's link", () => {
    // The element only: the link fills it with its words.
    // oxlint-disable-next-line jsx-a11y/anchor-has-content, jsx-a11y/control-has-associated-label
    render(<CardLink render={<a href="/library" data-router="" />}>Library</CardLink>);
    const link = screen.getByRole("link", { name: "Library" });
    expect(link).toHaveAttribute("data-router", "");
    expect(link).toHaveAttribute("href", "/library");
  });
});

describe("CardButton", () => {
  it("is a native button named by the title, with a tap", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    render(
      <Card>
        <CardHeader>
          <CardTitle>
            <CardButton onClick={onClick}>Review your flashcards</CardButton>
          </CardTitle>
        </CardHeader>
      </Card>,
    );
    const button = screen.getByRole("button", { name: "Review your flashcards" });
    expect(button).toHaveAttribute("type", "button");
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("tap", { input: "mouse", emphasis: "subtle" });
  });

  it("is natively disabled, silent, and keeps a reason it can point to", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    render(
      <>
        <CardButton disabled onClick={onClick} aria-describedby="reason">
          Practice quiz
        </CardButton>
        <p id="reason">Add a reading to this course first.</p>
      </>,
    );
    const button = screen.getByRole("button", { name: "Practice quiz" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("Add a reading to this course first.");
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(cue).not.toHaveBeenCalled();
  });
});
