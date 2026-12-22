import { Globe, Landmark } from "lucide-react";
import { createElement, type ReactNode, useState } from "react";
import type { CatalogueMajor, CatalogueUniversity } from "./api";
import { majorIcon } from "./major-icons";
import "./marks.css";

/**
 * The marks that let a list be scanned rather than read (46-courses.md §4.1): a country's flag, a
 * university's own logo and an icon for a major's field. Each is decorative, since the name is always
 * beside it, and each has a plain icon to fall back to, so a missing file never leaves a hole.
 */

/** A shipped image, or the icon that stands for it once it is known not to load. */
function Mark({ kind, src, fallback }: { kind: string; src: string | null; fallback: ReactNode }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (src === null || failed === src) {
    return (
      <span className="eulen-mark" aria-hidden="true">
        {fallback}
      </span>
    );
  }
  return (
    <span className="eulen-mark" data-kind={kind} aria-hidden="true">
      <img
        src={src}
        alt=""
        width={kind === "flag" ? 20 : 24}
        height={kind === "flag" ? 10 : 24}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(src)}
      />
    </span>
  );
}

/** A country's flag, one file per code in `public/flags`. */
export function CountryFlag({ code }: { code: string }) {
  return (
    <Mark
      kind="flag"
      src={`/flags/${encodeURIComponent(code)}.svg`}
      fallback={<Globe strokeWidth={2} />}
    />
  );
}

/** A university's own logo, by the key the catalogue gives it (`public/universities`). */
export function UniversityLogo({ university }: { university: Pick<CatalogueUniversity, "logo"> }) {
  return (
    <Mark
      kind="logo"
      src={
        university.logo === null
          ? null
          : `/universities/${encodeURIComponent(university.logo)}.webp`
      }
      fallback={<Landmark strokeWidth={2} />}
    />
  );
}

/** An icon for a major's field, read from its names (`major-icons.ts`). */
export function MajorMark({ major }: { major: Pick<CatalogueMajor, "name_en" | "name_ar"> }) {
  return (
    <span className="eulen-mark" aria-hidden="true">
      {createElement(majorIcon(major), { strokeWidth: 2 })}
    </span>
  );
}
