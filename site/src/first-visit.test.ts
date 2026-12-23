import { describe, expect, it } from "vitest";
import { FIRST_VISIT_SCRIPT, VISITED_KEY } from "./first-visit";

interface Visit {
  path?: string;
  search?: string;
  zone?: string;
  languages?: string[];
  visited?: boolean;
  storage?: "ok" | "blocked";
}

/** Runs the page's own script against a browser described by `visit`; returns where it went, if anywhere. */
function run({
  path = "/",
  search = "",
  zone = "Europe/London",
  languages = ["en-GB"],
  visited = false,
  storage = "ok",
}: Visit): { went: string | null; stored: string | null } {
  const values = new Map<string, string>(visited ? [[VISITED_KEY, "1"]] : []);
  const localStorage = {
    getItem: (key: string) => {
      if (storage === "blocked") throw new Error("blocked");
      return values.get(key) ?? null;
    },
    setItem: (key: string, value: string) => values.set(key, value),
  };
  let went: string | null = null;
  const location = {
    pathname: path,
    search,
    hash: "",
    replace: (to: string) => {
      went = to;
    },
  };
  const navigator = { languages, language: languages[0] };
  const Intl = { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) };
  // oxlint-disable-next-line typescript/no-implied-eval -- runs the page's own inline script, as the browser does.
  new Function("localStorage", "location", "navigator", "Intl", FIRST_VISIT_SCRIPT)(
    localStorage,
    location,
    navigator,
    Intl,
  );
  return { went, stored: values.get(VISITED_KEY) ?? null };
}

describe("a first visit's language", () => {
  it("is Arabic at the front door for a browser in the Middle East, keeping the address's query", () => {
    expect(run({ zone: "Asia/Riyadh", search: "?ref=x" }).went).toBe("/ar?ref=x");
    expect(run({ zone: "Africa/Cairo" }).went).toBe("/ar");
    expect(run({ zone: "UTC", languages: ["en-AE", "en"] }).went).toBe("/ar");
  });

  it("is English elsewhere, whatever the browser's language", () => {
    expect(run({ zone: "Europe/Paris", languages: ["ar"] }).went).toBeNull();
    expect(run({ zone: "America/New_York", languages: ["en-US", "ar-SA"] }).went).toBeNull();
    expect(run({ zone: "Asia/Tehran", languages: ["fa-IR"] }).went).toBeNull();
  });

  it("is chosen once: a later visit, or a visitor who chose English, is never moved", () => {
    expect(run({ zone: "Asia/Dubai", visited: true }).went).toBeNull();
    expect(run({ zone: "Asia/Dubai" }).stored).toBe("1");
  });

  it("never moves an address other than the front door, and marks the visit there too", () => {
    expect(run({ zone: "Asia/Riyadh", path: "/pricing" })).toEqual({ went: null, stored: "1" });
    expect(run({ zone: "Asia/Riyadh", path: "/ar" }).went).toBeNull();
  });

  it("leaves the visitor where they are when the browser's storage cannot be used", () => {
    expect(run({ zone: "Asia/Riyadh", storage: "blocked" }).went).toBeNull();
  });
});
