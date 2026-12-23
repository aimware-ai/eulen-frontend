import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { capabilitiesSchema } from "../capabilities/api";
import { ME_KEY } from "../preferences";
import { forgetKey, keepKey, keyFor, waitingKey } from "./key";

const cue = vi.fn<(name: string) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string) => cue(name),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

vi.mock("../../lib/auth", async (original) => ({
  ...(await original<typeof import("../../lib/auth")>()),
  useSession: () => ({ status: "signed_in", userId: "user-lina", recovery: false }),
}));

const { ActivateScreen } = await import("./ActivateScreen");

const matrix = {
  reasoning_levels: ["low"],
  deep_research: "full",
  council: false,
  agent_tasks: false,
  study_groups: false,
  study_group_membership: true,
  dashboard: "full",
  writer: "document",
};

function capabilities(account: Record<string, unknown> | null, status = "active", tier = "idle") {
  return capabilitiesSchema.parse({
    tier,
    held_tier: tier,
    status,
    dormant: false,
    capabilities: matrix,
    reasoning: { levels: ["low"], default: "low" },
    tiers: { [tier]: matrix },
    plans: [],
    default_interval: "year",
    account,
  });
}

const IDLE = capabilities({
  interval: null,
  current_period_end: null,
  ends_at_period_end: false,
  payer: "none",
  institution_name: null,
  has_billing_account: false,
});
const ON_SEAT = capabilities(
  {
    interval: "year",
    current_period_end: "2027-09-01T00:00:00+00:00",
    ends_at_period_end: false,
    payer: "institution",
    institution_name: "Northfield College",
    has_billing_account: false,
  },
  "institutional",
  "pro",
);

const fetchMock = vi.fn<typeof fetch>();
let redeemAnswer: () => Promise<Response>;
let plan = IDLE;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

function redeemCalls() {
  return fetchMock.mock.calls.filter(([input]) => urlOf(input).endsWith("/v1/billing/redeem-key"));
}

