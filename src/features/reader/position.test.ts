import { beforeEach, describe, expect, it } from "vitest";
import { KEPT_FILES, keepPage, lastPlace } from "./position";

const lastPage = (user: string, file: string) => lastPlace(user, file)?.page ?? null;

describe("where the student was in each file", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps the page per account and file", () => {
    keepPage("u1", "f1", 12);
    keepPage("u2", "f1", 3);
    expect(lastPage("u1", "f1")).toBe(12);
    expect(lastPage("u2", "f1")).toBe(3);
    expect(lastPage("u1", "f2")).toBeNull();
  });

  it("forgets the oldest files beyond the ones it keeps", () => {
    for (let index = 0; index <= KEPT_FILES; index += 1) keepPage("u1", `f${index}`, 2, index);
    expect(lastPage("u1", "f0")).toBeNull();
    expect(lastPage("u1", `f${KEPT_FILES}`)).toBe(2);
  });

  it("drops what is not a place, and survives what is not JSON", () => {
    window.localStorage.setItem(
      "eulen.reader.places.u1",
      JSON.stringify({ a: { page: 0, at: 1 }, b: { page: 4, at: 2 }, c: "x" }),
    );
    expect(lastPage("u1", "a")).toBeNull();
    expect(lastPage("u1", "b")).toBe(4);
    window.localStorage.setItem("eulen.reader.places.u1", "{");
    expect(lastPage("u1", "b")).toBeNull();
  });
});
