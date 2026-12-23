import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Me } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { MemorySection } = await import("./MemorySection");

/**
 * What Eulen remembers (23-settings-account.md §4.7), against the backend's shapes
 * (`eulen-backend` `eulen/memory/router.py`): the client's own logic, every state and every request it
 * sends. The real backend's behaviour is held by `e2e/backend/settings.spec.ts`.
 */
const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: "Lina",
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: { id: "0b6d3f0e-1c1a-4a3e-9c51-2f8f6f7b1a10", name: "Cairo University" },
  major: { id: "1c7e4f1f-2d2b-4b4f-8d62-3a9a7a8c2b21", name: "Mechanical Engineering" },
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: "Africa/Cairo",
  created_at: "2026-12-03T09:00:00+00:00",
  country: "JO",
  academic_year: null,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

function fact(id: string, content: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    content,
    category: "preference",
    created_at: "2026-12-08T09:00:00+00:00",
    updated_at: "2026-12-08T09:00:00+00:00",
    depends_on: "general",
    university: null,
    major: null,
    applies_now: true,
    applies_to_every_answer: false,
    ...extra,
  };
}

const IN_USE = fact("6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", "I prefer worked examples");
const SET_ASIDE = fact("7b2c3d4e-5f6a-4b7c-9d8e-0f1a2b3c4d5e", "My lab is on Tuesdays", {
  depends_on: "university",
  university: "Alexandria University",
  applies_now: false,
});

const fetchMock = vi.fn<typeof fetch>();
let page: { memories: unknown[]; limit: number };
let onPost: () => Response;
let onPatch: () => Response;
const sent: { method: string; url: string; body: unknown }[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  // The buttons' label changes are not under test, and jsdom draws no transitions to measure.
  document.documentElement.setAttribute("data-reduce-motion", "");
  page = { memories: [], limit: 200 };
  onPost = () => json(fact("8c3d4e5f-6a7b-4c8d-ae9f-1a2b3c4d5e6f", "I study at night"), 201);
  onPatch = () =>
    json({ ...SET_ASIDE, depends_on: "general", university: null, applies_now: true });
  sent.length = 0;
  fetchMock.mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : null;
    sent.push({ method, url, body });
    if (method === "GET" && url.endsWith("/v1/memories")) return json(page);
    if (method === "POST") return onPost();
    if (method === "PATCH") return onPatch();
    if (method === "DELETE") return new Response(null, { status: 204 });
    return json({});
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  document.documentElement.removeAttribute("data-reduce-motion");
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function Providers({ children }: { children: ReactNode }) {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => "en",
  });
  return (
    <ApiProvider client={client} queryClient={createQueryClient()}>
      <I18nProvider locale="en">{children}</I18nProvider>
    </ApiProvider>
  );
}

function renderSection() {
  render(
    <Providers>
      <MemorySection me={ME} />
    </Providers>,
  );
}

