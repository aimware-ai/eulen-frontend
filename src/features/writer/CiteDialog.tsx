import { useState } from "react";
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
import { Select } from "../../components/select";
import { CITATION_STYLES, type CitationStyle } from "../library/api";
import { type LibraryChoice, LibraryPicker } from "./LibraryPicker";
import { isCitationStyle } from "./references";
import { useT } from "./words";

export interface CiteChoice {
  id: string;
  style: CitationStyle;
  /** Listed in the bibliography without being cited in the text. */
  listOnly: boolean;
}

/** Citing one of the student's references where the caret is (32-writer.md §4.10). */
export function CiteDialog({
  style: current,
  styled,
  inText,
  onCite,
  onClose,
}: {
  style: CitationStyle;
  /** The document cites something already, so its style is chosen; it is changed for all from the menu. */
  styled: boolean;
  /** Whether the caret is somewhere a citation can stand. */
  inText: boolean;
  /** Cites it; answers what went wrong, in words, or null. */
  onCite: (choice: CiteChoice) => Promise<string | null>;
  onClose: () => void;
}) {
  const t = useT();
  const [chosen, setChosen] = useState<LibraryChoice[]>([]);
  const [style, setStyle] = useState(current);
  const [listOnly, setListOnly] = useState(!inText);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const cite = async () => {
    const reference = chosen[0];
    if (reference === undefined) {
      setProblem(t("writer.cite.missing"));
      return;
    }
    setBusy(true);
    const failure = await onCite({ id: reference.id, style, listOnly });
    setBusy(false);
    if (failure === null) onClose();
    else setProblem(failure);
  };
  return (
    <Modal open onOpenChange={(open) => (open ? undefined : onClose())}>
      <ModalContent closeLabel={t("writer.cancel")} placement="top" finalFocus={false}>
        <ModalHeader>
          <ModalTitle>{t("writer.cite.title")}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <form
            id="eulen-writer-cite-form"
            className="eulen-writer-dialog-form"
            onSubmit={(event) => {
              event.preventDefault();
              void cite();
            }}
          >
            <LibraryPicker
              from="references"
              label={t("writer.cite.list")}
              searchLabel={t("writer.cite.search")}
              value={chosen}
              disabled={busy}
              onChange={(value) => {
                setChosen(value);
                setProblem(null);
              }}
            />
            {styled ? null : (
              <Select
                label={t("writer.cite.style")}
                value={style}
                options={CITATION_STYLES.map(({ id, name }) => ({ value: id, label: name }))}
                onValueChange={(value) => {
                  if (isCitationStyle(value)) setStyle(value);
                }}
              />
            )}
            <Checkbox
              label={t("writer.cite.listOnly")}
              description={t("writer.cite.listOnlyHelp")}
              checked={listOnly}
              readOnly={!inText}
              onCheckedChange={setListOnly}
            />
            {problem === null ? null : (
              <p className="eulen-writer-ask-failure" role="alert">
                {problem}
              </p>
            )}
          </form>
        </ModalBody>
        <ModalFooter>
          <Button variant="primary" type="submit" form="eulen-writer-cite-form" loading={busy}>
            {t(listOnly ? "writer.cite.insertListed" : "writer.cite.insert")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
