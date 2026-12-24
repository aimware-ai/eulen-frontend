import { useRef, useState } from "react";
import { Button } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Textarea } from "../../components/textarea";
import { LIMITS } from "./content";
import { Formula } from "../answer/Formula";
import { bareTex, type FormulaDraft } from "./insert";
import { useT } from "./words";
import { isComposing } from "../../lib/composing";

const EXAMPLE = String.raw`\frac{a}{b}`;

/** Writing a formula, or changing one, with what it will look like as it is typed (32-writer.md §4.9). */
export function FormulaDialog({
  initial,
  inline,
  onApply,
  onRemove,
  onClose,
}: {
  /** The formula being changed; null for a new one. */
  initial: FormulaDraft | null;
  /** Only a formula in the line of text fits here (inside a table). */
  inline: boolean;
  onApply: (formula: FormulaDraft) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const [typed, setTyped] = useState(initial?.tex ?? "");
  const [display, setDisplay] = useState(initial?.display ?? false);
  const [missing, setMissing] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const tex = bareTex(typed);
  return (
    <Modal open onOpenChange={(open) => (open ? undefined : onClose())}>
      <ModalContent closeLabel={t("writer.cancel")} initialFocus={field} finalFocus={false}>
        <ModalHeader>
          <ModalTitle>{t("writer.formula.title")}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <form
            id="eulen-writer-formula-form"
            className="eulen-writer-dialog-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (tex === "") {
                setMissing(true);
                field.current?.focus();
                return;
              }
              onApply({ tex, display: display && !inline });
            }}
          >
            <Textarea
              label={t("writer.formula.tex")}
              description={t("writer.formula.help", { example: `⁦${EXAMPLE}⁩` })}
              dir="ltr"
              spellCheck={false}
              rows={2}
              autoResize
              maxLength={LIMITS.formula}
              value={typed}
              onValueChange={(value) => {
                setTyped(value);
                setMissing(false);
              }}
              ref={field}
              {...(missing ? { error: t("writer.formula.missing") } : {})}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !isComposing(event)) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            {tex === "" ? null : (
              <figure className="eulen-writer-formula-preview">
                <figcaption>{t("writer.formula.preview")}</figcaption>
                <Formula tex={tex} display={display && !inline} />
              </figure>
            )}
            {inline ? null : (
              <Checkbox
                label={t("writer.formula.display")}
                checked={display}
                onCheckedChange={setDisplay}
              />
            )}
          </form>
        </ModalBody>
        <ModalFooter>
          {initial === null ? null : (
            <Button variant="outline" onClick={onRemove}>
              {t("writer.formula.remove")}
            </Button>
          )}
          <Button variant="primary" type="submit" form="eulen-writer-formula-form">
            {t(initial === null ? "writer.formula.insert" : "writer.formula.save")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
