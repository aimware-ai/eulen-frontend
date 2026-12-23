import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "../../components/toast/Toaster";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { type LibraryItem, itemSchema } from "./api";
import { CopyCitation } from "./CopyCitation";
import { LibraryI18n } from "./LibraryI18n";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const ITEM: LibraryItem = itemSchema.parse({
  id: "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a10",
  kind: "reference_import",
  title: "How leaves drink",
});

describe("copying a citation", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("writes it in the chosen style and copies the words with their italics", async () => {
    const styles: unknown[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const { style } = await new Request(input, init).json();
      styles.push(style);
      return Response.json({
        citations: [
          {
            item_id: ITEM.id,
            entry: [
              { text: "Haddad, L. <b> ", italic: false },
              { text: "Leaves", italic: true },
            ],
            in_text: [{ text: `(Haddad, ${String(style)})`, italic: false }],
            number: null,
            language: "en",
          },
        ],
      });
    });
    const parts: Record<string, Blob>[] = [];
    vi.stubGlobal(
      "ClipboardItem",
      // Called with `new`, as the browser's is: a function, since only what it was given matters.
      function ClipboardItem(data: Record<string, Blob>) {
        parts.push(data);
      },
    );
    const user = userEvent.setup();
    const write = vi.fn<() => Promise<void>>(() => Promise.resolve());
    vi.spyOn(navigator.clipboard, "write").mockImplementation(write);
    const client = createApiClient({
      baseUrl: "https://api.test",
      tokens: {
        getAccessToken: () => Promise.resolve("token"),
        refreshAccessToken: () => Promise.resolve("token"),
      },
      language: () => "en",
    });
    render(
      <I18nProvider locale="en">
        <ApiProvider client={client} queryClient={createQueryClient()}>
          <LibraryI18n>
            <CopyCitation item={ITEM} />
          </LibraryI18n>
          <Toaster />
        </ApiProvider>
      </I18nProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Copy citation" }));
    expect(await screen.findByText("(Haddad, apa)")).toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: "Style" }));
    await user.click(await screen.findByRole("option", { name: "MLA" }));
    expect(await screen.findByText("(Haddad, mla)")).toBeInTheDocument();
    expect(styles).toEqual(["apa", "mla"]);

    await user.click(screen.getByRole("button", { name: "Copy: For your reference list" }));
    await waitFor(() => expect(write).toHaveBeenCalledOnce());
    expect(await parts[0]?.["text/plain"]?.text()).toBe("Haddad, L. <b> Leaves");
    // The words stay words: what looks like markup in a title is never made markup.
    expect(await parts[0]?.["text/html"]?.text()).toBe(
      "<p><span>Haddad, L. &lt;b&gt; </span><i>Leaves</i></p>",
    );
  });
});
