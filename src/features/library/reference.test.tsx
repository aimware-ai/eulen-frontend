import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "../../components/toast/Toaster";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { ReferenceFields } from "./api";
import { LibraryI18n } from "./LibraryI18n";
import { fieldsOf, formOf, nameLine, namesOf, problemsOf } from "./reference";
import { ReferenceLookup } from "./ReferenceLookup";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

const ITEM = "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a10";
/** Made up for these tests. */
const FOUND: ReferenceFields = {
  title: "How leaves drink",
  kind: "article",
  authors: [
    { given: "Lina", family: "Haddad", literal: "" },
    { given: "", family: "", literal: "Northfield Institute, Botany" },
  ],
  editors: [],
  published_on: "2024-03",
  venue: "Leaves",
  volume: "4",
  issue: null,
  pages: null,
  publisher: null,
  place: null,
  edition: null,
  doi: "10.1000/leaves",
  url: null,
  accessed_on: null,
  abstract: "Kept though the form never shows it.",
};

describe("a reference's details as a form", () => {
  it("come back as they were when nothing is changed", () => {
    expect(fieldsOf(formOf(FOUND), FOUND)).toEqual(FOUND);
  });

  it("split a new name at its first comma, in either script, and keep an organisation whole", () => {
    expect(namesOf("Aziz, Rana\nحداد، لينا\n\n World Health Body ", [])).toEqual([
      { given: "Rana", family: "Aziz", literal: "" },
      { given: "لينا", family: "حداد", literal: "" },
      { given: "", family: "", literal: "World Health Body" },
    ]);
    expect(nameLine({ given: "", family: "Plato", literal: "" })).toBe("Plato");
  });

  it("say what can be put right before sending", () => {
    const wrong = {
      ...formOf(FOUND),
      title: " ",
      published_on: "2024-02-31",
      accessed_on: "2026",
      doi: "leaves",
      url: "example.org",
    };
    expect([...problemsOf(wrong)].toSorted()).toEqual([
      "accessed_on",
      "doi",
      "published_on",
      "title",
      "url",
    ]);
    expect(problemsOf(formOf(FOUND)).size).toBe(0);
  });
});

interface Sent {
  method: string;
  path: string;
  body: unknown;
}

function show(answers: Readonly<Record<string, unknown>>) {
  const sent: Sent[] = [];
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    const text = await request.text();
    sent.push({
      method: request.method,
      path: pathname,
      body: text === "" ? null : JSON.parse(text),
    });
    const answer = answers[`${request.method} ${pathname}`];
    return Response.json(answer ?? { error: { code: "not_found" } }, {
      status: answer === undefined ? 404 : 200,
    });
  });
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const root = createRootRoute();
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: "/",
        component: () => (
          <LibraryI18n>
            <ReferenceLookup />
          </LibraryI18n>
        ),
      }),
      createRoute({
        getParentRoute: () => root,
        path: "/library/$itemId",
        component: () => <p>The item&apos;s page</p>,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <RouterProvider router={router} />
        <Toaster />
      </ApiProvider>
    </I18nProvider>,
  );
  return sent;
}

describe("adding one reference", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("finds it by its DOI, shows it to be checked, then saves what the student left", async () => {
    const user = userEvent.setup();
    const sent = show({
      "POST /v1/references/lookup": { reference: FOUND, failure: null },
      "POST /v1/library/items/reference": {
        id: ITEM,
        kind: "reference_import",
        title: "How leaves drink",
      },
    });
    await user.type(await screen.findByLabelText("DOI or web address"), "10.1000/leaves");
    await user.click(screen.getByRole("button", { name: "Find it" }));

    const title = await screen.findByLabelText("Title");
    expect(title).toHaveValue("How leaves drink");
    expect(screen.getByLabelText("Journal")).toHaveValue("Leaves");
    // It has a volume, so the rest of the details are open.
    const volume = screen.getByLabelText("Volume");
    await user.clear(volume);
    await user.type(volume, "5");
    expect(sent).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Add to Library" }));

    await screen.findByText("The item's page");
    expect(sent[1]).toEqual({
      method: "POST",
      path: "/v1/library/items/reference",
      body: { ...FOUND, volume: "5" },
    });
  });

  it("says why nothing was found, and takes it by hand with the DOI kept", async () => {
    const user = userEvent.setup();
    const sent = show({ "POST /v1/references/lookup": { reference: null, failure: "not_found" } });
    const field = await screen.findByLabelText("DOI or web address");
    await user.type(field, "10.1000/none");
    await user.click(screen.getByRole("button", { name: "Find it" }));
    await screen.findByText(/Nothing was found for this/);
    expect(field).toHaveAttribute("aria-invalid", "true");

    await user.click(screen.getByRole("button", { name: "Write it yourself" }));
    expect(await screen.findByLabelText("DOI")).toHaveValue("10.1000/none");
    await user.click(screen.getByRole("button", { name: "Add to Library" }));
    await screen.findByText("Write its title.");
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveFocus());
    expect(sent).toHaveLength(1);
  });
});
