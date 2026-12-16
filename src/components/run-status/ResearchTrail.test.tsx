import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { ResearchTrailProps, ResearchTrailQuestion } from "./ResearchTrail";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { ResearchTrail } = await import("./ResearchTrail");
const { TRAIL_MESSAGES } = await import("./trail-messages");

beforeEach(() => {
  cue.mockClear();
});

function inIntl(ui: ReactNode, locale: "en" | "ar" = "en") {
  return <I18nProvider locale={locale}>{ui}</I18nProvider>;
}

const QUESTION = "How do cells divide?";

const part = (
  id: string | null,
  state: ResearchTrailQuestion["state"],
  extra: Partial<ResearchTrailQuestion> = {},
): ResearchTrailQuestion => ({
  id,
  text: id === null ? null : `Part ${id}`,
  state,
  query: null,
  sources: [],
  note: null,
  ...extra,
});

function trail(props: Partial<ResearchTrailProps> = {}) {
  return (
    <ResearchTrail
      status="running"
      question={QUESTION}
      questions={[]}
      planned={false}
      writing={false}
      sources={0}
      {...props}
    />
  );
}

/** The card's own status line: where the run stands. */
const statusLine = () => document.querySelector(".eulen-run-status");
/** The line that says a part's look ended. */
const settleLine = () => document.querySelectorAll("output")[1];

/** Eulen at the run's card. */
const character = () => document.querySelector(".eulen-run .eulen-character");

