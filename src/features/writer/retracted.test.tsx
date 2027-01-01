import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Block } from "./content";
import { RetractedSourcesContext } from "./retracted";
import { WriterI18n } from "./WriterI18n";

/** Where Writer names a paper known to be retracted outside the editor: its pickers, reviews and versions. */

const PAPER = "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a10";
const SOUND = "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a11";

const item = (id: string, title: string, retracted: boolean) => ({
  id,
  title,
  kind: "bookmark",
  ingest_status: null,
  reference: { authors: ["Hale, R."], year: "2021", venue: null },
  source_retracted: retracted,
});
vi.mock("../library/queries", () => ({
  useLibraryItems: () => ({
    data: { pages: [{ body: [item(PAPER, "Withdrawn", true), item(SOUND, "Standing", false)] }] },
    isPending: false,
    isError: false,
  }),
}));
vi.mock("../chat/anchor", () => ({ useRouterAnchor: () => undefined }));

const { LibraryPicker } = await import("./LibraryPicker");
const { BlockView } = await import("./BlocksView");

afterEach(cleanup);

function show(children: ReactNode) {
  return render(
    <I18nProvider locale="en">
      <WriterI18n>
        <RetractedSourcesContext value={new Set([PAPER])}>{children}</RetractedSourcesContext>
      </WriterI18n>
    </I18nProvider>,
  );
}

function Picking({ max }: { max: number }) {
  const [value, setValue] = useState<Parameters<typeof LibraryPicker>[0]["value"]>([]);
  return (
    <LibraryPicker
      from="readable"
      label="Sources"
      searchLabel="Search"
      value={value}
      onChange={setValue}
      max={max}
    />
  );
}

describe("a retracted paper outside the editor", () => {
  it.each([
    ["one", 1, "radio"],
    ["several", 5, "checkbox"],
  ] as const)("is said when choosing %s, before and after it is chosen", async (_, max, role) => {
    show(<Picking max={max} />);
    const choice = () => screen.getByRole(role, { name: "Withdrawn" });
    expect(choice()).toHaveAccessibleDescription(/^Retracted paper/u);
    await userEvent.click(choice());
    expect(choice()).toBeChecked();
    expect(choice()).toHaveAccessibleDescription(/^Retracted paper/u);
    expect(screen.getByRole(role, { name: "Standing" })).not.toHaveAccessibleDescription(
      /Retracted/u,
    );
  });

  it("is marked once in a review or a version, after the whole of its reference", () => {
    const block: Block = {
      type: "paragraph",
      runs: [
        { text: "As " },
        { text: "Hale", reference: PAPER, style: "mla" },
        { text: " 12", italic: true, reference: PAPER, style: "mla" },
        { text: " and " },
        { text: "Osei", reference: SOUND, style: "mla" },
        { text: " say." },
      ],
    };
    const { container } = show(<BlockView block={block} />);
    expect(container.textContent).toBe("As Hale 12Retracted paper and Osei say.");
  });
});