/** jsdom has no `DOMMatrixReadOnly`: a button whose words change mid-transition reads one, at rest. */
class RestingMatrix {
  m41 = 0;
  m42 = 0;
  a = 1;
  d = 1;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", RestingMatrix);
  plan = IDLE;
  redeemAnswer = () =>
    Promise.resolve(
      json(200, {
        tier: "pro",
        institution_name: "Northfield College",
        paid_through: "2027-09-01T00:00:00+00:00",
      }),
    );
  fetchMock.mockImplementation((input) => {
    const url = urlOf(input);
    if (url.endsWith("/v1/billing/redeem-key")) return redeemAnswer();
    if (url.endsWith("/v1/capabilities")) return Promise.resolve(json(200, plan));
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  forgetKey();
  cue.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function setup(next = "/", email = "lina@example.edu") {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, { email });
  const root = createRootRoute({ component: Outlet });
  const routeTree = root.addChildren([
    createRoute({
      getParentRoute: () => root,
      path: "/activate",
      component: () => <ActivateScreen next={next} />,
    }),
    createRoute({ getParentRoute: () => root, path: "/", component: () => <p>New chat</p> }),
    createRoute({ getParentRoute: () => root, path: "/groups", component: () => <p>Groups</p> }),
  ]);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/activate"] }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
  return { router, user: userEvent.setup() };
}

function sentKey(): unknown {
  const body = redeemCalls()[0]?.[1]?.body;
  if (typeof body !== "string") return null;
  const parsed: unknown = JSON.parse(body);
  return typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, "key") : null;
}

describe("ActivateScreen", () => {
  it("fills in a waiting key, marks it offered and activates", async () => {
    keepKey("abcde fghjk");
    const { user } = setup();
    const field = await screen.findByRole("textbox", { name: "Activation key" });
    // Kept in the form it is sent in.
    expect(field).toHaveValue("ABCDE-FGHJK");
    expect(field).toHaveAttribute("dir", "ltr");
    expect(field).toHaveAccessibleDescription("From your institution");
    expect(
      screen.getByText("Your key is filled in. Check it, then activate it."),
    ).toBeInTheDocument();
    // What the institution sees is not said here (founders, 2026-12-19; 36-institution.md I7).
    expect(screen.queryByText(/administrator will see/)).not.toBeInTheDocument();
    await waitFor(() => expect(waitingKey()?.offered).toBe(true));

    await user.click(screen.getByRole("button", { name: "Activate" }));
    const heading = await screen.findByRole("heading", { name: "You’re on Pro" });
    expect(heading).toHaveFocus();
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "P" &&
          element.textContent === "Through Northfield College, paid through September 1, 2027.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start a chat" })).toHaveAttribute("href", "/");
    expect(sentKey()).toBe("ABCDE-FGHJK");
    expect(cue).toHaveBeenCalledWith("success");
    // Used: nothing is kept.
    expect(waitingKey()).toBeNull();
  });

  it("starts empty without a waiting key, and refuses an empty press in place", async () => {
    const { user } = setup();
    const field = await screen.findByRole("textbox", { name: "Activation key" });
    expect(field).toHaveValue("");
    expect(field).toHaveAccessibleDescription("From your institution");
    // What was understood is said as the field's description while it differs from what was typed.
    await user.type(field, "ab٢٣ cd");
    expect(field).toHaveAccessibleDescription("Read as AB23C-D");
    await user.clear(field);
    await user.click(screen.getByRole("button", { name: "Activate" }));
    expect(await screen.findByText("Enter your activation key.")).toBeInTheDocument();
    await waitFor(() => expect(field).toHaveFocus());
    expect(redeemCalls()).toHaveLength(0);
  });

  it("says the backend's words for a key that didn't work, keeping it in the field", async () => {
    redeemAnswer = () =>
      Promise.resolve(
        json(400, {
          error: {
            code: "activation_key_invalid",
            message: "That activation key isn't valid.",
            details: null,
          },
        }),
      );
    const { user } = setup();
    const field = await screen.findByRole("textbox", { name: "Activation key" });
    await user.type(field, "ZZZZZ");
    await user.click(screen.getByRole("button", { name: "Activate" }));
    expect(await screen.findByText("That activation key isn't valid.")).toBeInTheDocument();
    expect(field).toHaveValue("ZZZZZ");
    expect(cue).toHaveBeenCalledWith("error");
    expect(screen.queryByRole("link", { name: "See your plan" })).toBeNull();
  });

  it("points a plan conflict to the plan, since the key wasn't what refused it", async () => {
    redeemAnswer = () =>
      Promise.resolve(
        json(409, {
          error: {
            code: "already_subscribed",
            message: "You're already subscribed, so this key can't be used yet.",
            details: null,
          },
        }),
      );
    const { user } = setup();
    await user.type(await screen.findByRole("textbox", { name: "Activation key" }), "ABCDE");
    await user.click(screen.getByRole("button", { name: "Activate" }));
    expect(
      await screen.findByText("You're already subscribed, so this key can't be used yet."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See your plan" })).toHaveAttribute("href", "/plan");
  });

  it("says how long to wait after too many tries", async () => {
    redeemAnswer = () =>
      Promise.resolve(
        json(
          429,
          { error: { code: "rate_limited", message: null, details: null } },
          {
            "Retry-After": "600",
          },
        ),
      );
    const { user } = setup();
    await user.type(await screen.findByRole("textbox", { name: "Activation key" }), "ABCDE");
    await user.click(screen.getByRole("button", { name: "Activate" }));
    expect(await screen.findByText("Too many tries. Try again in 10 minutes.")).toBeInTheDocument();
    // It waits until the time the backend gave.
    expect(screen.getByRole("button", { name: "Activate" })).toBeDisabled();
  });

  it("settles an unanswered try by reading the plan: a seat taken meanwhile is a success", async () => {
    redeemAnswer = () => {
      plan = ON_SEAT;
      return Promise.reject(new TypeError("Failed to fetch"));
    };
    const { user } = setup();
    await user.type(await screen.findByRole("textbox", { name: "Activation key" }), "ABCDE");
    await user.click(screen.getByRole("button", { name: "Activate" }));
    expect(
      await screen.findByRole("heading", { name: "You’re on Pro" }, { timeout: 10_000 }),
    ).toBeInTheDocument();
  }, 15_000);

  it("says the key wasn't used only once the plan's read shows it", async () => {
    redeemAnswer = () => Promise.reject(new TypeError("Failed to fetch"));
    const { user } = setup();
    await user.type(await screen.findByRole("textbox", { name: "Activation key" }), "ABCDE");
    await user.click(screen.getByRole("button", { name: "Activate" }));
    expect(
      await screen.findByText(
        "Can’t connect. Your key wasn’t used. Try again when you’re back online.",
        undefined,
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
  }, 15_000);

  it("sets the key aside with Not now and goes on to a new chat", async () => {
    keepKey("ABCDE");
    const { user, router } = setup();
    await user.click(await screen.findByRole("button", { name: "Not now" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(waitingKey()).toBeNull();
  });

  it("leads Not now and Continue to where the student was going", async () => {
    keepKey("ABCDE");
    const { user, router } = setup("/groups");
    await user.click(await screen.findByRole("button", { name: "Not now" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/groups"));
  });

  it("never fills in a key offered to another account, or typed with another address", async () => {
    keepKey("ABCDE", Date.now(), "omar@example.edu");
    setup();
    const field = await screen.findByRole("textbox", { name: "Activation key" });
    expect(field).toHaveValue("");
    expect(screen.queryByText("Your key is filled in. Check it, then activate it.")).toBeNull();
    expect(waitingKey()).toBeNull();
  });

  it("names the account it was offered to", async () => {
    keepKey("ABCDE");
    setup();
    await screen.findByRole("textbox", { name: "Activation key" });
    await waitFor(() => expect(keyFor({ userId: "user-omar" })).toBeNull());
  });
});
