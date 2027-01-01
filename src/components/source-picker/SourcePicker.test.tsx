import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type {
  CourseSearch,
  DocumentList,
  LibrarySearch,
  SourceOption,
  SourceSelection,
} from "./SourcePicker";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { SourcePicker } = await import("./SourcePicker");

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const LECTURE: SourceOption = { id: "f1", label: "Lecture 7.pdf" };
const NOTES: SourceOption = { id: "f2", label: "Lab notes.docx" };
const FILES = [LECTURE, NOTES];
const BOOK: SourceOption = { id: "l1", label: "Campbell Biology, ch. 8", description: "File" };
const PASSAGE: SourceOption = { id: "l2", label: "Enzyme kinetics", description: "Passage" };
const ITEMS = [BOOK, PASSAGE];

function library(overrides: Partial<LibrarySearch> = {}): LibrarySearch {
  return {
    query: "",
    onQueryChange: vi.fn<(query: string) => void>(),
    results: ITEMS,
    waiting: false,
    pending: false,
    failed: false,
    onRetry: vi.fn<() => void>(),
    ...overrides,
  };
}

/** Made-up catalogue courses: test data, never a real university's. */
const CELLS: SourceOption = { id: "c1", label: "Cell biology · BIO 201" };
const OPTICS: SourceOption = {
  id: "c2",
  label: "Optics · PHY 230",
  description: "Northfield University",
};

function courses(overrides: Partial<CourseSearch> = {}): CourseSearch {
  return {
    query: "",
    onQueryChange: vi.fn<(query: string) => void>(),
    results: [CELLS, OPTICS],
    pending: false,
    failed: false,
    onRetry: vi.fn<() => void>(),
    ...overrides,
  };
}

const ESSAY: SourceOption = { id: "d1", label: "Essay on osmosis" };

function documents(overrides: Partial<DocumentList> = {}): DocumentList {
  return {
    results: [ESSAY],
    pending: false,
    failed: false,
    onRetry: vi.fn<() => void>(),
    onMore: null,
    ...overrides,
  };
}

/** The composer's part: it keeps the choice, as the draft does. */
function Picker({
  initial = null,
  files = FILES,
  search = library(),
  written = documents(),
  catalogue = courses(),
  course = "Biology · King Saud University",
  max = 50,
  onChange = vi.fn<(next: SourceSelection | null) => void>(),
}: {
  initial?: SourceSelection | null;
  files?: SourceOption[];
  search?: LibrarySearch;
  written?: DocumentList;
  catalogue?: CourseSearch;
  course?: string | null;
  max?: number;
  onChange?: (next: SourceSelection | null) => void;
}) {
  const [value, setValue] = useState<SourceSelection | null>(initial);
  return (
    <SourcePicker
      value={value}
      onValueChange={(next) => {
        onChange(next);
        setValue(next);
      }}
      files={files}
      library={search}
      documents={written}
      courses={catalogue}
      course={course}
      max={max}
    />
  );
}

async function open(name: RegExp | string = "Sources") {
  await userEvent.click(screen.getByRole("button", { name }));
  return screen.findByRole("dialog", { name: "Answer only from" });
}

