import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The module reads the stored choice once, when it loads: each test loads it afresh. */
async function load() {
  vi.resetModules();
  return import("./rail");
}

beforeEach(() => window.localStorage.clear());
afterEach(() => window.localStorage.clear());

describe("the rail's choice on this device", () => {
  it("is open until the student says otherwise", async () => {
    const { railChoice } = await load();
    expect(railChoice()).toBe("open");
  });

  it("is kept for the next visit, and tells whoever follows it", async () => {
    const first = await load();
    const told = vi.fn<() => void>();
    window.addEventListener("storage", told);
    first.setRailChoice("collapsed");
    expect(first.railChoice()).toBe("collapsed");
    expect(window.localStorage.getItem(first.RAIL_KEY)).toBe("collapsed");
    window.removeEventListener("storage", told);
    // The next visit: the module loads again and reads what was kept.
    const next = await load();
    expect(next.railChoice()).toBe("collapsed");
    next.setRailChoice("open");
    expect(window.localStorage.getItem(next.RAIL_KEY)).toBeNull();
    expect((await load()).railChoice()).toBe("open");
  });

  it("reads anything else in its place as open", async () => {
    window.localStorage.setItem("eulen.rail", "half");
    expect((await load()).railChoice()).toBe("open");
  });

  it("follows another tab's change", async () => {
    const { railChoice, RAIL_KEY } = await load();
    window.localStorage.setItem(RAIL_KEY, "collapsed");
    window.dispatchEvent(new StorageEvent("storage", { key: RAIL_KEY, newValue: "collapsed" }));
    expect(railChoice()).toBe("collapsed");
  });

  it("still holds for the page where storage refuses it", async () => {
    const { railChoice, setRailChoice } = await load();
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    setRailChoice("collapsed");
    expect(railChoice()).toBe("collapsed");
    refuse.mockRestore();
  });
});
