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

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
});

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
