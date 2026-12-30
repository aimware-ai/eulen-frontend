import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createStore } from "zustand/vanilla";
import { type ApiClient, ApiProvider, createQueryClient, type RequestOptions } from "../../lib/api";
import { z } from "../../lib/api/zod";
import { type Auth, AuthProvider, type SessionState } from "../../lib/auth";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { ConversationProvider, type ThreadDetail, type TurnRequest } from "../conversation";
import { DraftsProvider, EMPTY_DRAFT } from "../drafts";
import { draftsStorageKey } from "../drafts/store";
import { ME_KEY, type Me } from "../preferences";
import { ChatComposer } from "./ChatComposer";
import { ComposerFieldProvider } from "./focus";

const STUDENT = "4fcdb152-8f5e-4a7d-9e95-a15dadad4e45";
const THREAD = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const REQUEST = "5adec263-9a6f-4b8e-8fa6-b26ebebe5f56";
const AT = "2026-12-05T01:00:00.123456+00:00";
const RECORD = `GET /v1/turn-requests/${REQUEST}`;

/** The words the record holds: the message was reworded after the tab remembered it. */
const REWORDED = "Reworded while it waited";

const ME: Me = {
  id: STUDENT,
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

/** The thread as it reads once the message's turn has come: nothing runs, nothing waits. */
const DETAIL: ThreadDetail = {
  thread: {
    id: THREAD,
    title: null,
    creator_user_id: STUDENT,
    study_group_id: null,
    course_id: null,
    archived_at: null,
    created_at: AT,
    last_activity_at: AT,
  },
  messages: [],
  turns: { running: null, queue: [] },
  research_runs: [],
  council_sessions: [],
};

/** The submission's record: refused for `code` before it started. */
function refused(code: string): TurnRequest {
  return {
    id: REQUEST,
    thread_id: THREAD,
    author_user_id: STUDENT,
    kind: "send",
    mode: "queue",
    status: "refused",
    content: REWORDED,
    position: null,
    generation_id: null,
    question_message_id: null,
    answer_message_id: null,
    skills: [],
    refusal: { code, details: null },
    resume_at: null,
    created_at: AT,
  };
}

const POOL = {
  remaining_5h: "40",
  remaining_5d: "300",
  capacity_5h: "50",
  capacity_5d: "400",
  fraction_remaining: "0.75",
  near: false,
};

/**
 * Idle's used allowance, as `GET /v1/usage` states it. The words differ from the app's own for this
 * code on purpose: they tell a reason said from the allowance apart from one said from the record.
 */
const USED = { code: "free_allowance_exhausted", message: "You have used your free answer." };

function usage(block: typeof USED | null) {
  return {
    general: { pool: "general", ...POOL },
    web_search: { pool: "web_search", ...POOL },
    overage_credits: "0",
    free_allowance: block === null ? null : { session_used: true },
    message_block: block,
  };
}

/** A sign-in step these tests never take. */
function unused() {
  return Promise.resolve({ ok: false as const, failure: "unexpected" as const, flow: null });
}

function signedIn(): Auth {
  return {
    session: createStore<SessionState>(() => ({
      status: "signed_in",
      userId: STUDENT,
      recovery: false,
    })),
    tokens: {
      getAccessToken: () => Promise.resolve(null),
      refreshAccessToken: () => Promise.resolve(null),
    },
    ready: () => Promise.resolve(),
    signUp: unused,
    signIn: unused,
    signInWith: unused,
    resendConfirmation: unused,
    requestPasswordReset: unused,
    updatePassword: unused,
    signInMethods: () => Promise.resolve({ password: false, providers: [], pendingEmail: null }),
    changeEmail: unused,
    sendReauthenticationCode: unused,
    changePassword: unused,
    completeRedirect: unused,
    signOut: () => Promise.resolve(),
    signOutOthers: unused,
    onSignOut: () => () => undefined,
  };
}

/**
 * The composer of a thread whose page was loaded again while a message waited: the tab's storage
 * remembers the send, with the words it was sent with, and the thread no longer lists it. `code` is
 * what its record says it was refused for; `blocks` is what the allowance states at each reading.
 */
function setup(code: string, blocks: (reading: number) => typeof USED | null) {
  sessionStorage.setItem(
    draftsStorageKey(STUDENT),
    JSON.stringify({
      state: {
        drafts: {},
        waiting: { [REQUEST]: { key: THREAD, draft: { ...EMPTY_DRAFT, text: "As first sent" } } },
      },
      version: 0,
    }),
  );
  /** Every request made, as `"METHOD /path"`. */
  const calls: string[] = [];
  let readings = 0;
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) => {
      const name = `${call.method} ${call.path}`;
      calls.push(name);
      if (name === RECORD) return Promise.resolve(call.schema.parse(refused(code)));
      if (name === "GET /v1/me") return Promise.resolve(call.schema.parse(ME));
      if (name === "GET /v1/usage") {
        readings += 1;
        return Promise.resolve(call.schema.parse(usage(blocks(readings))));
      }
      // The plan, the skills and the courses are not what these tests are about.
      return Promise.reject(new Error(name));
    },
    requestPage: () => Promise.reject(new Error("unused")),
    requestBytes: () => Promise.reject(new Error("unused")),
    upload: () => Promise.reject(new Error("unused")),
    putToStorage: () => Promise.reject(new Error("unused")),
    readFromStorage: () => Promise.reject(new Error("unused")),
    readFileFromStorage: () => Promise.reject(new Error("unused")),
    stream: () => ({ close: () => undefined, lastEventId: null }),
    turnStream: () => ({ close: () => undefined, lastEventId: null }),
  };
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, ME);
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <DraftsProvider userId={STUDENT}>
          <ConversationProvider>
            <ComposerFieldProvider>
              <ChatComposer
                threadId={THREAD}
                detail={DETAIL}
                branch={null}
                research={{ open: false, question: null }}
                onResearchChange={() => undefined}
              />
            </ComposerFieldProvider>
          </ConversationProvider>
        </DraftsProvider>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <I18nProvider locale="en">
      <AuthProvider auth={signedIn()}>
        <ApiProvider client={client} queryClient={queryClient}>
          <RouterProvider router={router} />
        </ApiProvider>
      </AuthProvider>
    </I18nProvider>,
  );
  return calls;
}

