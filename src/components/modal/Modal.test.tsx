import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

// The modal decides which cue to ask for; the sound layer decides whether it plays (15-sound.md §5).
const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const {
  ConfirmModal,
  Modal,
  ModalBody,
  ModalClose,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTrigger,
} = await import("./Modal");

afterEach(() => {
  cues.length = 0;
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function cueNames() {
  return cues.map(([name]) => name);
}

function Course({ showClose }: { showClose?: boolean }) {
  return (
    <Modal>
      <ModalTrigger>Open course</ModalTrigger>
      <ModalContent {...(showClose === undefined ? {} : { showClose })}>
        <ModalHeader>
          <ModalTitle>Cell Biology</ModalTitle>
          <ModalDescription>Week 6 of 12</ModalDescription>
        </ModalHeader>
        <ModalBody>
          <p>Membranes and enzymes.</p>
        </ModalBody>
        <ModalFooter>
          <ModalClose>Done</ModalClose>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

describe("Modal", () => {
  it("opens a dialog named by its title and described by its description, and sounds `open`", async () => {
    const user = userEvent.setup();
    renderIn(<Course />);
    await user.click(screen.getByRole("button", { name: "Open course" }));
    const dialog = await screen.findByRole("dialog", { name: "Cell Biology" });
    expect(dialog).toHaveAccessibleDescription("Week 6 of 12");
    expect(dialog).toHaveAttribute("data-size", "md");
    expect(dialog).toHaveAttribute("data-placement", "center");
    expect(cueNames()).toContain("open");
  });

  it("moves focus in, closes on Escape with `close`, and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    renderIn(<Course />);
    const trigger = screen.getByRole("button", { name: "Open course" });
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    cues.length = 0;
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
    expect(cueNames()).toEqual(["close"]);
  });

  it("names its close button in the interface's language, and closes from it without a tap", async () => {
    const user = userEvent.setup();
    renderIn(<Course />, "ar");
    await user.click(screen.getByRole("button", { name: "Open course" }));
    cues.length = 0;
    await user.click(await screen.findByRole("button", { name: "إغلاق" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(cueNames()).toEqual(["close"]);
  });

  it("closes from a footer button too, and leaves the corner button out when asked", async () => {
    const user = userEvent.setup();
    renderIn(<Course showClose={false} />);
    await user.click(screen.getByRole("button", { name: "Open course" }));
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("follows the page when controlled", async () => {
    const user = userEvent.setup();
    const changes: boolean[] = [];
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            From the page
          </button>
          <Modal
            open={open}
            onOpenChange={(next) => {
              changes.push(next);
              setOpen(next);
            }}
          >
            <ModalContent size="sm">
              <ModalHeader>
                <ModalTitle>Controlled</ModalTitle>
              </ModalHeader>
            </ModalContent>
          </Modal>
        </>
      );
    }
    renderIn(<Controlled />);
    await user.click(screen.getByRole("button", { name: "From the page" }));
    expect(await screen.findByRole("dialog", { name: "Controlled" })).toHaveAttribute(
      "data-size",
      "sm",
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(changes).toEqual([false]);
  });
});

function Confirm({ onConfirm }: { onConfirm: () => void | Promise<unknown> }) {
  return (
    <ConfirmModal
      trigger={<button type="button">Delete set</button>}
      title="Delete “Enzymes”?"
      description="Its cards will be deleted. This can’t be undone."
      confirmLabel="Delete set"
      pendingLabel="Deleting"
      onConfirm={onConfirm}
    />
  );
}

/** A row whose opener leaves once its removal is confirmed, beside the row that follows it. */
function RemovableRow() {
  const [gone, setGone] = useState(false);
  const [open, setOpen] = useState(false);
  const next = useRef<HTMLElement | null>(null);
  return (
    <>
      {gone ? null : (
        <button type="button" onClick={() => setOpen(true)}>
          Remove row
        </button>
      )}
      <a href="/next" id="next">
        Next row
      </a>
      <ConfirmModal
        open={open}
        onOpenChange={setOpen}
        title="Remove this row?"
        description="It can’t be brought back."
        confirmLabel="Remove"
        finalFocus={next}
        onConfirm={() => {
          next.current = document.getElementById("next");
          setGone(true);
        }}
      />
    </>
  );
}

describe("ConfirmModal", () => {
  // The confirm button's label changes while it waits; its animation needs a layout jsdom lacks.
  beforeEach(() => document.documentElement.setAttribute("data-reduce-motion", ""));
  afterEach(() => document.documentElement.removeAttribute("data-reduce-motion"));

  it("is an alert dialog that starts on Cancel and closes on it", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn<() => void>();
    renderIn(<Confirm onConfirm={onConfirm} />);
    await user.click(screen.getByRole("button", { name: "Delete set" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete “Enzymes”?" });
    expect(dialog).toHaveAccessibleDescription("Its cards will be deleted. This can’t be undone.");
    await waitFor(() => expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus());
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("confirms, closes, and sounds a strong `close` instead of a tap", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn<() => void>();
    renderIn(<Confirm onConfirm={onConfirm} />);
    await user.click(screen.getByRole("button", { name: "Delete set" }));
    const dialog = await screen.findByRole("alertdialog");
    cues.length = 0;
    await user.click(
      screen.getAllByRole("button", { name: "Delete set" }).find((b) => dialog.contains(b)) ??
        dialog,
    );
    expect(onConfirm).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(cues).toEqual([["close", { emphasis: "strong" }]]);
  });

  it("waits while a promise runs, ignores Escape meanwhile, and stays open if it fails", async () => {
    const user = userEvent.setup();
    let settle: { resolve: () => void; reject: () => void } | undefined;
    const onConfirm = () =>
      new Promise<void>((resolve, reject) => {
        settle = { resolve, reject: () => reject(new Error("refused")) };
      });
    renderIn(<Confirm onConfirm={onConfirm} />);
    await user.click(screen.getByRole("button", { name: "Delete set" }));
    const dialog = await screen.findByRole("alertdialog");
    const confirm = () =>
      screen.getAllByRole("button").find((b) => dialog.contains(b) && b.textContent !== "Cancel");

    await user.click(confirm() ?? dialog);
    await waitFor(() => expect(confirm()).toHaveAttribute("aria-busy", "true"));
    expect(confirm()).toHaveTextContent("Deleting");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    settle?.reject();
    await waitFor(() => expect(confirm()).not.toHaveAttribute("aria-busy"));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    await user.click(confirm() ?? dialog);
    settle?.resolve();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("hands focus to `finalFocus` when what opened it is gone, and back to the opener otherwise", async () => {
    const user = userEvent.setup();
    renderIn(<RemovableRow />);
    await user.click(screen.getByRole("button", { name: "Remove row" }));
    await screen.findByRole("alertdialog");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove row" })).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Remove row" }));
    await screen.findByRole("alertdialog");
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "Next row" })).toHaveFocus());
  });
});
