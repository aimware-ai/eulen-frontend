import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { CouncilTrailPerspective, CouncilTrailProps } from "./CouncilTrail";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { CouncilTrail } = await import("./CouncilTrail");

beforeEach(() => {
  cue.mockClear();
});

function inIntl(ui: ReactNode, locale: "en" | "ar" = "en") {
  return <I18nProvider locale={locale}>{ui}</I18nProvider>;
}

const QUESTION = "Should I learn statistics before machine learning?";

const LABELS = ["precision", "lateral", "practical", "skeptic"] as const;

const views = (change: (index: number) => Partial<CouncilTrailPerspective> = () => ({})) =>
  LABELS.map((label, index): CouncilTrailPerspective => ({
    id: `p${index + 1}`,
    label,
    position: index + 1,
    formed: false,
    conclusion: null,
    reviewed: false,
    note: null,
    ...change(index),
  }));

function trail(props: Partial<CouncilTrailProps> = {}) {
  return (
    <CouncilTrail
      status="running"
      question={QUESTION}
      phase="forming"
      perspectives={views()}
      {...props}
    />
  );
}

/** A formed view with its own sentence. */
const formed = (index: number) => ({ formed: true, conclusion: `View ${index}.` });

/** The card's own status line, read politely. */
const statusLine = () => document.querySelector(".eulen-run-status");
/** The line that says views forming. */
const formedLine = () => document.querySelectorAll("output")[1];
/** What it says, without the marks that isolate a name in its own direction. */
const formedWords = () => formedLine()?.textContent?.replaceAll(/[⁨⁩]/gu, "");

/** Eulen at the run's card. */
const character = () => document.querySelector(".eulen-run .eulen-character");