const storedSchema = z.object({
  state: z.object({ waiting: z.record(z.string(), z.unknown()) }),
});

/** The backend's ids of the sends the tab's storage still remembers as waiting. */
function remembered(): string[] {
  const stored: unknown = JSON.parse(sessionStorage.getItem(draftsStorageKey(STUDENT)) ?? "null");
  return Object.keys(storedSchema.parse(stored).state.waiting);
}

/** The composer's field, once the record's words are back in it. */
async function putBack() {
  const field = await screen.findByRole("textbox", { name: "Message" }, { timeout: 5000 });
  await waitFor(() => expect(field).toHaveValue(REWORDED), { timeout: 5000 });
}

afterEach(() => {
  sessionStorage.clear();
});

describe("a waiting message refused after the page was loaded again", () => {
  it("is put back without holding the composer for a limit the account no longer has", async () => {
    // A plan was bought between the refusal and this read: the allowance states nothing.
    const calls = setup("free_allowance_exhausted", () => null);
    await putBack();
    // The allowance is read again after the record, not taken as it was read before the refusal.
    await waitFor(() =>
      expect(calls.lastIndexOf("GET /v1/usage")).toBeGreaterThan(calls.indexOf(RECORD)),
    );
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).not.toHaveAttribute("aria-disabled");
    expect(send).not.toHaveAccessibleDescription();
    expect(screen.queryByRole("button", { name: "See plans" })).toBeNull();
    expect(remembered()).toEqual([]);
  });

  it("leaves a limit that still stands to the allowance, which states it once read again", async () => {
    // The reading made when the page loaded was before the refusal, and states nothing yet.
    setup("free_allowance_exhausted", (reading) => (reading === 1 ? null : USED));
    await putBack();
    expect(await screen.findByRole("button", { name: "See plans" })).toBeVisible();
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toHaveAttribute("aria-disabled", "true");
    expect(send).toHaveAccessibleDescription(USED.message);
    expect(remembered()).toEqual([]);
  });

  it("says a refusal that is not a limit from its record, and does not hold the composer", async () => {
    // The address was confirmed since: the account in hand is a verified one.
    setup("email_unverified", () => null);
    await putBack();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Confirm your email to send messages.",
    );
    expect(screen.getByRole("button", { name: "Send" })).not.toHaveAttribute("aria-disabled");
    expect(remembered()).toEqual([]);
  });
});
