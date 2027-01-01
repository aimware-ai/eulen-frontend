import { NodeApi, type TElement, type TNode } from "platejs";
import { PlateElement, type PlateElementProps, useReadOnly, useSelected } from "platejs/react";
import { createContext, type ReactNode, use } from "react";
import type {
  BibliographyElement,
  CodeElement,
  FormulaElement,
  MathElement,
  ReferenceElement,
  Run,
  TableElement,
} from "./content";
import { withDirection } from "./direction";
import { directionOfText } from "../answer/direction";
import { Formula } from "../answer/Formula";
import { RetractedBadge, RetractedMark } from "../../components/source/Retracted";
import { useRetractedSources } from "./retracted";
import { useT } from "./words";

/**
 * What a document holds besides its text (32-writer.md §4.9), as the editor draws it: tables, code,
 * formulas, citations of the student's references and the bibliography. A formula, a citation and the
 * bibliography are each one thing the caret steps over: their content is changed in a dialog or written
 * by their style, never letter by letter.
 */

export interface ObjectActions {
  /** Opens a formula to be changed. */
  editFormula: (element: FormulaElement | MathElement) => void;
}
export const ObjectActionsContext = createContext<ObjectActions>({ editFormula: () => undefined });

/** The element as the content's translation made it; the normalizer keeps it to that shape. */
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- the caller names the type its plugin holds.
export function elementAs<T>(node: TNode): T {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Plate's nodes are untyped; each caller is the plugin of its own type.
  return node as unknown as T;
}

/** Runs written by a style or kept whole, as words: only their emphasis is drawn. */
export function Written({ runs }: { runs: readonly Run[] }) {
  return runs.map((run, index) => {
    let node: ReactNode = run.text;
    if (run.italic === true) node = <em>{node}</em>;
    if (run.bold === true) node = <strong>{node}</strong>;
    return <span key={index}>{node}</span>;
  });
}

/** An object's attributes, saying whether the caret stands on it. */
function useMarked(props: PlateElementProps): PlateElementProps["attributes"] {
  const selected = useSelected();
  const readOnly = useReadOnly();
  const marked = selected && !readOnly ? { "data-selected": "" } : {};
  return { ...props.attributes, ...marked };
}

const HeadRow = createContext<TElement | null>(null);
const InHead = createContext(false);

export function Table(props: PlateElementProps) {
  const table = elementAs<TableElement>(props.element);
  const first = props.element.children[0];
  const head =
    table.header && first !== undefined && "children" in first ? elementAs<TElement>(first) : null;
  return (
    <PlateElement {...props} className="eulen-writer-table">
      {/* Its columns run as its words do; each cell's text then takes its own direction. */}
      <table dir={directionOfText(NodeApi.string(props.element))}>
        <tbody>
          <HeadRow value={head}>{props.children}</HeadRow>
        </tbody>
      </table>
    </PlateElement>
  );
}

export function Row(props: PlateElementProps) {
  const head = use(HeadRow) === props.element;
  return (
    <PlateElement {...props} as="tr">
      <InHead value={head}>{props.children}</InHead>
    </PlateElement>
  );
}

export function Cell(props: PlateElementProps) {
  const head = use(InHead);
  return (
    <PlateElement
      {...props}
      as={head ? "th" : "td"}
      attributes={{ ...withDirection(props), ...(head ? { scope: "col" } : {}) }}
    />
  );
}

export function Code(props: PlateElementProps) {
  const { language } = elementAs<CodeElement>(props.element);
  return (
    <PlateElement
      {...props}
      as="pre"
      attributes={{
        ...props.attributes,
        ...(language === undefined ? {} : { "data-language": language }),
        // Plate types `dir` as "rtl" only; code is always read from the left.
        style: { direction: "ltr" },
        spellCheck: false,
        translate: "no",
      }}
      className="eulen-writer-code"
    />
  );
}

/** A formula drawn as the button that changes it; the caret stepping onto it and Enter do the same. */
function FormulaButton({
  tex,
  display = false,
  onEdit,
}: {
  tex: string;
  display?: boolean;
  onEdit: () => void;
}) {
  const t = useT();
  const readOnly = useReadOnly();
  if (readOnly) return <Formula tex={tex} display={display} />;
  return (
    <button
      type="button"
      // Reached with the arrow keys as the text is: a stop for each would put them all before the page's end.
      tabIndex={-1}
      className="eulen-writer-formula"
      onClick={onEdit}
    >
      {/* Before the formula rather than in its place, so the name holds what is seen (WCAG 2.5.3). */}
      <span className="eulen-visually-hidden">{t("writer.formula.edit")}</span>
      <Formula tex={tex} display={display} />
    </button>
  );
}

export function InlineFormula(props: PlateElementProps) {
  const attributes = useMarked(props);
  const { editFormula } = use(ObjectActionsContext);
  const element = elementAs<FormulaElement>(props.element);
  return (
    <PlateElement {...props} attributes={attributes} as="span" className="eulen-writer-inline">
      <FormulaButton tex={element.run.text} onEdit={() => editFormula(element)} />
      {props.children}
    </PlateElement>
  );
}

export function DisplayFormula(props: PlateElementProps) {
  const attributes = useMarked(props);
  const { editFormula } = use(ObjectActionsContext);
  const element = elementAs<MathElement>(props.element);
  return (
    <PlateElement {...props} attributes={attributes} className="eulen-writer-math">
      <div contentEditable={false}>
        <FormulaButton tex={element.tex} display onEdit={() => editFormula(element)} />
      </div>
      {props.children}
    </PlateElement>
  );
}

export function Reference(props: PlateElementProps) {
  const attributes = useMarked(props);
  const { runs, reference } = elementAs<ReferenceElement>(props.element);
  const retracted = useRetractedSources().has(reference);
  return (
    <PlateElement
      {...props}
      attributes={attributes}
      as="span"
      className="eulen-writer-inline eulen-writer-reference"
    >
      <bdi>
        <Written runs={runs} />
        {retracted ? <RetractedMark /> : null}
      </bdi>
      {props.children}
    </PlateElement>
  );
}

/** The references as their style lists them, each on its own line, the lines after the first set in. */
export function Entries({ entries }: { entries: BibliographyElement["entries"] }) {
  const t = useT();
  const retracted = useRetractedSources();
  if (entries.length === 0) {
    return <p className="eulen-writer-muted">{t("writer.bibliography.empty")}</p>;
  }
  return (
    <ul className="eulen-writer-bibliography-entries">
      {entries.map((entry) => (
        <li key={entry.reference} dir="auto">
          <Written runs={entry.runs} />
          {retracted.has(entry.reference) ? (
            <>
              {" "}
              <RetractedBadge />
            </>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function Bibliography(props: PlateElementProps) {
  const attributes = useMarked(props);
  const { entries } = elementAs<BibliographyElement>(props.element);
  return (
    <PlateElement {...props} attributes={attributes} className="eulen-writer-bibliography">
      <div contentEditable={false}>
        <Entries entries={entries} />
      </div>
      {props.children}
    </PlateElement>
  );
}