describe("CouncilTrail", () => {
  it("shows Eulen thinking as it convenes, hearing the views out as they form, then reading", () => {
    const { rerender } = render(inIntl(trail({ phase: "starting", perspectives: [] })));
    expect(character()).toHaveAttribute("data-state", "thinking");
    rerender(inIntl(trail({ phase: "forming" })));
    expect(character()).toHaveAttribute("data-state", "listening");
    rerender(inIntl(trail({ phase: "reviewing" })));
    expect(character()).toHaveAttribute("data-state", "working");
    rerender(inIntl(trail({ phase: "writing" })));
    expect(character()).toHaveAttribute("data-state", "working");
    rerender(inIntl(trail({ status: "completed", phase: "writing" })));
    expect(character()).toHaveAttribute("data-state", "completed");
  });

  it("names the four views and says each is taking shape, at step 1 of 3", () => {
    render(inIntl(trail()));
    expect(statusLine()).toHaveTextContent("Forming independent views");
    expect(statusLine()).toHaveTextContent("Step 1 of 3");
    const list = screen.getByRole("list", { name: "Council’s views" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector(".eulen-trail-question")?.textContent)).toEqual([
      "The precise view",
      "The lateral view",
      "The practical view",
      "The skeptical view",
    ]);
    expect(rows[0]).toHaveTextContent("Taking shape");
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("shows a view's conclusion as it lands, says a withheld one neutrally, and announces it once", () => {
    const { rerender } = render(inIntl(trail()));
    expect(formedLine()).toBeEmptyDOMElement();
    rerender(
      inIntl(
        trail({
          perspectives: views((index) =>
            index === 0 ? { formed: true, conclusion: "Start with statistics." } : {},
          ),
        }),
      ),
    );
    expect(screen.getByText("Start with statistics.")).toBeInTheDocument();
    expect(formedWords()).toBe("The precise view is formed.");
    rerender(
      inIntl(
        trail({
          perspectives: views((index) =>
            index === 0
              ? { formed: true, conclusion: "Start with statistics." }
              : index === 3
                ? { formed: true }
                : {},
          ),
        }),
      ),
    );
    const skeptic = screen.getAllByRole("listitem")[3];
    expect(skeptic).toHaveTextContent("Formed.");
    expect(formedWords()).toBe("The skeptical view is formed.");
  });

  it("says and animates nothing of what a reopened page's read brings, only what comes after", () => {
    // Opened mid-run: drawn before the trail is read, then the read arrives with two views formed.
    const { rerender } = render(inIntl(trail({ reading: true, perspectives: [] })));
    const read = views((index) => (index < 2 ? { formed: true } : {}));
    rerender(inIntl(trail({ perspectives: read })));
    expect(formedLine()).toBeEmptyDOMElement();
    expect(document.querySelector("[data-entering]")).toBeNull();
    // A view forming after the read is said, and comes in.
    rerender(
      inIntl(trail({ perspectives: views((index) => (index < 3 ? { formed: true } : {})) })),
    );
    expect(formedWords()).toBe("The practical view is formed.");
  });

  it("attaches each review under its view at step 2, and folds into a summary while writing", () => {
    const { rerender } = render(
      inIntl(
        trail({
          phase: "reviewing",
          perspectives: views((index) =>
            index === 1
              ? { ...formed(index), reviewed: true, note: "The others skip cost." }
              : formed(index),
          ),
        }),
      ),
    );
    expect(statusLine()).toHaveTextContent("Reviewing each other’s views");
    expect(statusLine()).toHaveTextContent("Step 2 of 3");
    const rows = screen.getAllByRole("listitem");
    expect(rows[1]).toHaveTextContent("On review The others skip cost.");
    expect(rows[0]).toHaveTextContent("Reviewing the other views");
    rerender(
      inIntl(
        trail({
          phase: "writing",
          perspectives: views((index) => ({ ...formed(index), reviewed: true })),
        }),
      ),
    );
    expect(statusLine()).toHaveTextContent("Writing the answer");
    expect(screen.getByText("Weighed 4 views and their reviews.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show the views" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("offers each full view once finished, and keeps Cancel only while it runs", async () => {
    const onCancel = vi.fn<() => void>();
    const { rerender } = render(inIntl(trail({ onCancel })));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledOnce();
    rerender(
      inIntl(
        trail({
          status: "completed",
          phase: "writing",
          onCancel,
          perspectives: views(() => ({ formed: true })),
          renderFullView: (view) => <p>Full take of {view.label}</p>,
        }),
      ),
    );
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(statusLine()).toHaveTextContent("Finished");
    await userEvent.click(screen.getByRole("button", { name: "Show the views" }));
    await userEvent.click(
      // The view's name is isolated in its own direction inside the label.
      screen.getByRole("button", { name: /^Read the full view: ⁨The lateral view⁩$/u }),
    );
    expect(screen.getByText("Full take of lateral")).toBeInTheDocument();
  });

  it("says a stopped session's unformed views honestly", () => {
    render(
      inIntl(
        trail({
          status: "cancelled",
          perspectives: views((index) => (index === 0 ? { formed: true } : {})),
          expanded: true,
        }),
      ),
    );
    expect(statusLine()).toHaveTextContent("Stopped");
    expect(screen.getAllByRole("listitem")[1]).toHaveTextContent("Didn’t take shape.");
    expect(screen.queryByRole("button", { name: /Read the full view/u })).toBeNull();
  });

  it("sums up a session stopped early honestly, with no view or one, in both languages", () => {
    const { rerender } = render(inIntl(trail({ status: "cancelled", perspectives: views() })));
    expect(screen.getByText("No view formed.")).toBeVisible();
    rerender(
      inIntl(
        trail({
          status: "cancelled",
          perspectives: views((index) => (index === 0 ? { formed: true } : {})),
        }),
      ),
    );
    expect(screen.getByText("One view formed.")).toBeVisible();
    rerender(
      inIntl(
        trail({
          status: "cancelled",
          perspectives: views((index) => (index === 0 ? { formed: true } : {})),
        }),
        "ar",
      ),
    );
    expect(screen.getByText("اكتمل رأي واحد.")).toBeVisible();
    rerender(inIntl(trail({ status: "cancelled", perspectives: views() }), "ar"));
    expect(screen.getByText("لم يكتمل أي رأي.")).toBeVisible();
    rerender(
      inIntl(
        trail({
          status: "completed",
          perspectives: views(() => ({ formed: true, reviewed: true })),
        }),
        "ar",
      ),
    );
    expect(screen.getByText("وازن المجلس بين ٤ آراء ومراجعاتها.")).toBeVisible();
  });

  it("names a view the interface has no words for by its place", () => {
    render(inIntl(trail({ perspectives: [{ ...views()[0]!, label: null, position: 3 }] })));
    expect(screen.getByText("View 3")).toBeInTheDocument();
  });

  it("says a stored session that kept no steps, with nothing to open", () => {
    render(
      inIntl(trail({ status: "completed", phase: "starting", perspectives: [], stored: true })),
    );
    expect(screen.getByText("The steps of this Council weren’t kept.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show the views" })).toBeNull();
  });

  it("reads in Arabic, right to left, with Arabic-Indic digits", () => {
    render(inIntl(trail({ phase: "reviewing" }), "ar"));
    expect(statusLine()).toHaveTextContent("مراجعة كل رأي للآراء الأخرى");
    expect(statusLine()).toHaveTextContent("الخطوة ٢ من ٣");
    expect(screen.getByText("الرأي المتشكك")).toBeInTheDocument();
  });
});
