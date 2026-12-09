import { Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "../../components/button";
import { RadioGroup, Radio } from "../../components/radio";
import { ReferenceId } from "../../components/reference-id";
import { Spinner } from "../../components/spinner/Spinner";
import { Textarea } from "../../components/textarea";
import { useRouterAnchor } from "../chat/anchor";
import type { EditTarget } from "./api";
import { useT } from "./words";

/** The longest instruction one suggestion accepts (eulen-backend `drafting.MAX_INSTRUCTION_CHARACTERS`). */
export const MAX_INSTRUCTION = 2_000;

/** How much of a block's opening words the scope names. */
const START_WORDS = 48;

export type AskFailure =
  | { kind: "unsaved" }
  /** Refused by the plan or the usage window: the backend's own words, and a way to the plan. */
  | { kind: "limit"; message: string; language: string | null }
  /** The suggestion could not be made from this ask (the answer was unusable, the document too large). */
  | { kind: "refused"; message: string | null; language: string | null }
  | { kind: "failed"; reference: string | null };

/**
 * Asking Eulen for a change (32-writer.md §4.3): what should change, in the student's words, and how
 * much of the document it is about, the part the cursor is in or the whole document. The suggestion
 * comes back for review; nothing is changed by asking.
 */
export function AskPanel({
  entitled,
  caret,
  busy,
  failure,
  onAsk,
  onClose,
}: {
  /** Whether the plan includes suggestions (`writer_drafting`); null while unknown. */
  entitled: boolean | null;
  /** The block the cursor is in, by position, and its first words; null when there is none. */
  caret: { index: number; start: string } | null;
  busy: boolean;
  failure: AskFailure | null;
  onAsk: (instruction: string, target: EditTarget) => void;
  onClose: () => void;
}) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const [instruction, setInstruction] = useState("");
  const [scope, setScope] = useState<"block" | "whole">(caret === null ? "whole" : "block");
  const [missing, setMissing] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  // The panel opens to be written in: its field takes focus once, when it opens.
  useEffect(() => field.current?.focus(), []);
  const effectiveScope = caret === null ? "whole" : scope;

  if (entitled === false) {
    return (
      <section className="eulen-writer-panel" aria-labelledby="eulen-writer-ask-title">
        <h2 id="eulen-writer-ask-title" className="eulen-writer-panel-title">
          {t("writer.ask.title")}
        </h2>
        <p className="eulen-writer-locked">
          <Lock strokeWidth={2} aria-hidden="true" />
          <strong>{t("writer.ask.locked.title")}</strong>
        </p>
        <p className="eulen-writer-muted">{t("writer.ask.locked.body")}</p>
        <div className="eulen-writer-panel-actions">
          <ButtonLink href="/plans" render={renderLink} variant="outline">
            {t("writer.ask.locked.plans")}
          </ButtonLink>
          <Button variant="ghost" onClick={onClose}>
            {t("writer.ask.close")}
          </Button>
        </div>
      </section>
    );
  }

  const start =
    caret === null
      ? ""
      : caret.start.length > START_WORDS
        ? `${caret.start.slice(0, START_WORDS).trimEnd()}…`
        : caret.start;

  return (
    <section className="eulen-writer-panel" aria-labelledby="eulen-writer-ask-title">
      <h2 id="eulen-writer-ask-title" className="eulen-writer-panel-title">
        {t("writer.ask.title")}
      </h2>
      <form
        className="eulen-writer-ask"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = instruction.trim();
          if (trimmed === "") {
            setMissing(true);
            return;
          }
          onAsk(
            trimmed,
            effectiveScope === "block" && caret !== null
              ? { type: "block", index: caret.index }
              : null,
          );
        }}
      >
        <Textarea
          label={t("writer.ask.instruction")}
          description={t("writer.ask.hint")}
          value={instruction}
          onValueChange={(value) => {
            setInstruction(value);
            setMissing(false);
          }}
          maxLength={MAX_INSTRUCTION}
          rows={3}
          autoResize
          readOnly={busy}
          dir="auto"
          ref={field}
          {...(missing ? { error: t("writer.ask.needInstruction") } : {})}
          onKeyDown={(event) => {
            // Ctrl/⌘+Enter asks, as a message is sent; Enter alone starts a new line.
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <RadioGroup
          legend={t("writer.ask.scope")}
          value={effectiveScope}
          onValueChange={(value) => setScope(value === "whole" ? "whole" : "block")}
          readOnly={busy}
        >
          <Radio
            value="block"
            disabled={caret === null}
            label={
              caret === null
                ? t("writer.ask.scope.blockNone")
                : t("writer.ask.scope.block", { start: `⁨${start}⁩` })
            }
            {...(caret === null ? { description: t("writer.ask.scope.blockHelp") } : {})}
          />
          <Radio value="whole" label={t("writer.ask.scope.whole")} />
        </RadioGroup>
        {busy ? (
          <output className="eulen-writer-drafting">
            <Spinner />
            <span>{t("writer.ask.drafting")}</span>
          </output>
        ) : null}
        {failure === null || busy ? null : <AskFailureMessage failure={failure} />}
        <div className="eulen-writer-panel-actions">
          <Button
            type="submit"
            variant="accent"
            loading={busy}
            loadingLabel={t("writer.ask.sending")}
            disabled={entitled === null}
          >
            {t("writer.ask.send")}
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t("writer.ask.close")}
          </Button>
        </div>
      </form>
    </section>
  );
}

function AskFailureMessage({ failure }: { failure: AskFailure }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  if (failure.kind === "unsaved") {
    return (
      <p className="eulen-writer-ask-failure" role="alert">
        {t("writer.ask.unsaved")}
      </p>
    );
  }
  if (failure.kind === "limit") {
    return (
      <div className="eulen-writer-ask-failure" role="alert">
        <p lang={failure.language ?? undefined} dir="auto">
          {failure.message}
        </p>
        <ButtonLink href="/plan" render={renderLink} variant="outline" size="sm">
          {t("writer.ask.plan")}
        </ButtonLink>
      </div>
    );
  }
  if (failure.kind === "refused") {
    return (
      <p className="eulen-writer-ask-failure" role="alert">
        {t("writer.ask.refused")}
      </p>
    );
  }
  return (
    <div className="eulen-writer-ask-failure" role="alert">
      <p>{t("writer.ask.failed")}</p>
      {failure.reference === null ? null : <ReferenceId id={failure.reference} />}
    </div>
  );
}
