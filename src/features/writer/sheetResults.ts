import { useEffect, useMemo, useState } from "react";
import { logger } from "../../lib/log/log";
import type { Result } from "./formulas";
import type { SheetContent } from "./sheet";

/**
 * A spreadsheet's formula results (31-writer-architecture.md §17.11, W34): the engine's chunk is loaded
 * the first time the sheet holds a formula, never before; the engine reads the content once and then,
 * on every edit, calculates again only what the edit reaches. Until the chunk has arrived (or if it
 * cannot), there are no results, and each formula cell shows its formula as written.
 */

const log = logger("writer", "formulas");

type FormulasModule = typeof import("./formulas");

let loading: Promise<FormulasModule> | null = null;

function loadFormulas(): Promise<FormulasModule> {
  loading ??= import("./formulas");
  return loading;
}

export interface FormulaResults {
  /** The result of the formula in a cell of sheet `sheet`; null where the cell holds no formula. */
  result(sheet: number, address: string): Result | null;
}

function holdsFormula(content: SheetContent): boolean {
  return content.sheets.some((tab) =>
    Object.values(tab.cells).some((cell) => cell.formula != null),
  );
}

export function useFormulaResults(content: SheetContent): FormulaResults | null {
  const needed = useMemo(() => holdsFormula(content), [content]);
  const [module, setModule] = useState<FormulasModule | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    if (needed && module === null && !failed) {
      loadFormulas().then(
        (loaded) => {
          if (live) setModule(loaded);
        },
        (problem: unknown) => {
          // The cells keep their formulas as written; the next visit tries again.
          loading = null;
          log.warn("The formula engine could not be loaded", { problem });
          if (live) setFailed(true);
        },
      );
    }
    return () => {
      live = false;
    };
  }, [needed, module, failed]);

  // One engine for the sheet, made empty when the chunk arrives; `update` below brings it to the content,
  // and from then on calculates again only what each edit reaches.
  const engine = useMemo(
    () =>
      module === null
        ? null
        : new module.FormulaEngine(
            { sheets: [] },
            () => new Date(),
            (problem: unknown) => {
              log.warn("A formula could not be calculated", { problem });
            },
          ),
    [module],
  );

  return useMemo(() => {
    if (engine === null) return null;
    engine.update(content);
    return { result: (sheet, address) => engine.result(sheet, address) };
  }, [engine, content]);
}
