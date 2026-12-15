import {
  File,
  FileArchive,
  FileAudio,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
} from "lucide-react";
import type { FileKind } from "./file";

/** A file kind's Lucide icon (FRONTEND_TECH_STACK.md §3.17). Decorative: the file's name says what it is. */
export function FileTypeIcon({ kind, strokeWidth }: { kind: FileKind; strokeWidth: number }) {
  switch (kind) {
    case "document":
      return <FileText strokeWidth={strokeWidth} aria-hidden="true" />;
    case "image":
      return <FileImage strokeWidth={strokeWidth} aria-hidden="true" />;
    case "audio":
      return <FileAudio strokeWidth={strokeWidth} aria-hidden="true" />;
    case "video":
      return <FileVideo strokeWidth={strokeWidth} aria-hidden="true" />;
    case "spreadsheet":
      return <FileSpreadsheet strokeWidth={strokeWidth} aria-hidden="true" />;
    case "code":
      return <FileCode strokeWidth={strokeWidth} aria-hidden="true" />;
    case "archive":
      return <FileArchive strokeWidth={strokeWidth} aria-hidden="true" />;
    case "other":
      return <File strokeWidth={strokeWidth} aria-hidden="true" />;
    default: {
      const unreachable: never = kind;
      throw new Error(`Unknown file kind: ${String(unreachable)}`);
    }
  }
}
