import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EulenMark, markVersion } from "./EulenMark";

describe("EulenMark", () => {
  it("is the small version at 28 px and below, the standard one above (16-brand.md §3)", () => {
    expect(markVersion(16)).toBe("small");
    expect(markVersion(28)).toBe("small");
    expect(markVersion(28.5)).toBe("standard");
    expect(markVersion(48)).toBe("standard");
  });

  it("starts as the small version, the size the app frame draws it at by default", () => {
    const { container } = render(<EulenMark />);
    expect(container.querySelector("svg")).toHaveAttribute("data-version", "small");
  });
});