describe("Memory in Settings", () => {
  it("says it fills in as the student uses Eulen when nothing is remembered yet", async () => {
    renderSection();
    expect(await screen.findByText(/^Nothing yet\./)).toBeDefined();
    expect(screen.getByRole("textbox", { name: "Tell Eulen something to remember" })).toBeDefined();
  });

  it("adds a fact in the student's words, and lists it", async () => {
    renderSection();
    const field = await screen.findByRole("textbox", { name: "Tell Eulen something to remember" });
    await userEvent.type(field, "  I study at night  ");
    await userEvent.click(screen.getByRole("switch", { name: "Use in every answer" }));
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("I study at night")).toBeDefined();
    expect(sent.find((each) => each.method === "POST")?.body).toEqual({
      content: "I study at night",
      applies_to_every_answer: true,
    });
    expect(field).toHaveValue("");
  });

  it("keeps the words and says the backend's reason when memory is full", async () => {
    onPost = () =>
      json(
        {
          error: {
            code: "memory_full",
            message: "I'm holding as much as I can about you.",
            details: { limit: 200, stored: 200 },
          },
        },
        409,
      );
    renderSection();
    const field = await screen.findByRole("textbox", { name: "Tell Eulen something to remember" });
    await userEvent.type(field, "One more thing");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("I'm holding as much as I can about you.")).toBeDefined();
    expect(field).toHaveValue("One more thing");
    // Sent once: an add is never repeated on the student's behalf.
    expect(sent.filter((each) => each.method === "POST")).toHaveLength(1);
  });

  it("says memory is full before anything is typed, at the limit", async () => {
    page = { memories: [IN_USE], limit: 1 };
    renderSection();
    expect(
      await screen.findByText(/^Memory is full\. Eulen keeps up to 1 thing about you\./),
    ).toBeDefined();
    expect(screen.queryByRole("textbox", { name: "Tell Eulen something to remember" })).toBeNull();
  });

  it("lists facts set aside by a move apart, and brings one back into use", async () => {
    page = { memories: [IN_USE, SET_ASIDE], limit: 200 };
    renderSection();
    // Under Memory's own heading, which is the third level of its chapter.
    expect(screen.getByRole("heading", { name: "Memory", level: 3 })).toBeDefined();
    const heading = await screen.findByRole("heading", { name: "Not in use now", level: 4 });
    const group = heading.parentElement;
    if (group === null) throw new Error("The set-aside group has no container");
    expect(within(group).getByText("My lab is on Tuesdays")).toBeDefined();
    // The university's name is isolated in its own direction inside the sentence.
    expect(
      within(group).getByText(
        (_content, element) =>
          element?.tagName === "SPAN" &&
          element.textContent === "From when you were at Alexandria University",
      ),
    ).toBeDefined();
    await userEvent.click(within(group).getByRole("button", { name: "Still true of me" }));
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Not in use now" })).toBeNull(),
    );
    const patch = sent.find((each) => each.method === "PATCH");
    expect(patch?.url).toContain(`/v1/memories/${SET_ASIDE.id}`);
    expect(patch?.body).toEqual({ depends_on: "general" });
  });

  it("forgets a fact only after asking, with no undo promised", async () => {
    page = { memories: [IN_USE], limit: 200 };
    renderSection();
    await screen.findByText("I prefer worked examples");
    await userEvent.click(screen.getByRole("button", { name: "Forget" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/can’t be undone/)).toBeDefined();
    expect(sent.some((each) => each.method === "DELETE")).toBe(false);
    await userEvent.click(within(dialog).getByRole("button", { name: "Forget" }));
    await waitFor(() => expect(screen.queryByText("I prefer worked examples")).toBeNull());
    expect(sent.find((each) => each.method === "DELETE")?.url).toContain(
      `/v1/memories/${IN_USE.id}`,
    );
  });

  it("corrects a fact's words and where it applies, sending only what changed", async () => {
    page = { memories: [IN_USE], limit: 200 };
    onPatch = () => json({ ...IN_USE, content: "I prefer diagrams", depends_on: "major" });
    renderSection();
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const words = screen.getByRole("textbox", { name: "What Eulen remembers" });
    expect(words).toHaveFocus();
    await userEvent.clear(words);
    await userEvent.type(words, "I prefer diagrams");
    // Only what the profile names now is offered, with the fact's own place chosen.
    expect(screen.getByRole("radio", { name: "Always" })).toBeChecked();
    await userEvent.click(
      screen.getByRole("radio", { name: "While I study Mechanical Engineering" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("I prefer diagrams")).toBeDefined();
    expect(sent.find((each) => each.method === "PATCH")?.body).toEqual({
      content: "I prefer diagrams",
      depends_on: "major",
    });
    // Back where the edit began.
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
  });

  describe("when the browser's next frame comes before the list is drawn again", () => {
    // A frame may run before React commits an update that arrives from a callback (the cache tells
    // its readers in a later task): focus must still land on the button that is drawn.
    beforeEach(() => {
      vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
        callback(performance.now());
        return 0;
      });
    });
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("returns focus to Edit after a correction is saved", async () => {
      page = { memories: [IN_USE], limit: 200 };
      onPatch = () => json({ ...IN_USE, content: "I prefer diagrams" });
      renderSection();
      await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
      const words = screen.getByRole("textbox", { name: "What Eulen remembers" });
      await userEvent.clear(words);
      await userEvent.type(words, "I prefer diagrams");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(await screen.findByText("I prefer diagrams")).toBeDefined();
      await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
    });

    it("follows a fact brought back into use to its Edit in the other list", async () => {
      page = { memories: [SET_ASIDE], limit: 200 };
      renderSection();
      await userEvent.click(await screen.findByRole("button", { name: "Still true of me" }));
      await waitFor(() =>
        expect(screen.queryByRole("heading", { name: "Not in use now" })).toBeNull(),
      );
      await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
    });

    it("leaves focus alone once the student has moved on", async () => {
      page = { memories: [SET_ASIDE], limit: 200 };
      // The restore's answer is held until the student has moved on.
      const held: { answer?: (response: Response) => void } = {};
      const listed = fetchMock.getMockImplementation();
      fetchMock.mockImplementation(async (input, init) => {
        if ((init?.method ?? "GET") === "PATCH") {
          return new Promise<Response>((resolve) => {
            held.answer = resolve;
          });
        }
        if (listed === undefined) throw new Error("No fetch double");
        return listed(input, init);
      });
      renderSection();
      await userEvent.click(await screen.findByRole("button", { name: "Still true of me" }));
      // The student goes elsewhere before the answer arrives…
      const field = screen.getByRole("textbox", { name: "Tell Eulen something to remember" });
      await userEvent.click(field);
      await waitFor(() => expect(held.answer).toBeDefined());
      if (held.answer === undefined) throw new Error("The restore was not sent");
      held.answer(
        json({ ...SET_ASIDE, depends_on: "general", university: null, applies_now: true }),
      );
      await waitFor(() =>
        expect(screen.queryByRole("heading", { name: "Not in use now" })).toBeNull(),
      );
      // …and the restored fact's arrival does not pull them back.
      expect(field).toHaveFocus();
    });
  });

  it("says under the words when the profile no longer names where a fact should apply", async () => {
    page = { memories: [IN_USE], limit: 200 };
    onPatch = () =>
      json({ error: { code: "invalid_scope", message: null, details: { reason: "x" } } }, 422);
    renderSection();
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("radio", { name: "While I’m at Cairo University" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(/^Your profile doesn’t name that university or major now\./),
    ).toBeDefined();
    expect(screen.getByRole("textbox", { name: "What Eulen remembers" })).toBeDefined();
  });

  it("moves focus to the next fact after forgetting one", async () => {
    const other = fact("9d4e5f6a-7b8c-4d9e-8fa0-2b3c4d5e6f7a", "I study at night");
    page = { memories: [IN_USE, other], limit: 200 };
    renderSection();
    await screen.findByText("I prefer worked examples");
    await userEvent.click(screen.getAllByRole("button", { name: "Forget" })[0]!);
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Forget" }));
    await waitFor(() => expect(screen.queryByText("I prefer worked examples")).toBeNull());
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
  });

  it("says in place when what Eulen remembers could not be read, and reads it again", async () => {
    let fails = true;
    fetchMock.mockImplementation(async () =>
      fails
        ? json({ error: { code: "internal_error", message: null } }, 400)
        : json({ memories: [IN_USE], limit: 200 }),
    );
    renderSection();
    await screen.findByText("Couldn’t load what Eulen remembers.");
    fails = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("I prefer worked examples")).toBeDefined();
  });
});
