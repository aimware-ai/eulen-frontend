import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "../../lib/api/zod";
import {
  type ApiClient,
  ApiProvider,
  type BytesOptions,
  createQueryClient,
  type EventStreamOptions,
  type RequestOptions,
  type UploadOptions,
} from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { PersonAvatar } from "./PersonAvatar";
import { useMe } from "../preferences";
import { checkPicture, servedSize, useUploadPicture } from "./pictures";
import { PresenceProvider, usePresence, usePresenceMode } from "./presence";

const CAPABILITIES = {
  accepted_types: ["image/jpeg", "image/png", "image/webp"],
  max_bytes: 10_000_000,
  min_side: 64,
  sizes: [96, 192, 384],
};

const LINA = "6f2c3a4e-1b2d-4c5e-8f9a-0b1c2d3e4f50";
const SAMI = "7a3d4b5f-2c3e-4d6f-9a0b-1c2d3e4f5061";
const PICTURE = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";

interface Fake {
  client: ApiClient;
  stream: { options: EventStreamOptions | null; closed: boolean };
  requests: { method: string; path: string }[];
  bytes: BytesOptions[];
}

/**
 * The client's contract, answered from fixtures: every answer goes through the request's own schema,
 * as the real client's do, so a fixture that drifted from the backend's shape fails here.
 */
function fakeClient(answers: Record<string, unknown> = {}): Fake {
  const stream: Fake["stream"] = { options: null, closed: false };
  const requests: Fake["requests"] = [];
  const bytes: BytesOptions[] = [];
  const answer = (method: string, path: string): unknown =>
    path === "/v1/capabilities/pictures" ? CAPABILITIES : answers[`${method} ${path}`];
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(options: RequestOptions<Schema>) => {
      requests.push({ method: options.method, path: options.path });
      return Promise.resolve(options.schema.parse(answer(options.method, options.path)));
    },
    requestPage: () => Promise.reject(new Error("unused")),
    requestBytes: (options) => {
      bytes.push(options);
      return Promise.resolve(new Blob([new Uint8Array([1, 2, 3])], { type: "image/webp" }));
    },
    putToStorage: () => Promise.reject(new Error("unused")),
    readFromStorage: () => Promise.reject(new Error("unused")),
    readFileFromStorage: () => Promise.reject(new Error("unused")),
    upload: async <Schema extends z.ZodType>(options: UploadOptions<Schema>) => {
      options.onProgress?.(0, 100);
      options.onProgress?.(50, 100);
      // The transfer takes a moment, as a real one does: long enough to be seen part-way.
      await new Promise((resolve) => setTimeout(resolve, 50));
      return options.schema.parse(answer(options.method, options.path));
    },
    stream: (options) => {
      stream.options = options;
      return {
        close: () => {
          stream.closed = true;
        },
        lastEventId: null,
      };
    },
    turnStream: () => {
      throw new Error("No turn is submitted here.");
    },
  };
  return { client, stream, requests, bytes };
}

function wrap(fake: Fake, children: ReactNode, presence = true) {
  const queryClient = createQueryClient();
  return {
    queryClient,
    ui: (
      <I18nProvider locale="en">
        <ApiProvider client={fake.client} queryClient={queryClient}>
          {presence ? <PresenceProvider>{children}</PresenceProvider> : children}
        </ApiProvider>
      </I18nProvider>
    ),
  };
}

let urls = 0;
const revoked: string[] = [];

