import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import { type Draft, EMPTY_DRAFT } from "../drafts";
import { ME_KEY, type Me } from "../preferences";
import { ComposerFieldProvider } from "./focus";

/** The drafts store as the starters use it: what they write, and the files they attach. */
const drafts = vi.hoisted(() => ({
  updates: [] as { key: string; change: (draft: Draft) => Draft }[],
  attach: vi.fn<(key: string, files: readonly File[]) => number | null>(),
  scope: null as Draft["scope"],
}));
vi.mock("../drafts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../drafts")>()),
  useDraftActions: () => ({
    update: (key: string, change: (draft: Draft) => Draft) => drafts.updates.push({ key, change }),
  }),
  useDraft: () => ({ ...EMPTY_DRAFT, scope: drafts.scope }),
  useUploads: () => ({ attach: drafts.attach }),
}));

const { Starters } = await import("./Starters");

const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: null,
  major: null,
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null,
  created_at: "2026-12-03T09:00:00+00:00",
  country: "JO",
  academic_year: null,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

const POOL = {
  remaining_5h: "40",
  remaining_5d: "300",
  capacity_5h: "50",
  capacity_5d: "400",
  fraction_remaining: "0.75",
  near: false,
};

function usage(free: { session_used: boolean } | null) {
  return {
    general: { pool: "general", ...POOL },
    web_search: { pool: "web_search", ...POOL },
    overage_credits: "0",
    free_allowance: free,
  };
}

const THREAD = {
  id: "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  title: "Enzymes",
  creator_user_id: ME.id,
  study_group_id: null,
  archived_at: null,
  created_at: "2026-12-20T09:00:00Z",
  last_activity_at: "2026-12-20T09:00:00Z",
  course_id: null,
};

/** A made-up course, chosen for the message. */
const COURSE: Draft["scope"] = {
  kind: "course",
  items: [{ id: "8c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e61", label: "Cell biology · BIO 201" }],
};

const fetchMock = vi.fn<typeof fetch>();

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): URL {
  return new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
}

function serve({
  free = null,
  threads = [],
}: { free?: { session_used: boolean } | null; threads?: unknown[] } = {}) {
  fetchMock.mockImplementation((input) => {
    const url = urlOf(input);
    if (url.pathname === "/v1/usage") return Promise.resolve(json(200, usage(free)));
    if (url.pathname === "/v1/threads") {
      return Promise.resolve(json(200, { threads, next_cursor: null }));
    }
    if (url.pathname === "/v1/capabilities/attachments") {
      return Promise.resolve(
        json(200, {
          accepted: [{ mime: "application/pdf", extensions: [".pdf"], max_bytes: 50_000_000 }],
          max_per_message: 10,
        }),
      );
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
}

function setup(me: Me = ME, locale: "en" | "ar" = "en") {
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, me);
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => locale,
  });
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <ComposerFieldProvider>
          <Starters />
        </ComposerFieldProvider>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <I18nProvider locale={locale}>
      <ApiProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
}

/** The draft after every change the starters made, from an empty one. */
function written(): Draft {
  return drafts.updates.reduce((draft, { change }) => change(draft), EMPTY_DRAFT);
}

beforeEach(() => {
  drafts.updates.length = 0;
  drafts.scope = null;
  drafts.attach.mockReset();
  drafts.attach.mockReturnValue(null);
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  setDeviceLocale("en");
});

