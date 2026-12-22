import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Added, Removed } from "./BlocksView";
import { readingOrder, type SheetCell, type SheetUnit, shownText } from "./sheet";
import { stableJson, unset } from "./kinds";
import type { KindViews } from "./views";
import { isolate } from "../../lib/i18n/isolate";
import { useT } from "./words";

/**
 * A spreadsheet's cells drawn to read, not to edit (31-writer-architecture.md §17.5, W24): what a
 * suggestion under review, a past version and its changes are shown with. A spreadsheet is compared
 * cell by cell in reading order, so a change is a run of cells, listed by address with the value before
 * struck through and the value after underlined (`Removed`, `Added`, each also said in words). Addresses
 * are the references formulas use: left to right, in Western digits (W21). Each table draws at most
 * `MOST_ROWS` cells and says how many more there are; and cells changed in neighbouring rows are one
 * change (`regroupSheet`), so editing a column of a table is one table, not one a row; and a comparison
 * shows at most `MOST_SHEET_CHANGES` changes. Together they bound any review of a spreadsheet within
 * the page's element budget (FRONTEND_TECH_STACK.md §8.1 C), however scattered the edit.
 */

/** The most cells one view draws as table rows. */
const MOST_ROWS = 40;

/**
 * A number as a cell shows it, typed or calculated: in the interface's digits, without grouping, to
 * the 15 significant digits a spreadsheet keeps (founder decision, 2026-12-11; FRONTEND_TECH_STACK.md
 * §5.4). Only what is shown: the bar, editing and what is stored keep the number as it was typed.
 */
export function useCellNumber(): (value: number) => string {
  const intl = useIntl();
  return (value) => intl.formatNumber(value, { maximumSignificantDigits: 15, useGrouping: false });
}

/**
 * A cell's content as the grid shows it: a formula as written, left to right and named; a number in
 * the interface's digits; text and booleans as stored.
 */
export function CellText({ cell }: { cell: SheetCell | undefined }) {
  const t = useT();
  const number = useCellNumber();
  if (cell?.formula != null) {
    return (
      <>
        <span className="eulen-visually-hidden">{t("writer.sheet.formula")} </span>
        <span className="eulen-sheet-formula" dir="ltr">
          {shownText(cell)}
        </span>
      </>
    );
  }
  if (typeof cell?.value === "number") return <span>{number(cell.value)}</span>;
  return <span dir="auto">{shownText(cell)}</span>;
}

type CellUnit = Extract<SheetUnit, { type: "cell" }>;

/** Units grouped by their tab, in the order the tabs first come: whether the tab's name is among them, and its cells. */
function byTab(units: readonly SheetUnit[]): { name: string; named: boolean; cells: CellUnit[] }[] {
  const groups = new Map<string, { name: string; named: boolean; cells: CellUnit[] }>();
  for (const unit of units) {
    const name = unit.type === "tab" ? unit.name : unit.tab;
    let group = groups.get(name);
    if (group === undefined) {
      group = { name, named: false, cells: [] };
      groups.set(name, group);
    }
    if (unit.type === "tab") group.named = true;
    else group.cells.push(unit);
  }
  return [...groups.values()];
}

function TabHeading({ name }: { name: string }) {
  const t = useT();
  return (
    <h3 className="eulen-sheet-view-tab" dir="auto">
      {t("writer.sheet.name", { name: isolate(name) })}
    </h3>
  );
}

/** Shared cells, compact: each tab's name, and how many of its cells did not change. */
function SheetSame({ units }: { units: SheetUnit[] }) {
  const t = useT();
  return byTab(units).map((group) => (
    <div key={group.name} className="eulen-sheet-view">
      {group.named ? <TabHeading name={group.name} /> : null}
      {group.cells.length === 0 ? null : (
        <p className="eulen-writer-muted">
          {t("writer.sheet.view.unchanged", { count: group.cells.length })}
        </p>
      )}
    </div>
  ));
}

function More({ count }: { count: number }) {
  const t = useT();
  return count <= 0 ? null : (
    <p className="eulen-writer-muted">{t("writer.sheet.view.more", { count })}</p>
  );
}

