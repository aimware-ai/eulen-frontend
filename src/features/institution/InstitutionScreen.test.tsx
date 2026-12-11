import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setAccountLocale, setDeviceLocale } from "../../lib/i18n/preference";
import { ME_KEY, type Me } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { InstitutionScreen } = await import("./InstitutionScreen");

const ME: Me = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01",
  email: "registrar@example.edu",
  email_verified: true,
  role: null,
  display_name: null,
  picture: null,
  picture_suspended: false,
  presence_mode: "automatic",
  residence: null,
  university: null,
  major: null,
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  reasoning_default: "medium",
  council_reasoning_default: "medium",
  timezone: null,
  created_at: "2026-12-01T09:00:00+00:00",
  institution_admin: true,
};

const LINA = "a0000000-0000-4000-8000-000000000001";
const OMAR = "a0000000-0000-4000-8000-000000000003";

function seatsBody(overrides: Record<string, unknown> = {}) {
  return {
    institution_id: "11111111-1111-4111-8111-111111111111",
    institution_name: "Northfield College",
    tier: "pro",
    status: "active",
    paid_through: "2099-09-01T00:00:00+00:00",
    seats_purchased: 3,
    seats_redeemed: 2,
    seats: [
      {
        seat_id: LINA,
        status: "redeemed",
        holder_user_id: "b0000000-0000-4000-8000-000000000001",
        holder_email: "lina@example.edu",
        redeemed_at: "2026-11-01T10:00:00+00:00",
      },
      {
        seat_id: "a0000000-0000-4000-8000-000000000002",
        status: "available",
        holder_user_id: null,
        holder_email: null,
        redeemed_at: null,
      },
      {
        seat_id: OMAR,
        status: "redeemed",
        holder_user_id: "b0000000-0000-4000-8000-000000000003",
        holder_email: "omar@example.edu",
        redeemed_at: "2026-12-09T10:00:00+00:00",
      },
    ],
    ...overrides,
  };
}

const USAGE = {
  institution_id: "11111111-1111-4111-8111-111111111111",
  seats: [
    {
      seat_id: LINA,
      user_id: "b0000000-0000-4000-8000-000000000001",
      email: "lina@example.edu",
      actions: 12,
      credits_spent: "4.5",
    },
    {
      seat_id: OMAR,
      user_id: "b0000000-0000-4000-8000-000000000003",
      email: "omar@example.edu",
      actions: 40,
      credits_spent: "20.25",
    },
  ],
  total_actions: 52,
  total_credits_spent: "24.75",
};

const fetchMock = vi.fn<typeof fetch>();
let seatsAnswer: () => Response;
let usageAnswer: () => Response | Promise<Response>;
let meAnswer: () => Response;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

