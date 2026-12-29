import { useQueryClient } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "../../../src/components/button";
import { Textarea } from "../../../src/components/textarea";
import { cue } from "../../../src/lib/sound/sound";
import { AdminError } from "../lib/api";
import type { AdminMessageId } from "../lib/messages";
import { type Translate, useT } from "../lib/t";
import { useSetMood } from "./perch";
import "./act-form.css";

/** The API's limit on a reason (`Evidence`, eulen-backend). */
export const REASON_LIMIT = 2000;

/** Refusals whose own words fit the page better than the API's. */
const REFUSALS: Readonly<Record<string, AdminMessageId>> = {
  card_plan_in_force: "refused.card_plan_in_force",
  seat_in_force: "refused.seat_in_force",
  stripe_subscription_live: "refused.stripe_subscription_live",
  stripe_unavailable: "refused.stripe_unavailable",
  no_card_plan: "refused.no_card_plan",
  expiry_not_in_future: "refused.expiry_not_in_future",
};

/** What went wrong, and what to do next, in words. */
export function failureText(t: Translate, error: unknown): string {
  if (!(error instanceof AdminError)) return t("failed.unexpected");
  const known = error.code === null ? undefined : REFUSALS[error.code];
  if (known !== undefined) return t(known);
  switch (error.kind) {
    case "no_answer":
      return t("failed.noAnswer");
    case "not_found":
      return error.detail ?? t("failed.notFound");
    case "refused":
      return error.detail ?? t("failed.refused");
    case "signed_out":
      return t("failed.signedOut");
    default:
      return t("failed.unexpected");
  }
}

/** What kept something from being read. Nothing was to change, so nothing is in doubt. */
export function readFailureText(t: Translate, error: unknown): string {
  const kind = error instanceof AdminError ? error.kind : "unexpected";
  if (kind === "no_answer") return t("failed.read.noAnswer");
  if (kind === "unexpected") return t("failed.read.unexpected");
  return failureText(t, error);
}

