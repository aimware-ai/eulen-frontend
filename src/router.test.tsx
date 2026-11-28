import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createAppRouter } from "./router";

async function renderAt(path: string) {
  const router = createAppRouter({ history: createMemoryHistory({ initialEntries: [path] }) });
  const view = render(<RouterProvider router={router} />);
  await waitFor(() => expect(router.state.status).toBe("idle"));
  return { router, view };
}

describe("createAppRouter", () => {
  it.each(["/", "/an-address-with-no-screen"])(
    "resolves %s through the root route",
    async (path) => {
      const { router } = await renderAt(path);
      expect(router.state.location.pathname).toBe(path);
      expect(router.state.matches).toHaveLength(1);
    },
  );

  it("renders no screen and no fallback text while no screen is built", async () => {
    const { view } = await renderAt("/an-address-with-no-screen");
    expect(view.container).toBeEmptyDOMElement();
  });
});
