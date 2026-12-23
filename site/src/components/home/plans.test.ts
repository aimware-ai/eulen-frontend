import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPlans, plansToShow, type PublishedPlans } from "./plans";

const published: PublishedPlans = {
  default_interval: "year",
  plans: [
    { tier: "plus", interval: "month", amount: "9.00", currency: "usd", daily_equivalent: "0.30" },
    { tier: "plus", interval: "year", amount: "90.00", currency: "usd", daily_equivalent: "0.25" },
    { tier: "pro", interval: "year", amount: "180.00", currency: "usd", daily_equivalent: "0.49" },
    { tier: "max", interval: "year", amount: "360.00", currency: "usd", daily_equivalent: "0.99" },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("plansToShow", () => {
  it("keeps the backend's default period, in the order it serves the plans", () => {
    expect(plansToShow(published).map((plan) => plan.tier)).toEqual(["plus", "pro", "max"]);
  });

  it("shows nothing it cannot sell", () => {
    expect(plansToShow({ ...published, plans: [] })).toEqual([]);
  });
});

describe("fetchPlans", () => {
  it("reads the plans from the API's origin", async () => {
    const fetchMock = vi.fn<(input: URL) => Promise<Response>>(async () =>
      Response.json(published),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await fetchPlans("https://api.example.test", new AbortController().signal);
    expect(result.default_interval).toBe("year");
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("https://api.example.test/v1/plans");
  });

  it("fails on a refusal and on a shape it cannot read", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    await expect(
      fetchPlans("https://api.example.test", new AbortController().signal),
    ).rejects.toThrow("503");
    vi.stubGlobal("fetch", async () => Response.json({ plans: "none" }));
    await expect(
      fetchPlans("https://api.example.test", new AbortController().signal),
    ).rejects.toThrow("expected array");
  });
});
