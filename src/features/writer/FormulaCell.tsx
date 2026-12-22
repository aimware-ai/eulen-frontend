import { useIntl } from "react-intl";
import type { ErrorCode } from "./formulas/values";
import type { Result } from "./formulas";
import type { MessageId } from "./messages";
import type { SheetCell } from "./sheet";
import { CellText, useCellNumber } from "./SheetView";
import { isolate } from "../../lib/i18n/isolate";
import { useT } from "./words";

/**
 * What a formula cell shows in the grid (31-writer-architecture.md §17.11, W33): its result, the formula
 * staying in the formula bar. A number and a date are interface text, in the interface's digits; text
 * reads in its own direction; an error shows Excel's code, left to right, and says what went wrong to
 * assistive technology. A formula not calculated here (or before the engine has arrived) is shown as
 * written, as before.
 */

/** A boolean as formulas write it: a word of the formula language, the same in every interface. */
const BOOLEAN_WORDS = { true: "TRUE", false: "FALSE" } as const;

/** What each error means, in the student's words. */
export const ERROR_WORDS: Readonly<Record<ErrorCode, MessageId>> = {
  "#DIV/0!": "writer.sheet.error.div0",
  "#VALUE!": "writer.sheet.error.value",
  "#REF!": "writer.sheet.error.ref",
  "#NAME?": "writer.sheet.error.name",
  "#N/A": "writer.sheet.error.na",
  "#NUM!": "writer.sheet.error.num",
  "#NULL!": "writer.sheet.error.null",
  "#CIRC!": "writer.sheet.error.circ",
};

/** Day 0 of Excel's 1900 date system; serials below 61 count a 29 February 1900 that never was. */
const EPOCH = Date.UTC(1899, 11, 30);

function dateOfSerial(serial: number): Date {
  const whole = Math.floor(serial);
  return new Date(EPOCH + (whole < 61 ? whole + 1 : whole) * 86_400_000);
}

/** Whether the grid shows a cell's formula as written (no result to show in its place). */
export function showsFormula(cell: SheetCell | undefined, result: Result | null): boolean {
  return cell?.formula != null && (result === null || result.kind === "unsupported");
}

/** How a cell aligns: numbers, dates and booleans to the end, errors centred, text at the start. */
export function alignmentFor(
  cell: SheetCell | undefined,
  result: Result | null,
): "start" | "end" | "center" {
  if (cell?.formula != null && result !== null) {
    if (result.kind === "number" || result.kind === "date" || result.kind === "boolean")
      return "end";
    if (result.kind === "error") return "center";
    return "start";
  }
  if (cell === undefined || cell.formula != null) return "start";
  return typeof cell.value === "number" || typeof cell.value === "boolean" ? "end" : "start";
}

export function FormulaCell({
  cell,
  result,
}: {
  cell: SheetCell | undefined;
  result: Result | null;
}) {
  const t = useT();
  const intl = useIntl();
  const number = useCellNumber();
  if (result === null || result.kind === "unsupported") return <CellText cell={cell} />;
  // What is seen, and, said once as a whole to assistive technology, what it is.
  let shown: string;
  let said: string;
  let look: { className?: string; dir: "ltr" | "auto" | undefined } = { dir: undefined };
  switch (result.kind) {
    case "number":
      shown = number(result.value);
      break;
    case "date":
      shown = intl.formatDate(dateOfSerial(result.value), { dateStyle: "medium", timeZone: "UTC" });
      break;
    case "boolean":
      shown = result.value ? BOOLEAN_WORDS.true : BOOLEAN_WORDS.false;
      look = { dir: "ltr" };
      break;
    case "text":
      shown = result.value;
      look = { dir: "auto" };
      break;
    case "error":
      shown = result.code;
      look = { className: "eulen-sheet-error", dir: "ltr" };
      break;
    default:
      return <CellText cell={cell} />;
  }
  said =
    result.kind === "error"
      ? t("writer.sheet.error.said", {
          code: isolate(shown),
          explanation: t(ERROR_WORDS[result.code]),
        })
      : t("writer.sheet.result.said", { result: isolate(shown) });
  return (
    <>
      <span aria-hidden="true" className={look.className} dir={look.dir}>
        {shown}
      </span>
      <span className="eulen-visually-hidden">{said}</span>
    </>
  );
}
