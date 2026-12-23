import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { ME_KEY, type Me } from "../preferences";
import { useMe } from "../preferences/usePreferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

// The router's anchor needs a router; the link's address is what is checked here.
vi.mock("./anchor", () => ({ useRouterAnchor: () => undefined }));

const { StudiesLine } = await import("./StudiesLine");

const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: null,
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: null,
  major: null,
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null,
  created_at: "2026-12-03T09:00:00+00:00",
  country: "JO",
  academic_year: null,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

const UNIVERSITY = {
  id: "7f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  name: "جامعة العلوم والتكنولوجيا",
};
const MAJOR = { id: "6f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f", name: "Mechanical Engineering" };

/** The line as the chat's composer draws it: from the account in the cache. */
function Line() {
  const me = useMe().data;
  return me === undefined ? null : <StudiesLine me={me} />;
}

function renderLine(me: Me, locale: "en" | "ar" = "en") {
  const queryClient = createQueryClient();
  queryClient.setQueryData(ME_KEY, me);
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => locale,
  });
  const result = render(
    <ApiProvider client={client} queryClient={queryClient}>
      <I18nProvider locale={locale}>
        <Line />
      </I18nProvider>
    </ApiProvider>,
  );
  return { queryClient, ...result };
}

describe("the context line under the composer", () => {
  it("names the major and the university, each in its own direction, with the way to change them", () => {
    const { container } = renderLine({ ...ME, university: UNIVERSITY, major: MAJOR });
    const line = container.querySelector("p");
    expect(line).toHaveTextContent(
      "I’m keeping in mind: Mechanical Engineering at جامعة العلوم والتكنولوجيا",
    );
    // A name in either script keeps its own direction inside the sentence.
    expect([...container.querySelectorAll("bdi")].map((each) => each.textContent)).toEqual([
      "Mechanical Engineering",
      "جامعة العلوم والتكنولوجيا",
    ]);
    expect(screen.getByRole("link", { name: "Change" })).toHaveAttribute(
      "href",
      "/settings#profile",
    );
  });

  it("names only what was declared", () => {
    const { container, unmount } = renderLine({ ...ME, major: MAJOR });
    expect(container.querySelector("p")).toHaveTextContent(
      "I’m keeping in mind: Mechanical Engineering",
    );
    expect(container).not.toHaveTextContent(" at ");
    unmount();
    const university = renderLine({ ...ME, university: UNIVERSITY });
    expect(university.container.querySelector("p")).toHaveTextContent(
      "I’m keeping in mind: جامعة العلوم والتكنولوجيا",
    );
  });

  it("draws nothing when neither is declared", () => {
    const { container } = renderLine({ ...ME, display_name: "Lina", residence: "Amman" });
    expect(container).toBeEmptyDOMElement();
  });

  it("follows the profile as it changes, and leaves once nothing is declared", async () => {
    const { container, queryClient } = renderLine(ME);
    expect(container).toBeEmptyDOMElement();
    // The account's cache, as a profile edit in Settings writes its answer into it.
    act(() => {
      queryClient.setQueryData<Me>(ME_KEY, { ...ME, major: MAJOR });
    });
    await waitFor(() =>
      expect(container.querySelector("p")).toHaveTextContent("Mechanical Engineering"),
    );
    act(() => {
      queryClient.setQueryData<Me>(ME_KEY, { ...ME, major: { ...MAJOR, name: "Physics" } });
    });
    await waitFor(() =>
      expect(container.querySelector("p")).toHaveTextContent("I’m keeping in mind: Physics"),
    );
    act(() => {
      queryClient.setQueryData<Me>(ME_KEY, ME);
    });
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("speaks Arabic", () => {
    const { container } = renderLine({ ...ME, university: UNIVERSITY, major: MAJOR }, "ar");
    expect(container.querySelector("p")).toHaveTextContent(
      "أضع في اعتباري: Mechanical Engineering في جامعة العلوم والتكنولوجيا",
    );
    expect(screen.getByRole("link", { name: "تغيير" })).toHaveAttribute(
      "href",
      "/settings#profile",
    );
    const majorOnly = renderLine({ ...ME, major: MAJOR }, "ar");
    expect(majorOnly.container.querySelector("p")).toHaveTextContent(
      "أضع في اعتباري: Mechanical Engineering",
    );
  });
});