describe("ResearchTrail", () => {
  it("has the same keys and placeholders in English and Arabic", () => {
    expect(Object.keys(TRAIL_MESSAGES.ar).toSorted()).toEqual(
      Object.keys(TRAIL_MESSAGES.en).toSorted(),
    );
  });

  it("says it is planning before any step, and how many parts it looks into once planned", () => {
    const { rerender } = render(inIntl(trail()));
    expect(statusLine()).toHaveTextContent("Planning the research");
    expect(screen.queryByRole("list")).toBeNull();
    rerender(
      inIntl(trail({ planned: true, questions: [part("1", "waiting"), part("2", "waiting")] })),
    );
    expect(statusLine()).toHaveTextContent("Looking into 2 questions");
    const list = screen.getByRole("list", { name: "Research steps" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });

  it("shows Eulen thinking while it plans, and reading once it has parts or the report to write", () => {
    const { rerender } = render(inIntl(trail()));
    expect(character()).toHaveAttribute("data-state", "thinking");
    rerender(inIntl(trail({ planned: true, questions: [part("1", "working")] })));
    expect(character()).toHaveAttribute("data-state", "working");
    rerender(inIntl(trail({ writing: true, planned: true, questions: [part("1", "supported")] })));
    expect(character()).toHaveAttribute("data-state", "working");
    rerender(
      inIntl(trail({ status: "completed", planned: true, questions: [part("1", "supported")] })),
    );
    expect(character()).toHaveAttribute("data-state", "completed");
  });

  it("never shows a reopened run's Eulen as planning while its steps are read", () => {
    render(inIntl(trail({ reading: true })));
    expect(document.querySelector(".eulen-run .eulen-character")).toHaveAttribute(
      "data-state",
      "working",
    );
  });

  it("shows each part with where it stands, the search it is making, and its sources on request", async () => {
    render(
      inIntl(
        trail({
          planned: true,
          sources: 2,
          questions: [
            part("1", "working", { query: "anaphase chromosomes", sources: ["Cell Biology"] }),
            part("2", "supported", {
              note: "The nuclear envelope forms again.",
              sources: ["A", "B"],
            }),
            part("3", "open"),
            part("4", "unresolved"),
            part(null, "settled"),
          ],
        }),
      ),
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Part 1 Working on it.");
    expect(rows[0]).toHaveTextContent("Searching for “anaphase chromosomes”");
    // The run's words are isolated in their own direction.
    expect(rows[0]?.querySelector("bdi")).toHaveTextContent("anaphase chromosomes");
    expect(rows[1]).toHaveTextContent("The nuclear envelope forms again.");
    expect(rows[2]).toHaveTextContent("Nothing solid yet. It may be looked at again.");
    expect(rows[3]).toHaveTextContent("No solid support found. The report will say so.");
    expect(rows[4]).toHaveTextContent("Your question as a whole");
    // A look whose state says nothing more (the whole question's, or withheld) is said neutrally.
    expect(rows[4]).toHaveTextContent("Looked into.");
    expect(rows[4]).not.toHaveTextContent(/nothing|no solid/iu);
    const second = rows[1];
    if (second === undefined) throw new Error("no second part");
    // Named with its part, so rows' "2 sources" are told apart by ear; drawn as "2 sources".
    const sources = within(second).getByRole("button", { name: "2 sources, for ⁨Part 2⁩" });
    expect(sources).toHaveTextContent(/^2 sources/u);
    expect(sources).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(sources);
    expect(within(second).getByText("B")).toBeVisible();
  });

  it("folds the steps into a summary once the report is being written, and opens them on request", async () => {
    render(
      inIntl(
        trail({
          planned: true,
          writing: true,
          sources: 3,
          questions: [part("1", "supported"), part("2", "open")],
        }),
      ),
    );
    expect(statusLine()).toHaveTextContent("Writing the report");
    expect(screen.getByText("Looked into 2 questions, read 3 sources.")).toBeVisible();
    expect(screen.queryByRole("list")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Show the research steps" }));
    expect(screen.getByRole("list", { name: "Research steps" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Hide the research steps" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("announces a part's look ending, once, and never a search or what was there on arrival", () => {
    const first = [part("1", "working", { query: "a" }), part("2", "open")];
    const { rerender } = render(inIntl(trail({ planned: true, questions: first })));
    expect(settleLine()).toHaveTextContent("");
    rerender(
      inIntl(
        trail({
          planned: true,
          questions: [part("1", "working", { query: "b" }), part("2", "open")],
        }),
      ),
    );
    expect(settleLine()).toHaveTextContent("");
    rerender(
      inIntl(trail({ planned: true, questions: [part("1", "supported"), part("2", "open")] })),
    );
    // The part is isolated in its own direction (FSI … PDI).
    expect(settleLine()?.textContent).toBe("Found support: ⁨Part 1⁩");
  });

  it("says every part that settled at once, in one message, in both languages", () => {
    const waiting = [part("1", "waiting"), part("2", "waiting"), part("3", "waiting")];
    const settled = [part("1", "open"), part("2", "unresolved"), part("3", "supported")];
    const { rerender } = render(inIntl(trail({ planned: true, questions: waiting })));
    rerender(inIntl(trail({ planned: true, questions: settled })));
    expect(settleLine()?.textContent).toBe("Looked into 3 parts: ⁨Part 1⁩, ⁨Part 2⁩, and ⁨Part 3⁩");
    const ar = render(inIntl(trail({ planned: true, questions: waiting.slice(0, 2) }), "ar"));
    ar.rerender(inIntl(trail({ planned: true, questions: settled.slice(0, 2) }), "ar"));
    expect(ar.container.querySelectorAll("output")[1]?.textContent).toMatch(
      /^تم البحث في جزأين: /u,
    );
  });

  it("laps the working light on progress only, never on a part searching again", () => {
    vi.useFakeTimers();
    try {
      const props = { planned: true, questions: [part("1", "working", { query: "a" })] };
      const { rerender } = render(inIntl(trail({ ...props, status: "queued", milestones: 1 })));
      rerender(inIntl(trail({ ...props, milestones: 1 })));
      // The start's lap, then 16 s pass.
      expect(document.querySelector(".eulen-run-light")).not.toBeNull();
      act(() => {
        vi.advanceTimersByTime(16_000);
      });
      expect(document.querySelector(".eulen-run-light")).toBeNull();
      rerender(inIntl(trail({ planned: true, questions: [part("1", "open")], milestones: 2 })));
      expect(document.querySelector(".eulen-run-light")).not.toBeNull();
      act(() => {
        vi.advanceTimersByTime(16_000);
      });
      // Searching again: fewer parts settled, but no new progress: no lap.
      rerender(
        inIntl(
          trail({
            planned: true,
            questions: [part("1", "working", { query: "b" })],
            milestones: 2,
          }),
        ),
      );
      expect(document.querySelector(".eulen-run-light")).toBeNull();
      // A reset that takes progress away, then the redone step: still nothing new.
      rerender(inIntl(trail({ planned: true, questions: [part("1", "waiting")], milestones: 1 })));
      rerender(inIntl(trail({ planned: true, questions: [part("1", "open")], milestones: 2 })));
      expect(document.querySelector(".eulen-run-light")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("says when it reconnects, and ends clearly when stopped, keeping its steps", () => {
    const questions = [part("1", "open")];
    const { rerender } = render(
      inIntl(trail({ planned: true, questions, reconnecting: true, onCancel: () => undefined })),
    );
    expect(screen.getByText("Reconnecting. The research goes on meanwhile.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
    rerender(inIntl(trail({ planned: true, questions, status: "cancelled", sources: 0 })));
    expect(statusLine()).toHaveTextContent("Stopped");
    expect(screen.queryByText(/Reconnecting/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(screen.getByText("Looked into 1 question, no sources read.")).toBeVisible();
  });

  it("says it researches, never that it plans, while a reopened run's steps are read", () => {
    render(inIntl(trail({ reading: true })));
    expect(statusLine()).toHaveTextContent("Researching your question");
  });

  it("says a stored run kept no steps in the summary's place, offering nothing to open", () => {
    const { container, unmount } = render(
      inIntl(trail({ status: "completed", stored: true, questions: [] })),
    );
    expect(screen.getByText("The steps of this research weren’t kept.")).toBeVisible();
    // The disclosure's height is kept, holding no control and nothing read aloud.
    expect(container.querySelector(".eulen-trail-unkept-space")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.queryByRole("button")).toBeNull();
    unmount();

    render(inIntl(trail({ status: "completed", stored: true, questions: [] }), "ar"));
    expect(screen.getByText("لم تُحفظ خطوات هذا البحث.")).toBeVisible();
  });

  it("draws no body for a run followed here that has no steps yet", () => {
    const { container } = render(inIntl(trail({ status: "cancelled", questions: [] })));
    expect(container.querySelector(".eulen-trail-body")).toBeNull();
  });

  it("names an unplanned run's work as the question as a whole", () => {
    render(inIntl(trail({ questions: [part(null, "working", { query: "osmosis" })] })));
    expect(statusLine()).toHaveTextContent("Researching your question");
    expect(screen.getByRole("listitem")).toHaveTextContent("Your question as a whole");
  });

  it("names an English query in Arabic without quotation marks that the direction would mismatch", () => {
    render(
      inIntl(
        trail({
          planned: true,
          questions: [part("1", "working", { query: "anaphase chromosomes" })],
        }),
        "ar",
      ),
    );
    const line = document.querySelector(".eulen-trail-line");
    expect(line?.textContent).toBe("البحث عن anaphase chromosomes");
    expect(line?.querySelector("bdi")).toHaveAttribute("dir", "auto");
  });

  it("speaks Arabic with its plural forms and digits", () => {
    render(
      inIntl(
        trail({
          planned: true,
          questions: [part("1", "waiting"), part("2", "waiting"), part("3", "waiting")],
        }),
        "ar",
      ),
    );
    expect(statusLine()).toHaveTextContent("البحث في ٣ أسئلة");
    expect(screen.getByRole("list", { name: "خطوات البحث" })).toBeVisible();
  });

  it("marks parts that arrive later so only they come in", () => {
    const { rerender } = render(
      inIntl(trail({ planned: true, questions: [part("1", "waiting")] })),
    );
    expect(screen.getByRole("listitem")).not.toHaveAttribute("data-entering");
    rerender(
      inIntl(trail({ planned: true, questions: [part("1", "waiting"), part("2", "waiting")] })),
    );
    expect(screen.getAllByRole("listitem")[1]).toHaveAttribute("data-entering");
  });

  it("draws no light when motion is reduced, and still says where it stands", () => {
    document.documentElement.setAttribute("data-reduce-motion", "");
    try {
      const { rerender } = render(inIntl(trail({ status: "queued" })));
      rerender(inIntl(trail({ planned: true, questions: [part("1", "working", { query: "a" })] })));
      expect(document.querySelector(".eulen-run")).toHaveAttribute("data-reduced-motion");
      expect(document.querySelector(".eulen-run-light")).toBeNull();
      expect(statusLine()).toHaveTextContent("Looking into 1 question");
    } finally {
      document.documentElement.removeAttribute("data-reduce-motion");
    }
  });
});
