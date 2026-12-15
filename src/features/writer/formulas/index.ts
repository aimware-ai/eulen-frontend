/**
 * The formula engine's chunk (31-writer-architecture.md §17.11, W34): loaded on demand, only for a
 * spreadsheet that holds a formula (`sheetResults.ts`), so a document, a deck or a sheet of plain values
 * never downloads it.
 */
export { FormulaEngine, type Result } from "./engine";
