import { type FormEvent, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../../components/card";
import { Input } from "../../components/input";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { useNavigate } from "@tanstack/react-router";
import { failureToast } from "../chat/failures";
import { lookUpReference, type ReferenceFields } from "./api";
import type { MessageId } from "./messages";
import { ReferenceDialog } from "./ReferenceDialog";

const FAILURE_WORDS: Readonly<Record<string, MessageId>> = {
  not_recognised: "library.reference.lookup.notRecognised",
  not_found: "library.reference.lookup.notFound",
};

/**
 * One reference by its DOI or link, or written by hand (26-library.md §4.4). What is found opens as
 * details to check, never saved unseen; what is not found says why, and the same form takes it by hand
 * with what was typed already in it.
 */
export function ReferenceLookup() {
  const intl = useIntl();
  const client = useApiClient();
  const navigate = useNavigate();
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<MessageId | null>(null);
  const [looking, setLooking] = useState(false);
  const [open, setOpen] = useState<Partial<ReferenceFields> | null>(null);
  const t = (id: MessageId) => intl.formatMessage({ id });
  const identifier = typed.trim();

  const find = (event: FormEvent) => {
    event.preventDefault();
    if (looking) return;
    if (identifier === "") {
      setProblem("library.reference.lookup.empty");
      field.current?.focus();
      return;
    }
    setProblem(null);
    setLooking(true);
    lookUpReference(client, identifier)
      .then(
        (answer) => {
          if (answer.reference !== null) setOpen(answer.reference);
          else {
            setProblem(
              FAILURE_WORDS[answer.failure ?? ""] ?? "library.reference.lookup.unavailable",
            );
          }
        },
        (error: unknown) =>
          toast(failureToast(error, intl, t("library.reference.lookup.failed"), null)),
      )
      .finally(() => setLooking(false));
  };

  /** What was typed, in the field it belongs to. */
  const byHand = (): Partial<ReferenceFields> =>
    /^https?:\/\//i.test(identifier)
      ? { url: identifier, kind: "webpage" }
      : /^(doi:\s*)?10\.\d{4,9}\//i.test(identifier)
        ? { doi: identifier, kind: "article" }
        : { kind: "article" };

  return (
    <Card variant="outline">
      <CardHeader>
        <CardTitle>{t("library.reference.lookup.title")}</CardTitle>
        <CardDescription>{t("library.reference.lookup.body")}</CardDescription>
      </CardHeader>
      <form className="eulen-library-form" onSubmit={find} noValidate>
        <CardContent>
          <Input
            ref={field}
            label={t("library.reference.lookup.label")}
            value={typed}
            onValueChange={(value) => {
              setTyped(value);
              setProblem(null);
            }}
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            {...(problem === null ? {} : { error: t(problem) })}
          />
        </CardContent>
        <CardFooter>
          <Button
            type="submit"
            variant="outline"
            loading={looking}
            loadingLabel={t("library.reference.lookup.finding")}
          >
            {t("library.reference.lookup.find")}
          </Button>
          <Button variant="ghost" disabled={looking} onClick={() => setOpen(byHand())}>
            {t("library.reference.lookup.byHand")}
          </Button>
        </CardFooter>
      </form>
      {open === null ? null : (
        <ReferenceDialog
          fields={open}
          onClose={() => setOpen(null)}
          onSaved={(item) => void navigate({ to: "/library/$itemId", params: { itemId: item.id } })}
          finalFocus={field}
        />
      )}
    </Card>
  );
}
