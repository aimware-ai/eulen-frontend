/** The file's pages, where focus goes when what held it went away with a selection. */
export function readerPages(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".eulen-reader-pages");
}
