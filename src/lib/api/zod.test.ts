import { describe, expect, it, vi } from "vitest";
import { lazySchema, z } from "./zod";

describe("lazySchema", () => {
  it("builds the schema the first time it is asked for, not when it is declared", () => {
    const build = vi.fn<() => z.ZodUUID>(() => z.uuid());
    const id = lazySchema(build);
    expect(build).not.toHaveBeenCalled();

    expect(id().safeParse("3f1c1c2e-8a4b-4c55-9d3e-2b1f7c6a9e10").success).toBe(true);
    expect(id().safeParse("not an id").success).toBe(false);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it("hands out the same schema every time", () => {
    const text = lazySchema(() => z.string().trim().min(1));
    expect(text()).toBe(text());
  });
});
