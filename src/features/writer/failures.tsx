import { ButtonLink } from "../../components/button";
import { ReferenceId } from "../../components/reference-id";
import { ApiError, isStillAtWork } from "../../lib/api";
import { useRouterAnchor } from "../chat/anchor";
import { useT } from "./words";

/** Why Eulen did not answer about a document: a suggestion or feedback asked for (32-writer.md §4.3). */
export type AskFailure =
  | { kind: "unsaved" }
  /** Refused by the plan or the usage window: the backend's own words, and a way to the plan. */
  | { kind: "limit"; message: string | null; language: string | null }
  /** It cannot be made from what was asked (nothing to read, an unusable answer). */
  | { kind: "refused" }
  /** The document, or what goes with it, is longer than one reading takes. */
  | { kind: "tooLong" }
  /** Something it was asked to use is gone. */
  | { kind: "gone" }
  /** Still being made, or still waiting its turn, after as long as the app waits. */
  | { kind: "notReady" }
  | { kind: "failed"; reference: string | null };

/** The refusals that are about the plan or the usage window, with the backend's own words. */
const LIMIT_CODES = new Set([
  "not_entitled",
  "window_exhausted",
  "cost_ceiling_reached",
  "free_allowance_exhausted",
  "rate_limited",
]);

export function askFailureOf(error: unknown): AskFailure {
  if (isStillAtWork(error)) return { kind: "notReady" };
  if (!(error instanceof ApiError)) return { kind: "failed", reference: null };
  if (error.code !== null && LIMIT_CODES.has(error.code)) {
    return {
      kind: "limit",
      message: error.serverMessage,
      language: error.serverMessageLanguage,
    };
  }
  if (error.status === 422) return { kind: "refused" };
  if (error.status === 413) return { kind: "tooLong" };
  if (error.status === 404) return { kind: "gone" };
  return { kind: "failed", reference: error.correlationId };
}

/** A failure in words, with what each kind means for what was asked. */
export function AskFailureMessage({
  failure,
  words,
}: {
  failure: AskFailure;
  words: Record<Exclude<AskFailure["kind"], "limit">, string>;
}) {
  const t = useT();
  const renderLink = useRouterAnchor();
  if (failure.kind === "limit") {
    return (
      <div className="eulen-writer-ask-failure" role="alert">
        {failure.message === null ? (
          <p>{words.failed}</p>
        ) : (
          <p lang={failure.language ?? undefined} dir="auto">
            {failure.message}
          </p>
        )}
        <ButtonLink href="/plan" render={renderLink} variant="outline" size="sm">
          {t("writer.ask.plan")}
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="eulen-writer-ask-failure" role="alert">
      <p>{words[failure.kind]}</p>
      {failure.kind === "failed" && failure.reference !== null ? (
        <ReferenceId id={failure.reference} />
      ) : null}
    </div>
  );
}
