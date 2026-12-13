import { useRef, useState } from "react";
import { AttachmentList, type AttachmentItem } from "../components/attachment";
import { DropZone } from "../components/drop-zone";
import { Section, Specimen, useT } from "./Specimen";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/** The files dropped or chosen here, listed as the attachments they would become; nothing is sent. */
function ZoneWithList({ multiple }: { multiple: boolean }) {
  const t = useT();
  const next = useRef(0);
  const [items, setItems] = useState<AttachmentItem[]>([]);
  const add = (files: File[]) => {
    const added = files.map((file) => {
      next.current += 1;
      return {
        id: `file-${next.current}`,
        name: file.name,
        size: file.size,
        mime: file.type,
        status: "ready",
      } satisfies AttachmentItem;
    });
    setItems((current) => (multiple ? [...current, ...added] : added));
  };
  return (
    <div className="pg-drop-demo">
      <DropZone
        onFiles={add}
        multiple={multiple}
        accept={multiple ? ".pdf,.docx,.png,.jpg" : ".ris,.bib,.xml"}
        hint={t(multiple ? "demo.drop.hint" : "demo.drop.hint.one")}
      />
      <AttachmentList
        items={items}
        label={t("demo.drop.list")}
        onRemove={(id) => setItems((current) => current.filter((item) => item.id !== id))}
      />
    </div>
  );
}

/** Drop Zone (docs/design/components/DropZone.md): a place to add files, by dragging or choosing. */
export function DropZoneSection() {
  const t = useT();
  return (
    <Section id="drop-zone" title="section.dropZone.title" lead="section.dropZone.lead">
      <Specimen title="drop.files" caption="drop.files.caption" layout="stack">
        <ZoneWithList multiple />
      </Specimen>
      <Specimen title="drop.one" caption="drop.one.caption" layout="stack">
        <ZoneWithList multiple={false} />
      </Specimen>
      <Specimen title="drop.disabled" caption="drop.disabled.caption" layout="stack">
        <div className="pg-drop-demo">
          <DropZone onFiles={() => {}} disabled hint={t("demo.drop.full")} />
        </div>
      </Specimen>
    </Section>
  );
}
