import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ToastInput } from "../../components/toast/toast";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));
const update = vi.fn<(id: string, input: ToastInput) => void>();
const toast = Object.assign(vi.fn<(input: ToastInput) => void>(), { update });
vi.mock("../../components/toast/toast", () => ({ toast }));

const { ExportsProvider, useExportsInWorkspace } = await import("./ExportsProvider");

const MESSAGE = "5b7d0c66-3f1e-4a7b-9d71-3c2f1a0b9e01";
const EXPORT = "7e2a9b10-6c4d-4f5e-8a1b-2c3d4e5f6a07";
const fetchMock = vi.fn<typeof fetch>();
const clicked: string[] = [];

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Correlation-ID": "corr-1" },
  });
}

function exportBody(status: string, url: string | null = null) {
  return { id: EXPORT, status, error_reason: null, url, expires_at: null };
}

/** The statuses the export's looks return, in order; the last repeats. */
let looks: string[] = [];
let created: () => Response = () => json(202, exportBody("pending"));

beforeEach(() => {
  looks = ["processing", "ready"];
  created = () => json(202, exportBody("pending"));
  fetchMock.mockImplementation((input, init) => {
    const url = urlOf(input);
    if (init?.method === "POST" && url.endsWith("/v1/exports")) return Promise.resolve(created());
    if (init?.method === "POST" && url.endsWith(`/v1/exports/${EXPORT}/regenerate`)) {
      looks = ["ready"];
      return Promise.resolve(json(202, exportBody("pending")));
    }
    if (init?.method === "GET" && url.endsWith(`/v1/exports/${EXPORT}`)) {
      const status = looks.length > 1 ? (looks.shift() ?? "ready") : (looks[0] ?? "ready");
      return Promise.resolve(
        json(200, exportBody(status, status === "ready" ? "https://files.test/report" : null)),
      );
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
  clicked.length = 0;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push(this.href);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
  toast.mockReset();
  update.mockReset();
  cue.mockReset();
});

function Probe() {
  const exports = useExportsInWorkspace();
  return (
    <>
      <button type="button" onClick={() => exports.start({ kind: "message", id: MESSAGE }, "pdf")}>
        Export
      </button>
      <p>{exports.pending.has(MESSAGE) ? "exporting" : "idle"}</p>
    </>
  );
}

function setup() {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  return render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <ExportsProvider>
          <Probe />
        </ExportsProvider>
      </ApiProvider>
    </I18nProvider>,
  );
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

function posted() {
  return fetchMock.mock.calls.filter(
    ([input, init]) => init?.method === "POST" && urlOf(input).endsWith("/v1/exports"),
  );
}

function regenerated() {
  return fetchMock.mock.calls.filter(
    ([input, init]) => init?.method === "POST" && urlOf(input).endsWith("/regenerate"),
  );
}

function bodyOf(init: RequestInit | undefined): unknown {
  return typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
}

describe("ExportsProvider", () => {
  it("asks for the report's file once, follows it until ready, then downloads it", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(screen.getByText("exporting")).toBeInTheDocument();
    expect(posted()).toHaveLength(1);
    expect(bodyOf(posted()[0]?.[1])).toEqual({
      subject_kind: "message",
      subject_id: MESSAGE,
      format: "pdf",
    });
    await waitFor(() => expect(clicked).toEqual(["https://files.test/report"]), {
      timeout: 5_000,
    });
    expect(screen.getByText("idle")).toBeInTheDocument();
    expect(cue).toHaveBeenCalledWith("success", { emphasis: "subtle" });
    expect(toast).not.toHaveBeenCalled();
  });

  it("says a file that could not be made, and makes it again under the same id", async () => {
    looks = ["failed"];
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1), { timeout: 5_000 });
    const shown = toast.mock.calls[0]?.[0];
    expect(shown?.title).toBe("Couldn’t export this report");
    expect(shown?.description).toBe("The file couldn’t be made. Try again in a moment.");
    expect(clicked).toEqual([]);
    // Try again, pressed twice: one file is made again, and the toast follows it in place.
    act(() => shown?.action?.onAction());
    act(() => shown?.action?.onAction());
    expect(update).toHaveBeenCalledWith(`export-${MESSAGE}`, {
      status: "pending",
      title: "Exporting report…",
    });
    await waitFor(() => expect(clicked).toEqual(["https://files.test/report"]), {
      timeout: 5_000,
    });
    expect(regenerated()).toHaveLength(1);
    expect(posted()).toHaveLength(1);
    expect(update).toHaveBeenLastCalledWith(`export-${MESSAGE}`, {
      status: "success",
      title: "Report exported",
      sound: "silent",
    });
  });

  it("asks once for a report already on its way, from the menu or a toast", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await waitFor(() => expect(clicked).toHaveLength(1), { timeout: 5_000 });
    expect(posted()).toHaveLength(1);
  });

  it("words a refusal the backend sends without copy in Eulen's words, with its reference", async () => {
    // `invalid_scope` carries its reason in English in `details.reason` and no message
    // (eulen-backend `errors.invalid_scope`): it is not shown.
    created = () =>
      json(422, {
        error: {
          code: "invalid_scope",
          message: null,
          details: { reason: "a chat answer stays in the conversation and is not exported" },
        },
      });
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    const shown = toast.mock.calls[0]?.[0];
    expect(shown).toMatchObject({
      status: "failure",
      title: "Couldn’t export this report",
      referenceId: "corr-1",
    });
    expect(shown?.description).not.toMatch(/chat answer stays/);
    expect(screen.getByText("idle")).toBeInTheDocument();
    expect(clicked).toEqual([]);
  });
});