describe("SourcePicker", () => {
  it("opens on this chat's files, with the kinds as tabs", async () => {
    renderIn(<Picker />);
    const panel = await open();
    const tabs = within(panel)
      .getAllByRole("tab")
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(["Chat files", "Library", "Writer", "Courses", "My studies"]);
    expect(within(panel).getByRole("tab", { name: "Chat files" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(within(panel).getByRole("checkbox", { name: "Lecture 7.pdf" })).not.toBeChecked();
  });

  it("chooses several files, in the order chosen, and names them on the control", async () => {
    const onChange = vi.fn<(next: SourceSelection | null) => void>();
    renderIn(<Picker onChange={onChange} />);
    const panel = await open();
    await userEvent.click(within(panel).getByRole("checkbox", { name: "Lab notes.docx" }));
    await userEvent.click(within(panel).getByRole("checkbox", { name: "Lecture 7.pdf" }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: "attachment", items: [NOTES, LECTURE] });
    expect(screen.getByRole("button", { name: "Sources 2" })).toHaveAccessibleDescription(
      "2 sources chosen",
    );
  });

  it("goes back to automatic when the last choice is taken away, or on Clear", async () => {
    const onChange = vi.fn<(next: SourceSelection | null) => void>();
    renderIn(<Picker onChange={onChange} />);
    const panel = await open();
    const lecture = within(panel).getByRole("checkbox", { name: "Lecture 7.pdf" });
    await userEvent.click(lecture);
    await userEvent.click(lecture);
    expect(onChange).toHaveBeenLastCalledWith(null);

    await userEvent.click(lecture);
    await userEvent.click(within(panel).getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(within(panel).queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("says before it happens that choosing in another kind replaces the choice", async () => {
    const onChange = vi.fn<(next: SourceSelection | null) => void>();
    renderIn(<Picker initial={{ kind: "attachment", items: [LECTURE] }} onChange={onChange} />);
    const panel = await open("Sources 1");
    await userEvent.click(within(panel).getByRole("tab", { name: "Library" }));
    expect(
      within(panel).getByText("Choosing here replaces what you chose in Chat files."),
    ).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("checkbox", { name: /Enzyme kinetics/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: "library_item", items: [PASSAGE] });
  });

  it("searches the Library as the student types", async () => {
    const onQueryChange = vi.fn<(query: string) => void>();
    renderIn(<Picker search={library({ onQueryChange })} />);
    const panel = await open();
    await userEvent.click(within(panel).getByRole("tab", { name: "Library" }));
    await userEvent.type(
      within(panel).getByRole("searchbox", { name: "Search your Library" }),
      "e",
    );
    expect(onQueryChange).toHaveBeenLastCalledWith("e");
  });

  it("keeps a chosen Library item listed when the search no longer finds it", async () => {
    renderIn(
      <Picker
        initial={{ kind: "library_item", items: [BOOK] }}
        search={library({ query: "kinetics", results: [PASSAGE] })}
      />,
    );
    const panel = await open("Sources 1");
    expect(within(panel).getAllByRole("checkbox")).toHaveLength(2);
    expect(within(panel).getByRole("checkbox", { name: /Campbell Biology/ })).toBeChecked();
  });

  // Retracted since it was chosen: what the Library says now stands; where it is not listed, what it said.
  it.each([
    ["listed", BOOK, [{ ...BOOK, description: "Retracted paper" }]],
    ["not listed", { ...BOOK, description: "Retracted paper" }, []],
  ])("keeps saying what a chosen item is, %s", async (_, chosen, results) => {
    renderIn(
      <Picker initial={{ kind: "library_item", items: [chosen] }} search={library({ results })} />,
    );
    const panel = await open("Sources 1");
    expect(
      within(panel).getByRole("checkbox", { name: /Campbell Biology/ }),
    ).toHaveAccessibleDescription("Retracted paper");
  });

  it("says what is empty, what is loading and what failed, with a way to try again", async () => {
    const onRetry = vi.fn<() => void>();
    const { rerender } = renderIn(<Picker files={[]} search={library({ results: [] })} />);
    const panel = await open();
    // With no files in this chat, the panel opens on the Library.
    expect(within(panel).getByRole("tab", { name: "Library" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(panel).getByText("Your Library is empty. Save sources there to answer from them."),
    ).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("tab", { name: "Chat files" }));
    expect(
      within(panel).getByText("Files you add to this chat show up here once they’re ready."),
    ).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("tab", { name: "Library" }));

    rerender(
      <I18nProvider locale="en">
        <Picker files={[]} search={library({ results: [], query: "x" })} />
      </I18nProvider>,
    );
    expect(await screen.findByText("Nothing in your Library matches that.")).toBeInTheDocument();

    // Files that would be listed are still being read: the Library is not empty, nor without a match.
    rerender(
      <I18nProvider locale="en">
        <Picker files={[]} search={library({ results: [], query: "x", waiting: true })} />
      </I18nProvider>,
    );
    expect(
      await screen.findByText(
        "Files you saved are still being read. They show up here once they’re ready.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Nothing in your Library matches that.")).toBeNull();

    rerender(
      <I18nProvider locale="en">
        <Picker files={[]} search={library({ results: [], pending: true })} />
      </I18nProvider>,
    );
    expect(await screen.findByText("Searching your Library")).toBeInTheDocument();

    rerender(
      <I18nProvider locale="en">
        <Picker files={[]} search={library({ results: [], failed: true, onRetry })} />
      </I18nProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t search your Library.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("answers from what the student studies, which takes no sources", async () => {
    const onChange = vi.fn<(next: SourceSelection | null) => void>();
    renderIn(<Picker onChange={onChange} />);
    const panel = await open();
    await userEvent.click(within(panel).getByRole("tab", { name: "My studies" }));
    const choice = within(panel).getByRole("checkbox", { name: /Answer from what I study/ });
    expect(within(panel).getByText("Biology · King Saud University")).toBeInTheDocument();
    await userEvent.click(choice);
    expect(onChange).toHaveBeenLastCalledWith({ kind: "course_context", items: [] });
    expect(screen.getByRole("button", { name: "Sources 1" })).toHaveAccessibleDescription(
      "1 source chosen",
    );
  });

  it("chooses one course, and choosing another replaces it", async () => {
    const onChange = vi.fn<(next: SourceSelection | null) => void>();
    renderIn(<Picker onChange={onChange} />);
    const panel = await open();
    await userEvent.click(within(panel).getByRole("tab", { name: "Courses" }));
    const group = within(panel).getByRole("radiogroup", { name: "Courses" });
    await userEvent.click(within(group).getByRole("radio", { name: /Cell biology/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: "course", items: [CELLS] });
    await userEvent.click(within(group).getByRole("radio", { name: /Optics/ }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: "course", items: [OPTICS] });
    expect(within(group).getByRole("radio", { name: /Cell biology/ })).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Sources 1" })).toHaveAccessibleDescription(
      "1 source chosen",
    );
  });

  it("searches the catalogue as the student types, and keeps the chosen course listed", async () => {
    const onQueryChange = vi.fn<(query: string) => void>();
    renderIn(
      <Picker
        initial={{ kind: "course", items: [CELLS] }}
        catalogue={courses({ query: "optics", results: [OPTICS], onQueryChange })}
      />,
    );
    const panel = await open("Sources 1");
    expect(within(panel).getByRole("tab", { name: "Courses" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await userEvent.type(within(panel).getByRole("searchbox", { name: "Search courses" }), "s");
    expect(onQueryChange).toHaveBeenLastCalledWith("opticss");
    const radios = within(panel)
      .getAllByRole("radio")
      .map((radio) => radio.closest("label")?.textContent ?? "");
    expect(radios[0]).toContain("Cell biology");
    expect(radios[1]).toContain("Optics");
    expect(within(panel).getByText("Northfield University")).toBeInTheDocument();
  });

  it("says what is empty, what matches nothing and what failed in Courses", async () => {
    const onRetry = vi.fn<() => void>();
    const { rerender } = renderIn(<Picker catalogue={courses({ results: [] })} />);
    const panel = await open();
    await userEvent.click(within(panel).getByRole("tab", { name: "Courses" }));
    expect(within(panel).getByText("Search for a course by its name or code.")).toBeVisible();

    rerender(
      <I18nProvider locale="en">
        <Picker catalogue={courses({ query: "zzz", results: [] })} />
      </I18nProvider>,
    );
    expect(await screen.findByText("No course matches that.")).toBeVisible();

    rerender(
      <I18nProvider locale="en">
        <Picker catalogue={courses({ results: [], failed: true, onRetry })} />
      </I18nProvider>,
    );
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn’t find courses.");
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("does not offer My studies when nothing is declared", async () => {
    renderIn(<Picker course={null} />);
    const panel = await open();
    expect(within(panel).queryByRole("tab", { name: "My studies" })).toBeNull();
  });

  it("stops at the limit, keeping the chosen ones changeable", async () => {
    renderIn(<Picker max={1} initial={{ kind: "attachment", items: [LECTURE] }} />);
    const panel = await open("Sources 1");
    expect(within(panel).getByText("You can choose up to 1 source.")).toBeInTheDocument();
    expect(within(panel).getByRole("checkbox", { name: "Lab notes.docx" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(within(panel).getByRole("checkbox", { name: "Lecture 7.pdf" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("leaves another kind free at the limit, since choosing there starts anew", async () => {
    renderIn(<Picker max={1} initial={{ kind: "attachment", items: [LECTURE] }} />);
    const panel = await open("Sources 1");
    await userEvent.click(within(panel).getByRole("tab", { name: "Library" }));
    expect(within(panel).getByRole("checkbox", { name: /Campbell Biology/ })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(within(panel).queryByText("You can choose up to 1 source.")).toBeNull();
  });

  it("opens again on the kind that is chosen", async () => {
    renderIn(<Picker />);
    let panel = await open();
    await userEvent.click(within(panel).getByRole("tab", { name: "Library" }));
    await userEvent.click(within(panel).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    panel = await open();
    expect(within(panel).getByRole("tab", { name: "Chat files" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("closes on Done, focus back on the control", async () => {
    renderIn(<Picker />);
    const panel = await open();
    await userEvent.click(within(panel).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "Sources" })).toHaveFocus();
  });

  it("speaks Arabic, with Arabic plurals at the limit", async () => {
    renderIn(<Picker max={2} initial={{ kind: "attachment", items: FILES }} />, "ar");
    await userEvent.click(screen.getByRole("button", { name: /المصادر/ }));
    const panel = await screen.findByRole("dialog", { name: "الإجابة فقط من" });
    expect(within(panel).getByRole("tab", { name: "ملفات المحادثة" })).toBeInTheDocument();
    expect(within(panel).getByText("يمكنك اختيار مصدرين على الأكثر.")).toBeInTheDocument();
  });
});

describe("Sources: Writer documents", () => {
  it("narrows to the documents chosen, and reads more of them on request", async () => {
    const onChange = vi.fn<(next: SourceSelection | null) => void>();
    const onMore = vi.fn<() => void>();
    renderIn(<Picker written={documents({ onMore })} onChange={onChange} />);
    await open();
    await userEvent.click(screen.getByRole("tab", { name: "Writer" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "Essay on osmosis" }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: "document", items: [ESSAY] });
    await userEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(onMore).toHaveBeenCalledOnce();
  });

  it("says when there are none, and offers another try when they could not be read", async () => {
    const onRetry = vi.fn<() => void>();
    const { unmount } = renderIn(<Picker written={documents({ results: [] })} />);
    await open();
    await userEvent.click(screen.getByRole("tab", { name: "Writer" }));
    expect(screen.getByText("Documents you write in Writer show up here.")).toBeVisible();
    unmount();
    renderIn(<Picker written={documents({ results: [], failed: true, onRetry })} />);
    await open();
    await userEvent.click(screen.getByRole("tab", { name: "Writer" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t load your documents.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
