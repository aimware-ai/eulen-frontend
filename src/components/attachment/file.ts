import type { IntlShape } from "react-intl";

/**
 * What every attachment surface shares: the file's kind (drawn by `FileTypeIcon`), its name split so
 * the extension survives truncation, and its size in the interface's digits
 * (docs/design/components/Attachment.md).
 */

/** The kinds a file is drawn as. Read from its type, then from its extension where the type is vague. */
export type FileKind =
  "document" | "image" | "audio" | "video" | "spreadsheet" | "code" | "archive" | "other";

const BY_EXTENSION: Readonly<Record<string, FileKind>> = {
  pdf: "document",
  doc: "document",
  docx: "document",
  odt: "document",
  rtf: "document",
  txt: "document",
  md: "document",
  ppt: "document",
  pptx: "document",
  epub: "document",
  csv: "spreadsheet",
  tsv: "spreadsheet",
  xls: "spreadsheet",
  xlsx: "spreadsheet",
  ods: "spreadsheet",
  json: "code",
  py: "code",
  js: "code",
  ts: "code",
  html: "code",
  xml: "code",
  zip: "archive",
};

/** The part of a name after its last dot, lower-cased, or `""` when it has none. */
function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 && dot < name.length - 1 ? name.slice(dot + 1).toLowerCase() : "";
}

export function fileKind(mime: string, name: string): FileKind {
  const type = mime.toLowerCase();
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("video/")) return "video";
  if (type.includes("spreadsheet") || type === "text/csv") return "spreadsheet";
  if (
    type === "application/pdf" ||
    type.includes("wordprocessing") ||
    type.includes("presentation")
  ) {
    return "document";
  }
  return BY_EXTENSION[extensionOf(name)] ?? (type.startsWith("text/") ? "document" : "other");
}

/**
 * A name as its stem and its extension (with the dot), so the stem can be cut short in the middle of
 * the name while the extension stays whole: "Lecture 7 — cell bio….pdf". A name with no extension, or
 * one that starts with its only dot, is all stem.
 */
export function splitName(name: string): { stem: string; extension: string } {
  const extension = extensionOf(name);
  if (extension === "") return { stem: name, extension: "" };
  return { stem: name.slice(0, name.length - extension.length - 1), extension: `.${extension}` };
}

const KILOBYTE = 1000;
const MEGABYTE = 1000 * KILOBYTE;
const GIGABYTE = 1000 * MEGABYTE;

/**
 * A size in the interface's language and digits, in the largest unit that keeps it at one or more,
 * with one decimal at most: "840 kB", "2.4 MB", "٢٫٤ م.ب". Decimal units, as the backend's caps are.
 */
export function formatFileSize(bytes: number, intl: IntlShape): string {
  const [value, unit] =
    bytes >= GIGABYTE
      ? [bytes / GIGABYTE, "gigabyte"]
      : bytes >= MEGABYTE
        ? [bytes / MEGABYTE, "megabyte"]
        : bytes >= KILOBYTE
          ? [bytes / KILOBYTE, "kilobyte"]
          : [bytes, "byte"];
  return intl.formatNumber(value, {
    style: "unit",
    unit,
    unitDisplay: "short",
    maximumFractionDigits: 1,
  });
}
