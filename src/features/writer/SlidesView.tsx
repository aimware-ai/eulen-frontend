import type { ReactNode } from "react";
import { Added, Removed, Words } from "./BlocksView";
import { compareUnits, textChanges } from "./diff";
import { stableJson, unset } from "./kinds";
import type { Slide, SlideDiagram } from "./slides";
import type { KindViews } from "./views";
import { useT } from "./words";

/**
 * A deck's slides drawn to read, not to edit (31-writer-architecture.md §17.5): what a suggestion under
 * review, a past version and its changes are shown with. Each slide is a compact card: its title as a
 * heading under the review's own (`h2`), its points as a list, its diagram by name with its source, and
 * its speaker notes, labelled. Changes follow the document's redline: removed struck through, added
 * underlined, each also said in words (`Removed`, `Added`), never by color alone.
 */

function DiagramView({ diagram }: { diagram: SlideDiagram }) {
  const t = useT();
  return (
    <figure className="eulen-writer-diagram-figure">
      <figcaption className="eulen-writer-muted">
        {t(diagram.format === "chart" ? "writer.diagram.chart" : "writer.diagram.mermaid")}
      </figcaption>
      <pre className="eulen-writer-diagram-code" dir="ltr">
        {diagram.spec}
      </pre>
    </figure>
  );
}

/** A slide's title as the card's heading; an untitled slide says so, muted, since it has no words. */
function TitleHeading({ children, untitled }: { children: ReactNode; untitled: boolean }) {
  const t = useT();
  return (
    <h3 className="eulen-slides-card-title" dir="auto">
      {untitled ? (
        <span className="eulen-slides-hint">{t("writer.slides.untitled")}</span>
      ) : (
        children
      )}
    </h3>
  );
}

function Notes({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <div className="eulen-slides-card-notes">
      <p className="eulen-slides-card-notes-label">{t("writer.slides.notes")}</p>
      <p className="eulen-writer-p" dir="auto">
        {children}
      </p>
    </div>
  );
}

/** One slide, as it is. */
export function SlideCard({ slide }: { slide: Slide }) {
  return (
    <article className="eulen-slides-card">
      <TitleHeading untitled={slide.title === ""}>{slide.title}</TitleHeading>
      {slide.bullets.length === 0 ? null : (
        <ul className="eulen-writer-list">
          {slide.bullets.map((bullet, index) => (
            <li key={index} className="eulen-writer-li" dir="auto">
              {bullet}
            </li>
          ))}
        </ul>
      )}
      {slide.diagram ? <DiagramView diagram={slide.diagram} /> : null}
      {slide.notes ? <Notes>{slide.notes}</Notes> : null}
    </article>
  );
}

/**
 * The words that changed between two texts; where a word comparison would not help (`textChanges`),
 * the earlier text struck through and the later one underlined, whole.
 */
function TextChange({ before, after }: { before: string; after: string }) {
  if (before === after) return after;
  const pieces = textChanges(before, after);
  if (pieces !== null) return <Words pieces={pieces} />;
  return (
    <>
      {before === "" ? null : <Removed>{before}</Removed>}
      {after === "" ? null : <Added>{after}</Added>}
    </>
  );
}

/** Two lists of points compared point by point; a point rewritten in place shows its words. */
function BulletChanges({ before, after }: { before: string[]; after: string[] }) {
  const stretches = compareUnits(before, after, (bullet) => bullet);
  const items: ReactNode[] = [];
  for (const [at, stretch] of stretches.entries()) {
    if (stretch.kind === "same") {
      for (const [index, bullet] of stretch.units.entries()) {
        items.push(
          <li key={`${at}s${index}`} className="eulen-writer-li" dir="auto">
            {bullet}
          </li>,
        );
      }
      continue;
    }
    const { removed, added } = stretch.hunk;
    const [one] = removed;
    const [other] = added;
    if (removed.length === 1 && added.length === 1 && one !== undefined && other !== undefined) {
      items.push(
        <li key={`${at}c`} className="eulen-writer-li" dir="auto">
          <TextChange before={one} after={other} />
        </li>,
      );
      continue;
    }
    for (const [index, bullet] of removed.entries()) {
      items.push(
        <li key={`${at}r${index}`} className="eulen-writer-li" dir="auto">
          <Removed>{bullet}</Removed>
        </li>,
      );
    }
    for (const [index, bullet] of added.entries()) {
      items.push(
        <li key={`${at}a${index}`} className="eulen-writer-li" dir="auto">
          <Added>{bullet}</Added>
        </li>,
      );
    }
  }
  return items.length === 0 ? null : <ul className="eulen-writer-list">{items}</ul>;
}

/** A slide rewritten in place: what changed in its title, points, diagram and notes. */
function SlideChange({ before, after }: { before: Slide; after: Slide }) {
  const beforeDiagram = before.diagram ?? null;
  const afterDiagram = after.diagram ?? null;
  const sameDiagram = stableJson(beforeDiagram, unset) === stableJson(afterDiagram, unset);
  const beforeNotes = before.notes ?? "";
  const afterNotes = after.notes ?? "";
  return (
    <article className="eulen-slides-card">
      <TitleHeading untitled={before.title === "" && after.title === ""}>
        <TextChange before={before.title} after={after.title} />
      </TitleHeading>
      <BulletChanges before={before.bullets} after={after.bullets} />
      {sameDiagram ? (
        afterDiagram === null ? null : (
          <DiagramView diagram={afterDiagram} />
        )
      ) : (
        <>
          {beforeDiagram === null ? null : (
            <Removed>
              <DiagramView diagram={beforeDiagram} />
            </Removed>
          )}
          {afterDiagram === null ? null : (
            <Added>
              <DiagramView diagram={afterDiagram} />
            </Added>
          )}
        </>
      )}
      {beforeNotes === "" && afterNotes === "" ? null : (
        <Notes>
          <TextChange before={beforeNotes} after={afterNotes} />
        </Notes>
      )}
    </article>
  );
}

/**
 * One change: a slide rewritten in place shows what changed inside it; otherwise the removed slides
 * are struck through and the added ones underlined, whole, in reading order.
 */
function SlidesChange({ removed, added }: { removed: Slide[]; added: Slide[] }) {
  const [only] = removed;
  const [replacement] = added;
  if (
    removed.length === 1 &&
    added.length === 1 &&
    only !== undefined &&
    replacement !== undefined
  ) {
    return (
      <div className="eulen-writer-change-body">
        <SlideChange before={only} after={replacement} />
      </div>
    );
  }
  return (
    <div className="eulen-writer-change-body">
      {removed.map((slide, index) => (
        <Removed key={`r${index}`}>
          <SlideCard slide={slide} />
        </Removed>
      ))}
      {added.map((slide, index) => (
        <Added key={`a${index}`}>
          <SlideCard slide={slide} />
        </Added>
      ))}
    </div>
  );
}

function Slides({ units }: { units: Slide[] }) {
  return units.map((slide, index) => <SlideCard key={index} slide={slide} />);
}

/** A deck's slides, drawn to read (`views.tsx`). */
export const SLIDES_VIEWS: KindViews<Slide> = {
  reading: true,
  Same: Slides,
  Units: Slides,
  Change: SlidesChange,
};
