import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES } from "../../lib/i18n/messages";
import { NoteEditor, TagEditor } from "./Editors";
import { LIBRARY_MESSAGES } from "./messages";

// The Save button's label changes in place; with reduced motion it does so without the morph jsdom
// cannot measure.
beforeEach(() => document.documentElement.setAttribute("data-reduce-motion", ""));
afterEach(() => document.documentElement.removeAttribute("data-reduce-motion"));

function Words({ children }: { children: React.ReactNode }) {
  return (
    <IntlProvider
      locale={LOCALES.en.intlLocale}
      messages={{ ...MESSAGES.en, ...LIBRARY_MESSAGES.en }}
    >
      {children}
    </IntlProvider>
  );
}

function Tags({ onChange }: { onChange: (tags: string[]) => void }) {
  const [tags, setTags] = useState(["thermo"]);
  return (
    <TagEditor
      tags={tags}
      maxTags={2}
      maxLength={5}
      onChange={(next) => {
        onChange(next);
        setTags(next);
      }}
    />
  );
}

describe("the tag editor", () => {
  it("adds a tag on Enter, once, and removes one with its button", () => {
    const onChange = vi.fn<(tags: string[]) => void>();
    render(<Tags onChange={onChange} />, { wrapper: Words });
    const field = screen.getByRole("textbox", { name: "Add a tag" });
    fireEvent.change(field, { target: { value: " exam " } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith(["thermo", "exam"]);
    expect(screen.getByRole("button", { name: /Remove tag.*exam/ })).toBeInTheDocument();
    expect(field).toHaveValue("");

    // At the limit the field says so and adds nothing more.
    expect(field).toBeDisabled();
    expect(screen.getByText("You can add up to 2 tags.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Remove tag.*thermo/ }));
    expect(onChange).toHaveBeenLastCalledWith(["exam"]);
  });

  it("refuses a tag over the length limit, saying so", () => {
    const onChange = vi.fn<(tags: string[]) => void>();
    render(<Tags onChange={onChange} />, { wrapper: Words });
    const field = screen.getByRole("textbox", { name: "Add a tag" });
    fireEvent.change(field, { target: { value: "toolong" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("A tag can have up to 5 characters.")).toBeInTheDocument();
  });
});

describe("the note editor", () => {
  it("keeps the words in the field when a save is refused, and offers Save again", async () => {
    let saved: string | null = "A";
    function Note() {
      const [note, setNote] = useState<string | null>(saved);
      return (
        <NoteEditor
          note={note}
          maxLength={100}
          onSave={(text) => {
            // Optimistic, then refused: the note shown goes to the new words and back.
            setNote(text);
            return Promise.resolve().then(() => {
              setNote(saved);
              return false;
            });
          }}
        />
      );
    }
    render(<Note />, { wrapper: Words });
    const field = screen.getByRole("textbox", { name: "Your note" });
    fireEvent.change(field, { target: { value: "B" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Save" })).toBeEnabled();
    expect(field).toHaveValue("B");
    saved = null;
  });
});