/** One table per tab, captioned with the tab's name. */
function TabTable({
  name,
  head,
  children,
}: {
  name: string;
  head: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <table className="eulen-sheet-view-table">
      <caption className="eulen-sheet-view-caption" dir="auto">
        {t("writer.sheet.name", { name: isolate(name) })}
      </caption>
      <thead>
        <tr>{head}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

/** Cells as they stand: each tab's cells by address. */
function SheetUnits({ units }: { units: SheetUnit[] }) {
  const t = useT();
  const groups = byTab(units);
  const { drawn: counts, hidden } = budget(groups.map((group) => group.cells.length));
  const tables = groups.map((group, index) => {
    const drawn = group.cells.slice(0, counts[index] ?? 0);
    if (group.cells.length === 0) {
      return (
        <div key={group.name} className="eulen-sheet-view">
          <TabHeading name={group.name} />
          <p className="eulen-writer-muted">{t("writer.sheet.view.noCells")}</p>
        </div>
      );
    }
    if (drawn.length === 0) return null;
    return (
      <TabTable
        key={group.name}
        name={group.name}
        head={
          <>
            <th scope="col">{t("writer.sheet.view.cell")}</th>
            <th scope="col">{t("writer.sheet.view.content")}</th>
          </>
        }
      >
        {drawn.map((unit) => (
          <tr key={unit.address}>
            <th scope="row" className="eulen-sheet-view-address" dir="ltr">
              {unit.address}
            </th>
            <td>
              <CellText cell={unit.cell} />
            </td>
          </tr>
        ))}
      </TabTable>
    );
  });
  return (
    <>
      {tables}
      <More count={hidden} />
    </>
  );
}

/** One side of a changed cell: the value struck through or underlined, or "Empty" where there was none. */
function Side({ cell, mark }: { cell: SheetCell | undefined; mark: "removed" | "added" | null }) {
  const t = useT();
  if (cell === undefined)
    return <span className="eulen-writer-muted">{t("writer.sheet.view.empty")}</span>;
  const text = <CellText cell={cell} />;
  if (mark === "removed") return <Removed>{text}</Removed>;
  if (mark === "added") return <Added>{text}</Added>;
  return text;
}

/**
 * One change: a sheet added or removed whole says so; its cells, paired by tab and address, show the
 * value before struck through and the value after underlined.
 */
function SheetChange({ removed, added }: { removed: SheetUnit[]; added: SheetUnit[] }) {
  const t = useT();
  const removedTabs = new Set(removed.flatMap((unit) => (unit.type === "tab" ? [unit.name] : [])));
  const addedTabs = new Set(added.flatMap((unit) => (unit.type === "tab" ? [unit.name] : [])));
  const before = new Map<string, Map<string, SheetCell>>();
  const after = new Map<string, Map<string, SheetCell>>();
  const tabs: string[] = [];
  const note = (into: Map<string, Map<string, SheetCell>>, unit: SheetUnit) => {
    const name = unit.type === "tab" ? unit.name : unit.tab;
    if (!tabs.includes(name)) tabs.push(name);
    let cells = into.get(name);
    if (cells === undefined) {
      cells = new Map();
      into.set(name, cells);
    }
    if (unit.type === "cell") cells.set(unit.address, unit.cell);
  };
  for (const unit of removed) note(before, unit);
  for (const unit of added) note(after, unit);

  const lists = tabs.map((name) => {
    const was = before.get(name) ?? new Map<string, SheetCell>();
    const now = after.get(name) ?? new Map<string, SheetCell>();
    return { name, was, now, addresses: readingOrder(new Set([...was.keys(), ...now.keys()])) };
  });
  const { drawn: counts, hidden } = budget(lists.map((list) => list.addresses.length));
  const parts = lists.map(({ name, was, now, addresses }, index) => {
    const drawn = addresses.slice(0, counts[index] ?? 0);
    const whole =
      removedTabs.has(name) && !addedTabs.has(name) ? (
        <p className="eulen-sheet-view-whole" dir="auto">
          <Removed>{t("writer.sheet.view.tabRemoved", { name: isolate(name) })}</Removed>
        </p>
      ) : addedTabs.has(name) && !removedTabs.has(name) ? (
        <p className="eulen-sheet-view-whole" dir="auto">
          <Added>{t("writer.sheet.view.tabAdded", { name: isolate(name) })}</Added>
        </p>
      ) : null;
    return (
      <div key={name} className="eulen-sheet-view">
        {whole}
        {drawn.length === 0 ? null : (
          <TabTable
            name={name}
            head={
              <>
                <th scope="col">{t("writer.sheet.view.cell")}</th>
                <th scope="col">{t("writer.sheet.view.before")}</th>
                <th scope="col">{t("writer.sheet.view.after")}</th>
              </>
            }
          >
            {drawn.map((address) => {
              const earlier = was.get(address);
              const later = now.get(address);
              // Compared by value, as the backend compares cells: the number 5 and the text "5" differ,
              // and a cell carried unchanged inside a change (`regroupSheet`) reads as context.
              const same =
                earlier !== undefined &&
                later !== undefined &&
                stableJson(earlier, unset) === stableJson(later, unset);
              return (
                <tr key={address}>
                  <th scope="row" className="eulen-sheet-view-address" dir="ltr">
                    {address}
                  </th>
                  <td>
                    <Side cell={earlier} mark={same ? null : "removed"} />
                  </td>
                  <td>
                    <Side cell={later} mark={same ? null : "added"} />
                  </td>
                </tr>
              );
            })}
          </TabTable>
        )}
      </div>
    );
  });
  return (
    <div className="eulen-writer-change-body">
      {parts}
      <More count={hidden} />
    </div>
  );
}

/** How many of each list's items to draw, in order, so that all together draw at most `MOST_ROWS`. */
function budget(lengths: readonly number[]): { drawn: number[]; hidden: number } {
  const drawn: number[] = [];
  let left = MOST_ROWS;
  let hidden = 0;
  for (const length of lengths) {
    const take = Math.min(length, left);
    drawn.push(take);
    left -= take;
    hidden += length - take;
  }
  return { drawn, hidden };
}

/** A spreadsheet's cells, drawn to read (`views.tsx`): tables, not running text. */
export const SHEET_VIEWS: KindViews<SheetUnit> = {
  reading: false,
  Same: SheetSame,
  Units: SheetUnits,
  Change: SheetChange,
};