beforeEach(() => {
  urls = 0;
  revoked.length = 0;
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: () => `blob:test/${(urls += 1)}`,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: (url: string) => revoked.push(url),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function emit(fake: Fake, event: string, data: unknown) {
  act(() => {
    fake.stream.options?.onEvent({ event, data: JSON.stringify(data), lastEventId: "1-0" });
  });
}

// ------------------------------------------------------------------------- pictures ---

describe("servedSize", () => {
  it("asks for the smallest served size at least as sharp as the avatar on this screen", () => {
    expect(servedSize([96, 192, 384], 40, 1)).toBe(96);
    expect(servedSize([96, 192, 384], 40, 2)).toBe(96);
    expect(servedSize([96, 192, 384], 64, 2)).toBe(192);
    expect(servedSize([384, 96, 192], 96, 3)).toBe(384);
    // Larger than anything served: the largest there is.
    expect(servedSize([96, 192, 384], 96, 6)).toBe(384);
  });
});

describe("checkPicture", () => {
  it("refuses a type or a size the backend publishes it would refuse, and leaves the rest to it", () => {
    expect(checkPicture(new Blob(["x"], { type: "image/heic" }), CAPABILITIES)).toEqual({
      kind: "type",
    });
    expect(
      checkPicture(new Blob([new Uint8Array(10_000_001)], { type: "image/png" }), CAPABILITIES),
    ).toEqual({ kind: "size", maxBytes: 10_000_000 });
    expect(checkPicture(new Blob(["x"], { type: "image/png" }), CAPABILITIES)).toBeNull();
    expect(checkPicture(new Blob(["x"]), CAPABILITIES)).toBeNull();
  });
});

describe("PersonAvatar", () => {
  it("shows the picture fetched with the token as a blob: address, sized for the screen", async () => {
    const fake = fakeClient();
    const { ui } = wrap(
      fake,
      <PersonAvatar
        size="lg"
        person={{ user_id: LINA, display_name: "Lina Farah", picture: { id: PICTURE } }}
      />,
      false,
    );
    const { container } = render(ui);

    await waitFor(() =>
      expect(container.querySelector("img")).toHaveAttribute("src", "blob:test/1"),
    );
    expect(fake.bytes).toEqual([
      expect.objectContaining({ path: `/v1/pictures/${PICTURE}?size=96`, accept: "image/webp" }),
    ]);
    expect(screen.getByRole("img", { name: "Lina Farah" })).toBeInTheDocument();
  });

  it("frees the blob: address when the picture leaves the cache", async () => {
    const fake = fakeClient();
    const { ui, queryClient } = wrap(
      fake,
      <PersonAvatar person={{ user_id: LINA, display_name: "Lina", picture: { id: PICTURE } }} />,
      false,
    );
    const { container } = render(ui);
    await waitFor(() => expect(container.querySelector("img")).not.toBeNull());

    act(() => queryClient.clear());

    expect(revoked).toEqual(["blob:test/1"]);
  });

  it("names someone without a name as a member, and shows initials without a picture", () => {
    const fake = fakeClient();
    const { ui } = wrap(
      fake,
      <PersonAvatar person={{ user_id: SAMI, display_name: null, picture: null }} />,
      false,
    );
    const { container } = render(ui);

    expect(screen.getByRole("img", { name: "Member" })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    expect(fake.bytes).toEqual([]);
  });
});

/** Shows the account's picture and an upload's progress, with a button that uploads. */
function UploadProbe() {
  const { data: profile } = useMe();
  const { upload, progress } = useUploadPicture();
  return (
    <>
      <p>
        {profile?.picture?.id ?? "none"} {progress ?? "idle"}
      </p>
      <button
        type="button"
        onClick={() => {
          void upload(new Blob(["x"], { type: "image/png" }));
        }}
      >
        upload
      </button>
    </>
  );
}

describe("useUploadPicture", () => {
  it("reports progress and shows the new picture on the account", async () => {
    const fake = fakeClient({
      "GET /v1/me": {
        id: LINA,
        email: "lina@example.com",
        email_verified: true,
        role: "student",
        display_name: "Lina",
        picture: null,
        presence_mode: "automatic",
        picture_suspended: false,
        residence: null,
        university: null,
        major: null,
        country: "JO",
        academic_year: null,
        profile_missing: [],
        preferred_language: "en",
        web_search_enabled: false,
        sounds_enabled: true,
        reduce_motion: false,
        auto_resume: true,
        reasoning_default: "medium",
        council_reasoning_default: "medium",
        timezone: null,
        created_at: "2026-12-03T09:00:00+00:00",
      },
      "PUT /v1/me/picture": { picture: { id: PICTURE, source: "upload" } },
    });
    const { ui } = wrap(fake, <UploadProbe />, false);
    render(ui);
    await screen.findByText("none idle");

    fireEvent.click(screen.getByRole("button"));

    expect(await screen.findByText("none 0.5")).toBeInTheDocument();
    expect(await screen.findByText(`${PICTURE} idle`)).toBeInTheDocument();
  });
});

// ------------------------------------------------------------------------- presence ---

function Live({ userId }: { userId: string }) {
  const presence = usePresence(userId, { state: "offline", version: 0 });
  const mode = usePresenceMode();
  return (
    <p>
      {presence?.state}:{presence?.version}:{mode ?? "unknown"}
    </p>
  );
}

describe("PresenceProvider", () => {
  it("opens the presence stream, and closes it when unmounted", () => {
    const fake = fakeClient();
    const { ui } = wrap(fake, <Live userId={LINA} />);
    const { unmount } = render(ui);

    expect(fake.stream.options?.path).toBe("/v1/presence/stream");
    unmount();
    expect(fake.stream.closed).toBe(true);
  });

  it("starts from the snapshot, keeps the highest version, and takes the mode it is sent", () => {
    const fake = fakeClient();
    const { ui } = wrap(fake, <Live userId={LINA} />);
    render(ui);

    emit(fake, "presence_snapshot", {
      mode: "automatic",
      people: [{ user_id: LINA, state: "online", version: 10 }],
      activity_interval_seconds: 60,
    });
    expect(screen.getByText("online:10:automatic")).toBeInTheDocument();

    emit(fake, "presence", { user_id: LINA, state: "busy", version: 12, mode: "busy" });
    emit(fake, "presence", { user_id: LINA, state: "away", version: 11 });
    expect(screen.getByText("busy:12:busy")).toBeInTheDocument();
  });

  it("drops a person a new snapshot no longer holds, and ignores what it cannot read", () => {
    const fake = fakeClient();
    const { ui } = wrap(fake, <Live userId={SAMI} />);
    render(ui);
    emit(fake, "presence", { user_id: SAMI, state: "online", version: 5 });
    expect(screen.getByText("online:5:unknown")).toBeInTheDocument();

    emit(fake, "presence_snapshot", {
      mode: "automatic",
      people: [],
      activity_interval_seconds: 60,
    });
    emit(fake, "presence", { user_id: SAMI, state: "teleported", version: 9 });
    emit(fake, "a_kind_added_later", { anything: true });

    // Back to what the response said: the stream no longer vouches for anything newer.
    expect(screen.getByText("offline:0:automatic")).toBeInTheDocument();
  });

  it("takes a removed picture off every screen at once, and frees what it kept of it", async () => {
    const GROUP = "1c2d3e4f-5061-4a7b-8c9d-0e1f2a3b4c5d";
    const member = {
      group_id: GROUP,
      user_id: SAMI,
      role: "reader",
      display_name: "Sami",
      picture: { id: PICTURE },
      presence: { state: "online", version: 3 },
    };
    const fake = fakeClient();
    const { ui, queryClient } = wrap(
      fake,
      <PersonAvatar person={{ user_id: SAMI, display_name: "Sami", picture: { id: PICTURE } }} />,
    );
    queryClient.setQueryData(["study-groups", GROUP, "members"], [member]);
    const { container } = render(ui);
    await waitFor(() => expect(container.querySelector("img")).not.toBeNull());

    emit(fake, "picture", { user_id: SAMI, picture: null });

    expect(queryClient.getQueryData(["study-groups", GROUP, "members"])).toEqual([
      { ...member, picture: null },
    ]);
    expect(
      queryClient.getQueryCache().findAll({ queryKey: ["people", "picture", PICTURE] }),
    ).toEqual([]);
    expect(revoked).toEqual(["blob:test/1"]);
    // And read again — at once wherever a list is on screen — from the backend that no longer holds
    // the picture.
    expect(queryClient.getQueryState(["study-groups", GROUP, "members"])?.isInvalidated).toBe(true);
  });

  it("reports activity on input while the page is visible, at most once per interval", async () => {
    const fake = fakeClient();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    const { ui } = wrap(fake, <Live userId={LINA} />);
    render(ui);
    const activity = () =>
      fake.requests.filter((request) => request.path === "/v1/presence/activity").length;
    await waitFor(() => expect(activity()).toBe(1));

    document.dispatchEvent(new KeyboardEvent("keydown"));
    document.dispatchEvent(new PointerEvent("pointerdown"));
    expect(activity()).toBe(1);

    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
    document.dispatchEvent(new KeyboardEvent("keydown"));
    expect(activity()).toBe(2);
  });

  it("shows what a response carried where no stream is open", () => {
    const fake = fakeClient();
    const { ui } = wrap(
      fake,
      <PersonAvatar
        person={{
          user_id: LINA,
          display_name: "Lina Farah",
          picture: null,
          presence: { state: "away", version: 3 },
        }}
      />,
      false,
    );
    render(ui);

    expect(screen.getByRole("img", { name: "Lina Farah, away" })).toBeInTheDocument();
  });
});