/** A failure said in place, at once. */
export function Failure({ children }: { children: ReactNode }) {
  return (
    <p className="admin-failure" role="alert">
      <TriangleAlert strokeWidth={2} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/**
 * One piece of the sentence an act is written as: the word that joins it ("until", "because") and the
 * control that fills it. The word is drawn; each control's own name says it too.
 */
export function Clause({ word, children }: { word: string; children: ReactNode }) {
  return (
    <div className="admin-clause">
      <span className="admin-clause-word" aria-hidden="true">
        {word}
      </span>
      <div className="admin-clause-field">{children}</div>
    </div>
  );
}

export interface ActFormProps {
  /** Names the act: "Suspend Sara". */
  title: string;
  /** What will happen, said before it does. */
  note?: ReactNode;
  /** The act's own clauses, before the reason every act needs. */
  children?: ReactNode;
  submitLabel: string;
  pendingLabel: string;
  /** The title's level in the page's outline. Default 3, under the answer it changes. */
  headingLevel?: 1 | 2 | 3;
  /** Takes something away from someone. */
  destructive?: boolean;
  /**
   * Checks the act's own clauses and shows what is wrong beside them; true when all is there. The
   * keyboard then goes to the first field that is marked.
   */
  check?: () => boolean;
  /**
   * The form is the page's own place to write, always there: it leaves the keyboard where it is until
   * someone comes to it, and has nothing to turn back to.
   */
  resident?: boolean;
  /** Does it. The reason is trimmed and never empty. */
  act: (reason: string) => Promise<unknown>;
  /** What to do when no answer came, where this act has more to say than "check, then try again". */
  noAnswer?: string;
  /** After it is done, or when the staff member turns back. */
  onClose: (done: boolean) => void;
}

/**
 * Where every act is written (docs/design/56-admin.md §4): in place, as a sentence that always ends in
 * its reason, which the record keeps. Eulen on the page's perch follows it: waiting while it is
 * written, at work while it is sent, and then pleased, or looking away.
 */
export function ActForm({
  title,
  note,
  children,
  submitLabel,
  pendingLabel,
  headingLevel = 3,
  destructive = false,
  resident = false,
  check,
  act,
  noAnswer,
  onClose,
}: ActFormProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const setMood = useSetMood();
  const Heading = `h${headingLevel}` as const;
  const headingId = useId();
  const form = useRef<HTMLFormElement>(null);
  const finished = useRef(false);
  const [reason, setReason] = useState("");
  const [reasonMissing, setReasonMissing] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // The keyboard goes to the first thing to fill in, and back to what opened the act when it is dropped.
  useLayoutEffect(() => {
    if (resident) return undefined;
    const opener = document.activeElement;
    const first = form.current?.querySelector<HTMLElement>(
      "input:not([type='hidden']):not([tabindex='-1']), textarea, [role='radio'][tabindex='0'], button",
    );
    first?.focus({ preventScroll: true });
    form.current?.scrollIntoView?.({ block: "nearest" });
    return () => {
      // Done, the page puts the keyboard on what changed instead.
      if (finished.current || !(opener instanceof HTMLElement)) return;
      // Once the button that opened it is on screen again.
      requestAnimationFrame(() => opener.focus({ preventScroll: true }));
    };
  }, [resident]);

  useEffect(() => {
    if (!resident) setMood("writing");
    return () => {
      // Done, Eulen shows it for a moment longer than the form is there.
      if (!finished.current) setMood("still");
    };
  }, [resident, setMood]);

  async function submit() {
    if (pending) return;
    const words = reason.trim();
    const ready = check?.() ?? true;
    setReasonMissing(words === "");
    if (!ready || words === "") {
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
      );
      return;
    }
    setPending(true);
    setFailure(null);
    setMood("sending");
    try {
      await act(words);
    } catch (error) {
      const unanswered = error instanceof AdminError && error.kind === "no_answer";
      setPending(false);
      setFailure((unanswered ? noAnswer : undefined) ?? failureText(t, error));
      setMood("refused");
      cue("error");
      // Nobody can say whether it happened: what the page shows is read again.
      if (unanswered) {
        void queryClient.invalidateQueries({
          predicate: (query) => query.queryKey[0] !== "session",
        });
      }
      return;
    }
    if (destructive) cue("close", { emphasis: "strong" });
    else cue("success", { emphasis: "strong" });
    finished.current = true;
    setMood("done");
    onClose(true);
  }

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape from any of its fields is the Cancel button's shortcut.
    <form
      ref={form}
      className="admin-act"
      aria-labelledby={headingId}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      onChange={() => {
        if (!pending) setMood("writing");
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented || pending || resident) return;
        event.preventDefault();
        onClose(false);
      }}
    >
      <Heading id={headingId} className="admin-act-title">
        {title}
      </Heading>
      {note === undefined ? null : <p className="admin-act-note">{note}</p>}
      <div className="admin-act-clauses">
        {children}
        <Clause word={t("act.because")}>
          <Textarea
            aria-label={t("act.reason")}
            placeholder={t("act.reason.placeholder")}
            value={reason}
            onValueChange={(next) => {
              setReason(next);
              if (next.trim() !== "") setReasonMissing(false);
            }}
            rows={2}
            autoResize
            resize="none"
            maxLength={REASON_LIMIT}
            dir="auto"
            {...(reasonMissing ? { error: t("act.reason.missing") } : {})}
          />
        </Clause>
      </div>
      {failure === null ? null : <Failure>{failure}</Failure>}
      <div className="admin-act-buttons">
        <Button
          type="submit"
          variant={destructive ? "destructive" : "primary"}
          loading={pending}
          loadingLabel={pendingLabel}
        >
          {submitLabel}
        </Button>
        {resident ? null : (
          <Button variant="ghost" disabled={pending} onClick={() => onClose(false)}>
            {t("act.cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}
