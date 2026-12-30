import { BookOpen, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
import { RadioGroup, Radio } from "../../components/radio";
import { Spinner } from "../../components/spinner/Spinner";
import { Textarea } from "../../components/textarea";
import { isolate } from "../../lib/i18n/isolate";
import { useRouterAnchor } from "../chat/anchor";
import type { EditTarget } from "./api";
import type { useAsking } from "./asking";
import { AskFailureMessage } from "./failures";
import { type LibraryChoice, LibraryPicker } from "./LibraryPicker";
import { useT } from "./words";

/** The longest instruction one suggestion accepts (eulen-backend `drafting.MAX_INSTRUCTION_CHARACTERS`). */
export const MAX_INSTRUCTION = 2_000;

/** The most Library items one suggestion is written from (eulen-backend `source_ids`). */
const MAX_SOURCES = 10;

/** How much of a part's opening words the scope names. */
const START_WORDS = 48;

/** A part's opening words, short enough to name it in a sentence, isolated in their own direction. */
export function opening(text: string): string {
  const start = text.length > START_WORDS ? `${text.slice(0, START_WORDS).trimEnd()}…` : text;
  return isolate(start);
}

/**
 * What an ask may be about, in this kind's words (31-writer-architecture.md §8.1, §17.6): the part the
 * student is in (a document's block, a deck's slide, a spreadsheet's selected cells), or the whole.
 */
export type AskScope = {
  /** The whole document's option. */
  whole: string;
} & (
  | {
      /** The part, its target and its name; always present for a kind that always has one (a deck). */
      part: AskPart;
    }
  | {
      /** The part, or null when there is none to ask about. */
      part: AskPart | null;
      /** The part's option when there is none, and why. */
      partNone: string;
      partHelp: string;
    }
);

/** The part an ask may be about: its target, and its name in the option. */
export interface AskPart {
  target: Exclude<EditTarget, null>;
  label: string;
}

/**
 * Asking Eulen for a change (32-writer.md §4.3): what should change, in the student's words, and how
 * much of the document it is about, the part the cursor is in or the whole document. The suggestion
 * comes back for review; nothing is changed by asking.
 */
export function AskPanel({
  entitled,
  scope: asked,
  asking: { busy, waiting, failure, stop },
  onAsk,
  onClose,
}: {
  /** Whether the plan includes suggestions (`writer_drafting`); null while unknown. */
  entitled: boolean | null;
  scope: AskScope;
  asking: Pick<ReturnType<typeof useAsking>, "busy" | "waiting" | "failure" | "stop">;
  onAsk: (instruction: string, target: EditTarget, sources: readonly string[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const [instruction, setInstruction] = useState("");
  const part = asked.part;
  const [scope, setScope] = useState<"part" | "whole">(part === null ? "whole" : "part");
  const [missing, setMissing] = useState(false);
  const [sources, setSources] = useState<LibraryChoice[]>([]);
  const field = useRef<HTMLTextAreaElement>(null);
  // The panel opens to be written in: its field takes focus once, when it opens.
  useEffect(() => field.current?.focus(), []);
  const effectiveScope = part === null ? "whole" : scope;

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
            effectiveScope === "part" && part !== null ? part.target : null,
            sources.map((source) => source.id),
          );
        }}
      >
        <Textarea
          prompt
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
          onValueChange={(value) => setScope(value === "whole" ? "whole" : "part")}
          readOnly={busy}
        >
          <Radio
            value="part"
            disabled={part === null}
            label={part === null && "partNone" in asked ? asked.partNone : (part?.label ?? "")}
            {...(part === null && "partHelp" in asked ? { description: asked.partHelp } : {})}
          />
          <Radio value="whole" label={asked.whole} />
        </RadioGroup>
        <Disclosure
          icon={<BookOpen strokeWidth={2} />}
          label={
            sources.length === 0
              ? t("writer.ask.sources")
              : t("writer.ask.sources.chosen", { count: sources.length })
          }
        >
          <div className="eulen-writer-pick">
            <p className="eulen-writer-muted">
              {t("writer.ask.sources.help", { max: MAX_SOURCES })}
            </p>
            <LibraryPicker
              from="readable"
              label={t("writer.pick.list")}
              searchLabel={t("writer.ask.sources.search")}
              value={sources}
              onChange={setSources}
              max={MAX_SOURCES}
              disabled={busy}
            />
          </div>
        </Disclosure>
        {busy ? (
          <output className="eulen-writer-drafting">
            <Spinner />
            <span>{t(waiting ? "writer.ask.waiting" : "writer.ask.drafting")}</span>
          </output>
        ) : null}
        {failure === null || busy ? null : (
          <AskFailureMessage
            failure={failure}
            words={{
              unsaved: t("writer.ask.unsaved"),
              refused: t(sources.length === 0 ? "writer.ask.refused" : "writer.ask.refusedSources"),
              tooLong: t("writer.ask.tooLong"),
              gone: t(sources.length === 0 ? "writer.refused.gone" : "writer.ask.gone"),
              notReady: t("writer.ask.notReady"),
              failed: t("writer.ask.failed"),
            }}
          />
        )}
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
          {busy ? (
            <Button variant="ghost" onClick={stop}>
              {t("writer.ask.stop")}
            </Button>
          ) : (
            <Button variant="ghost" onClick={onClose}>
              {t("writer.ask.close")}
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
