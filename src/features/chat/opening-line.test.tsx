import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { MESSAGES } from "../../lib/i18n/messages";
import { ME_KEY, type Me } from "../preferences";
import { greetingFor } from "./greeting";
import { useOpeningLine } from "./opening-line";

const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);

const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: null,
  display_name: "Sara",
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
  timezone: "Asia/Amman",
  created_at: "2026-12-03T09:00:00+00:00",
  country: null,
  academic_year: null,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

/** 17:00 UTC on 16 December: 20:00, the evening, in Amman (UTC+3). */
const NOW = new Date(Date.UTC(2026, 11, 16, 17, 0));

function Line() {
  return <h2>{useOpeningLine()}</h2>;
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
  const { container } = render(
    <ApiProvider client={client} queryClient={queryClient}>
      <I18nProvider locale={locale}>
        <Line />
      </I18nProvider>
    </ApiProvider>,
  );
  const heading = container.querySelector("h2");
  if (heading === null) throw new Error("No opening line was drawn.");
  return heading;
}

describe("the new chat's opening line", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("greets the student by name, on their account's clock, in its own direction", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(renderLine(ME).textContent).toBe(`Good evening, ${FSI}Sara${PDI}`);
  });

  it("greets them by name in Arabic, without addressing them by gender", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(renderLine({ ...ME, display_name: "سارة" }, "ar").textContent).toBe(
      `مساء الخير يا ${FSI}سارة${PDI}`,
    );
  });

  it("leaves a question or a remark as it is written, with no name in it", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    expect(renderLine(ME).textContent).toBe(MESSAGES.en["chat.newChat.evening.2"]);
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    expect(renderLine(ME).textContent).toBe(MESSAGES.en["chat.newChat.evening.3"]);
  });

  it("greets without a name where the account has none", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(renderLine({ ...ME, display_name: null }).textContent).toBe("Good evening");
  });

  it("reads this device's clock where the account has no time zone, or one this browser cannot read", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const device = MESSAGES.en[greetingFor(NOW, undefined, 0.5)];
    expect(renderLine({ ...ME, timezone: null }).textContent).toBe(device);
    expect(renderLine({ ...ME, timezone: "Not/A_Zone" }).textContent).toBe(device);
  });
});
