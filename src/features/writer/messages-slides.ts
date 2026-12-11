/**
 * The slides editor's own words (31-writer-architecture.md §17), in English and Arabic, merged into the
 * Writer's catalog (`messages.ts`). Kept apart so each editor's words sit beside it. The deck is called
 * by the catalog's name for the kind, "Slides" (شرائح), never "presentation" or "deck" (32-writer.md
 * §10: one term per thing).
 */
const en = {
  "writer.slides.outline": "Slides",
  "writer.slides.add": "Add slide",
  "writer.slides.limit": "Slides can hold up to {max, number} slides.",
  "writer.slides.untitled": "Untitled slide",
  "writer.slides.menu": "More for slide {n, number}",
  "writer.slides.moveUp": "Move up",
  "writer.slides.moveDown": "Move down",
  "writer.slides.delete": "Delete slide",
  "writer.slides.deleted": "Slide {n, number} deleted",
  "writer.slides.undoLater": "Close the suggestion or the history first, then use Undo.",
  "writer.slides.position": "Slide {n, number} of {total, number}",
  "writer.slides.title": "Slide title",
  "writer.slides.titleTooLong":
    "A slide title can be up to {max, number} characters. This one has {count, number}, so it can’t be saved until it’s shorter.",
  "writer.slides.points": "Points",
  "writer.slides.point": "Point {n, number}",
  "writer.slides.addPoint": "Add a point",
  "writer.slides.pointsLimit": "A slide can hold up to {max, number} points.",
  "writer.slides.notes": "Speaker notes",
  "writer.slides.notesTooLong":
    "Speaker notes can be up to {max, number} characters. These have {count, number}, so they can’t be saved until they’re shorter.",
  "writer.slides.removeDiagram": "Remove diagram",
  "writer.slides.diagramRemoved": "Diagram removed",
  "writer.slides.ask.part": "This slide: “{start}”",
  "writer.slides.ask.partUntitled": "This slide (slide {n, number})",
  "writer.slides.ask.whole": "All the slides",
};

export type SlidesMessageId = keyof typeof en;

const ar: Record<SlidesMessageId, string> = {
  "writer.slides.outline": "الشرائح",
  "writer.slides.add": "أضف شريحة",
  "writer.slides.limit":
    "يمكن أن تضم الشرائح {max, plural, one {شريحة واحدة} two {شريحتان} few {# شرائح} many {# شريحة} other {# شريحة}} على الأكثر.",
  "writer.slides.untitled": "شريحة بلا عنوان",
  "writer.slides.menu": "المزيد للشريحة {n, number}",
  "writer.slides.moveUp": "انقلها لأعلى",
  "writer.slides.moveDown": "انقلها لأسفل",
  "writer.slides.delete": "احذف الشريحة",
  "writer.slides.deleted": "حُذفت الشريحة {n, number}",
  "writer.slides.undoLater": "أغلق الاقتراح أو السجلّ أولًا، ثم استخدم التراجع.",
  "writer.slides.position": "الشريحة {n, number} من {total, number}",
  "writer.slides.title": "عنوان الشريحة",
  "writer.slides.titleTooLong":
    "يمكن أن يصل عنوان الشريحة إلى {max, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}. في هذا العنوان {count, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}، فلن يُحفظ حتى يصبح أقصر.",
  "writer.slides.points": "النقاط",
  "writer.slides.point": "النقطة {n, number}",
  "writer.slides.addPoint": "أضف نقطة",
  "writer.slides.pointsLimit":
    "يمكن أن تضم الشريحة {max, plural, one {نقطة واحدة} two {نقطتان} few {# نقاط} many {# نقطة} other {# نقطة}} على الأكثر.",
  "writer.slides.notes": "ملاحظات المتحدث",
  "writer.slides.notesTooLong":
    "يمكن أن تصل ملاحظات المتحدث إلى {max, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}. في هذه الملاحظات {count, plural, one {حرف واحد} two {حرفان} few {# أحرف} many {# حرفًا} other {# حرف}}، فلن تُحفظ حتى تصبح أقصر.",
  "writer.slides.removeDiagram": "أزل المخطط",
  "writer.slides.diagramRemoved": "أُزيل المخطط",
  "writer.slides.ask.part": "هذه الشريحة: «{start}»",
  "writer.slides.ask.partUntitled": "هذه الشريحة (الشريحة {n, number})",
  "writer.slides.ask.whole": "الشرائح كلها",
};

export const SLIDES_MESSAGES = { en, ar };
