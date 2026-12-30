import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import type { Citation } from "../conversation";
import { usePagePicture } from "./source";

const CITATION: Citation = {
  id: "5d1c2b3a-4b1a-4c39-9a51-000000000001",
  quote: "Water moves.",
  document_title: "Campbell Biology",
  page: 14,
  bbox: null,
  char_start: 0,
  char_end: 12,
};
const PICTURE = "https://storage.eulen.test/page.webp";

const fetched = vi.fn<(url: string) => Promise<Response>>();

function pictureOf(citation: Citation | undefined) {
  const client = createApiClient({
    baseUrl: "https://api.eulen.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const queryClient = createQueryClient();
  const seen: string[] = [];
  const hook = renderHook(
    () => {
      const picture = usePagePicture(citation);
      seen.push(picture.status);
      return picture;
    },
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ApiProvider client={client} queryClient={queryClient}>
          {children}
        </ApiProvider>
      ),
    },
  );
  return { ...hook, seen };
}

beforeEach(() => {
  fetched.mockReset();
  vi.stubGlobal("fetch", (input: RequestInfo | URL) =>
    fetched(input instanceof Request ? input.url : String(input)),
  );
  URL.createObjectURL = () => "blob:page";
  URL.revokeObjectURL = () => undefined;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("usePagePicture", () => {
  it("asks for nothing, and holds no place, for a source with no page", async () => {
    const { result, seen } = pictureOf({ ...CITATION, page: null });
    await Promise.resolve();
    expect(result.current).toEqual({ status: "none" });
    expect(new Set(seen)).toEqual(new Set(["none"]));
    expect(fetched).not.toHaveBeenCalled();
  });

  it("never shows a place for a picture the backend turns out not to have", async () => {
    fetched.mockResolvedValue(
      Response.json({ error: { code: "not_found", message: "Not found." } }, { status: 404 }),
    );
    const { result, seen } = pictureOf(CITATION);
    await waitFor(() => expect(fetched).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current).toEqual({ status: "none" });
    expect(new Set(seen)).toEqual(new Set(["none"]));
  });

  it("holds the picture's place at its size once the backend names one, then shows it", async () => {
    const { promise: picture, resolve: send } = Promise.withResolvers<Response>();
    fetched.mockImplementation((url) =>
      url === PICTURE
        ? picture
        : Promise.resolve(Response.json({ url: PICTURE, page: 14, width: 1275, height: 1650 })),
    );
    const { result } = pictureOf(CITATION);
    await waitFor(() =>
      expect(result.current).toEqual({ status: "loading", width: 1275, height: 1650 }),
    );
    await waitFor(() => expect(fetched).toHaveBeenCalledWith(PICTURE));
    send(new Response("picture"));
    await waitFor(() =>
      expect(result.current).toMatchObject({ status: "ready", src: "blob:page", width: 1275 }),
    );
  });
});
