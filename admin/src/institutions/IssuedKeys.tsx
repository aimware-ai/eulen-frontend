import { useBlocker } from "@tanstack/react-router";
import { Check, Copy, Download } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../../../src/components/button";
import { ConfirmModal } from "../../../src/components/modal";
import { saveBlob } from "../../../src/lib/save-blob";
import { cue } from "../../../src/lib/sound/sound";
import { Failure } from "../components/act-form";
import { askBeforeLeaving } from "../components/leaving";
import { useT } from "../lib/t";
import "./issued-keys.css";

export interface IssuedKeysProps {
  institution: string;
  keys: readonly string[];
  /** They are put away: nothing shows them again. */
  onDone: () => void;
}

/**
 * Activation keys, the one time they exist to be read (docs/design/56-admin.md §6): Eulen keeps only
 * what recognises them. Until they are copied or saved, leaving the page asks first.
 */
export function IssuedKeys({ institution, keys, onDone }: IssuedKeysProps) {
  const t = useT();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [kept, setKept] = useState<"copied" | "saved" | null>(null);
  // Who is told whether to go on without the keys: "Done", or signing out.
  const [asking, setAsking] = useState<{ answer: (leave: boolean) => void } | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const leaving = useBlocker({
    shouldBlockFn: () => kept === null,
    enableBeforeUnload: () => kept === null,
    withResolver: true,
  });

  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    if (kept !== null) return undefined;
    return askBeforeLeaving(() => new Promise((answer) => setAsking({ answer })));
  }, [kept]);

  async function copy() {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(keys.join("\n"));
    } catch {
      // The browser keeps the clipboard from pages it does not trust: the keys can still be saved.
      setCopyFailed(true);
      cue("error");
      return;
    }
    setKept("copied");
    cue("success", { emphasis: "subtle" });
  }

  function save() {
    saveBlob(
      new Blob([`${keys.join("\n")}\n`], { type: "text/plain" }),
      t("keys.file", { institution }),
    );
    setKept("saved");
    cue("success", { emphasis: "subtle" });
  }

  return (
    <section className="admin-keys" aria-labelledby={headingId}>
      <div className="admin-keys-head">
        <h2 id={headingId} ref={heading} tabIndex={-1}>
          {t("keys.title", { count: keys.length })}
        </h2>
        <p>{t("keys.note")}</p>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it scrolls, so the keyboard has to reach it. */}
      <ul className="admin-keys-list" dir="ltr" tabIndex={0} aria-label={t("keys.list")}>
        {keys.map((key) => (
          <li key={key}>
            <code>{key}</code>
          </li>
        ))}
      </ul>
      {copyFailed ? <Failure>{t("keys.copyFailed")}</Failure> : null}
      <div className="admin-keys-buttons">
        <Button
          variant={kept === null ? "primary" : "outline"}
          leadingIcon={kept === "copied" ? <Check strokeWidth={2} /> : <Copy strokeWidth={2} />}
          onClick={() => void copy()}
        >
          {t(kept === "copied" ? "keys.copied" : "keys.copy")}
        </Button>
        <Button
          variant="outline"
          leadingIcon={kept === "saved" ? <Check strokeWidth={2} /> : <Download strokeWidth={2} />}
          onClick={save}
        >
          {t(kept === "saved" ? "keys.saved" : "keys.save")}
        </Button>
        <Button
          variant={kept === null ? "ghost" : "primary"}
          onClick={() => {
            if (kept === null) setAsking({ answer: (leave) => leave && onDone() });
            else onDone();
          }}
        >
          {t("keys.done")}
        </Button>
      </div>
      <output className="eulen-visually-hidden">
        {kept === null ? null : t(kept === "copied" ? "keys.copied" : "keys.saved")}
      </output>
      <ConfirmModal
        open={asking !== null || leaving.status === "blocked"}
        onOpenChange={(open) => {
          if (open) return;
          asking?.answer(false);
          setAsking(null);
          if (leaving.status === "blocked") leaving.reset();
        }}
        title={t("keys.leave.title")}
        description={t("keys.leave.note")}
        confirmLabel={t("keys.leave.confirm")}
        cancelLabel={t("keys.leave.stay")}
        onConfirm={() => {
          asking?.answer(true);
          if (leaving.status === "blocked") leaving.proceed();
        }}
      />
    </section>
  );
}