class StillObserver {
  observe(): void {
    // Nothing resizes in jsdom.
  }
  unobserve(): void {
    // Nothing was observed.
  }
  disconnect(): void {
    // Nothing was observed.
  }
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", StillObserver);
  seatsAnswer = () => json(200, seatsBody());
  usageAnswer = () => json(200, USAGE);
  meAnswer = () => json(200, ME);
  fetchMock.mockImplementation((input) => {
    const url = urlOf(input);
    if (url.endsWith("/v1/institution/seats")) return Promise.resolve(seatsAnswer());
    if (url.endsWith("/v1/institution/usage")) return Promise.resolve(usageAnswer());
    if (url.endsWith("/v1/me")) return Promise.resolve(meAnswer());
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  setAccountLocale(null);
  // The account's language is kept for the device too: back to English for the next test.
  setDeviceLocale("en");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function institutionCalls() {
  return fetchMock.mock.calls.filter(([input]) => urlOf(input).includes("/v1/institution/"));
}

function setup(me: Me | null = ME, locale: "en" | "ar" = "en") {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => locale,
  });
  const queryClient = createQueryClient();
  if (me !== null) queryClient.setQueryData(ME_KEY, me);
  const router = createRouter({
    routeTree: createRootRoute({ component: InstitutionScreen }),
    history: createMemoryHistory({ initialEntries: ["/institution"] }),
  });
  render(
    <I18nProvider locale={locale}>
      <ApiProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
  return { queryClient };
}

describe("InstitutionScreen", () => {
  it("shows the plan, the boundary, the seats and who holds them, with their use", async () => {
    setup();
    expect(
      await screen.findByRole("heading", { level: 2, name: "Northfield College" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Pro for 3 seats, paid through September 1, 2099."),
    ).toBeInTheDocument();
    expect(screen.getByText(/You can’t see what they ask, write or upload\./)).toBeInTheDocument();
    // Active: no standing banner.
    expect(screen.queryByText(/on hold/)).toBeNull();

    expect(screen.getByText("2 of 3 activated")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Giving out keys" })).toBeInTheDocument();
    expect(screen.getByText(`${window.location.origin}/key#KEY`)).toBeInTheDocument();

    // Totals as the backend summed them.
    const totals = screen.getByText("Actions", { selector: "dt" }).closest("dl")!;
    expect(within(totals).getByText("52")).toBeInTheDocument();
    expect(within(totals).getByText("24.8")).toBeInTheDocument();

    const table = await screen.findByRole("table", { name: "Students on a seat" });
    const rows = within(table).getAllByRole("row").slice(1);
    // The unused seat is not a row; the holders sort by address.
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("lina@example.edu");
    expect(rows[0]).toHaveTextContent("12");
    expect(rows[1]).toHaveTextContent("omar@example.edu");
    expect(rows[1]).toHaveTextContent("20.3");
  });

  it("finds a holder by address", async () => {
    const user = userEvent.setup();
    setup();
    const table = await screen.findByRole("table", { name: "Students on a seat" });
    await user.type(screen.getByRole("searchbox"), "omar");
    await waitFor(() => expect(within(table).getAllByRole("row")).toHaveLength(2));
    expect(within(table).getByText("omar@example.edu")).toBeInTheDocument();
  });

  it("tells anyone but the admin what the page is for, without asking for the institution", async () => {
    setup({ ...ME, institution_admin: false });
    expect(
      await screen.findByRole("heading", {
        name: "This page is for an institution’s administrator",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Use a key" })).toHaveAttribute("href", "/activate");
    expect(institutionCalls()).toHaveLength(0);
  });

  it("reads the account again and shows the same when the backend refuses", async () => {
    seatsAnswer = () =>
      json(403, { error: { code: "not_entitled", message: "Not on your plan.", details: null } });
    setup();
    expect(
      await screen.findByRole("heading", {
        name: "This page is for an institution’s administrator",
      }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([input]) => urlOf(input).endsWith("/v1/me"))).toBe(true),
    );
  });

  it("says a lapsed plan's consequence and who renews it", async () => {
    seatsAnswer = () => json(200, seatsBody({ status: "lapsed" }));
    setup();
    expect(
      await screen.findByText(
        /Your institution’s plan is on hold until it’s renewed\..*Students who already joined keep Pro until September 1, 2099\. To renew, contact the person at Eulen you made the agreement with\./,
      ),
    ).toBeInTheDocument();
    // Keys can't be used meanwhile, so nothing explains handing them out.
    expect(screen.queryByRole("heading", { name: "Giving out keys" })).toBeNull();
  });

  it("says an ended plan ended, on its date", async () => {
    seatsAnswer = () => json(200, seatsBody({ paid_through: "2026-01-31T00:00:00+00:00" }));
    setup();
    expect(
      await screen.findByText(
        /Your institution’s plan ended on January 31, 2026, and students’ seats ended with it\./,
      ),
    ).toBeInTheDocument();
  });

  it("shows the seats when only the use failed, never as zero", async () => {
    const user = userEvent.setup();
    usageAnswer = () => json(404, { error: { code: "not_found", message: null, details: null } });
    setup();
    expect(
      await screen.findByText("How much students use couldn’t load, so it isn’t shown."),
    ).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Students on a seat" });
    expect(within(table).queryByRole("columnheader", { name: /Actions/ })).toBeNull();
    expect(screen.queryByText("Actions", { selector: "dt" })).toBeNull();

    usageAnswer = () => json(200, USAGE);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Actions", { selector: "dt" })).toBeInTheDocument();
  });

  it("says nobody has activated a seat yet", async () => {
    seatsAnswer = () =>
      json(
        200,
        seatsBody({
          seats_redeemed: 0,
          seats: [
            {
              seat_id: "a0000000-0000-4000-8000-000000000002",
              status: "available",
              holder_user_id: null,
              holder_email: null,
              redeemed_at: null,
            },
          ],
        }),
      );
    usageAnswer = () =>
      json(200, { ...USAGE, seats: [], total_actions: 0, total_credits_spent: "0" });
    setup();
    expect(await screen.findByText("No seats activated yet")).toBeInTheDocument();
    expect(screen.getByText("0 of 3 activated")).toBeInTheDocument();
  });

  it("says the page failed, with Try again and the reference", async () => {
    seatsAnswer = () =>
      json(
        500,
        { error: { code: "internal_error", message: null, details: null } },
        { "X-Correlation-ID": "corr-123" },
      );
    setup();
    // A 500 is tried three times with backoff before it is said.
    expect(
      await screen.findByText("Your institution’s page couldn’t load.", undefined, {
        timeout: 10_000,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByText(/corr-123/)).toBeInTheDocument();
  }, 15_000);

  it("reads in Arabic with Arabic-Indic digits and the address left to right", async () => {
    setAccountLocale("ar");
    setup({ ...ME, preferred_language: "ar" }, "ar");
    expect(await screen.findByText("المقاعد المفعّلة: ٢ من ٣")).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "الطلاب على المقاعد" });
    const address = within(table).getByText("lina@example.edu");
    expect(address).toHaveAttribute("dir", "ltr");
    expect(within(table).getByText("١٢")).toBeInTheDocument();
  });

  it("says the page failed when the account itself couldn't be read, never a skeleton for ever", async () => {
    meAnswer = () =>
      json(
        404,
        { error: { code: "not_found", message: null, details: null } },
        {
          "X-Correlation-ID": "corr-me",
        },
      );
    setup(null);
    expect(
      await screen.findByText("Your institution’s page couldn’t load.", undefined, {
        timeout: 5_000,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("shows the seats while the use is still on its way, without totals or zeros", async () => {
    usageAnswer = () => new Promise<Response>(() => undefined);
    setup();
    const table = await screen.findByRole(
      "table",
      { name: "Students on a seat" },
      { timeout: 5_000 },
    );
    expect(within(table).getByText("lina@example.edu")).toBeInTheDocument();
    expect(within(table).queryByRole("columnheader", { name: /Actions/ })).toBeNull();
    expect(screen.queryByText("Actions", { selector: "dt" })).toBeNull();
    expect(
      screen.queryByText("How much students use couldn’t load, so it isn’t shown."),
    ).toBeNull();
  });
});