describe("Starters", () => {
  it("offers three ways to start, and says what the free answer covers on Idle", async () => {
    serve({ free: { session_used: false } });
    setup();
    expect(await screen.findByRole("button", { name: "Add your last lecture" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Explain a topic you’re studying" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Write three things you remember" })).toHaveAttribute(
      "href",
      "/cards/new?start=remember",
    );
    expect(
      screen.getByText(
        "Asking about a lecture or a topic uses your one free answer, the lecture’s file included. Stopping the answer early uses it too. Writing your own flashcards is free.",
      ),
    ).toBeVisible();
  });

  it("attaches the chosen lecture to the new chat and asks for its three main ideas, unsent", async () => {
    serve();
    setup();
    const lecture = await screen.findByRole("button", { name: "Add your last lecture" });
    await waitFor(() => expect(lecture).toBeEnabled());
    const input = document.querySelector<HTMLInputElement>(".eulen-starters input[type=file]");
    if (input === null) throw new Error("The lecture starter has no file input.");
    const file = new File(["%PDF-1.7"], "Lecture 9.pdf", { type: "application/pdf" });
    await userEvent.upload(input, file);
    expect(drafts.attach).toHaveBeenCalledWith("new", [file]);
    expect(written().text).toBe("What are the three main ideas of this lecture?");
    // A paid plan is not told about a free answer.
    expect(screen.queryByText(/free answer/)).toBeNull();
  });

  it("names the student's major in the topic starter, and keeps words already written", async () => {
    serve();
    setup({ ...ME, major: { id: "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f", name: "Biology" } });
    await userEvent.click(
      await screen.findByRole("button", { name: "Explain a topic from your major" }),
    );
    expect(written().text).toBe("Explain this topic from Biology to me, step by step: ");
    const typed = drafts.updates[0]?.change({ ...EMPTY_DRAFT, text: "my own words" });
    expect(typed?.text).toBe("my own words");
  });

  it("offers only flashcards once Idle's free answer is used, and says why", async () => {
    serve({ free: { session_used: true } });
    setup();
    expect(
      await screen.findByRole("link", { name: "Write three things you remember" }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add your last lecture" })).toBeNull();
    expect(
      screen.getByText("You’ve used your free answer. Writing your own flashcards is still free."),
    ).toBeVisible();
  });

  it("gives a lecturer exams to write and lectures to plan, and no flashcards of their own", async () => {
    serve({ free: { session_used: false } });
    setup({ ...ME, role: "lecturer" });
    await userEvent.click(await screen.findByRole("button", { name: "Write an exam" }));
    expect(written().text).toBe(
      "Write an exam with a marking guide. The course, the level and how long it should take: ",
    );
    expect(
      screen.getByRole("button", { name: "Turn a lecture into exam questions" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Plan a lecture" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add your last lecture" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Write three things you remember" })).toBeNull();
    expect(screen.getByText(/^Any of these uses your one free answer/)).toBeVisible();
  });

  it("gives a researcher papers, evidence and designs, and asks a chosen paper the hard questions", async () => {
    serve();
    setup({ ...ME, role: "researcher" });
    expect(await screen.findByRole("button", { name: "Read a paper critically" })).toBeVisible();
    expect(screen.getByRole("button", { name: "See what the evidence says" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Sharpen a study design" })).toBeVisible();
    expect(screen.queryByText(/lecture|exam|studying/)).toBeNull();
    const input = document.querySelector<HTMLInputElement>(".eulen-starters input[type=file]");
    if (input === null) throw new Error("The paper starter has no file input.");
    await userEvent.upload(input, new File(["%PDF-1.7"], "Paper.pdf", { type: "application/pdf" }));
    expect(written().text).toBe(
      "What does this paper claim, how does it support each claim, and where is it weak?",
    );
  });

  it("offers nothing that needs an answer once a lecturer's free one is used", async () => {
    serve({ free: { session_used: true } });
    setup({ ...ME, role: "lecturer" });
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([input]) => urlOf(input).pathname === "/v1/usage")).toBe(
        true,
      ),
    );
    await waitFor(() => expect(document.querySelector(".eulen-starters")).toBeNull());
  });

  it("is not offered to a student who already has a conversation", async () => {
    serve({ threads: [THREAD] });
    setup();
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([input]) => urlOf(input).pathname === "/v1/threads")).toBe(
        true,
      ),
    );
    await waitFor(() => expect(document.querySelector(".eulen-starters")).toBeNull());
    expect(screen.queryByRole("link", { name: "Write three things you remember" })).toBeNull();
  });

  it("offers a returning student a chosen course's own ways to start, and puts one in the draft", async () => {
    drafts.scope = COURSE;
    serve({ threads: [THREAD] });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Quiz me" }));
    expect(written().text).toBe(
      "Quiz me on this course, one question at a time, and wait for my answer before you go on.",
    );
    expect(screen.getByRole("button", { name: "Explain it to Eulen" })).toBeVisible();
    // The first conversation's own ways in are past.
    expect(screen.queryByRole("button", { name: "Add your last lecture" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Write three things you remember" })).toBeNull();
  });

  it("asks for the solution's file before asking what is right in it", async () => {
    drafts.scope = COURSE;
    serve({ threads: [THREAD] });
    setup();
    const check = await screen.findByRole("button", { name: "Check my solution" });
    await waitFor(() => expect(check).toBeEnabled());
    const input = document.querySelector<HTMLInputElement>(".eulen-starters input[type=file]");
    if (input === null) throw new Error("The solution starter has no file input.");
    const file = new File(["%PDF-1.7"], "Solution.pdf", { type: "application/pdf" });
    await userEvent.upload(input, file);
    expect(drafts.attach).toHaveBeenCalledWith("new", [file]);
    expect(written().text).toBe(
      "Check my solution: what is right, where it first goes wrong, and why.",
    );
  });

  it("gives a returning lecturer the course's exam and lecture to write", async () => {
    drafts.scope = COURSE;
    serve({ threads: [THREAD] });
    setup({ ...ME, role: "lecturer" });
    await userEvent.click(await screen.findByRole("button", { name: "Plan a lecture" }));
    expect(written().text).toBe(
      "Plan a lecture for this course, with its outcomes and timings, on: ",
    );
    expect(screen.queryByRole("button", { name: "Quiz me" })).toBeNull();
  });

  it("offers a course's starters to nobody whose free answer is used", async () => {
    drafts.scope = COURSE;
    serve({ free: { session_used: true }, threads: [] });
    setup();
    expect(
      await screen.findByRole("link", { name: "Write three things you remember" }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Quiz me" })).toBeNull();
  });

  it("speaks Arabic", async () => {
    setDeviceLocale("ar");
    serve({ free: { session_used: false } });
    setup({ ...ME, preferred_language: "ar" }, "ar");
    expect(await screen.findByRole("button", { name: "أضِف محاضرتك الأخيرة" })).toBeVisible();
    expect(screen.getByRole("link", { name: "اكتب ثلاثة أشياء تتذكرها" })).toBeVisible();
  });
});
