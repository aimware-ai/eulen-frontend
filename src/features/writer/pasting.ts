import { createPlatePlugin } from "platejs/react";

/**
 * Text copied from Writer is pasted from the fragment it carries, as it was. A browser hands the editor's
 * own clipboard format over only where it knows it: Firefox does not, and no browser does for another's.
 * The fragment is in the HTML as well (slate-dom's `data-slate-fragment`), but Plate reads HTML as
 * another page's, which loses references and formulas, and gives a block with no type.
 */
export const PastePlugin = createPlatePlugin({ key: "writerPaste" }).overrideEditor(
  ({ tf: { insertData, insertFragmentData } }) => ({
    transforms: {
      insertData(data) {
        const html = data.getData("text/html");
        const ours = html.includes("data-slate-fragment=") && html.includes("eulen-writer-");
        if (ours && insertFragmentData(data)) return;
        insertData(data);
      },
    },
  }),
);
