/**
 * The Research trail's words (components/ResearchTrail.md), in English and Arabic. Kept beside the
 * component rather than in the app's catalog, so they load with it, on demand, and never with the
 * first page (FRONTEND_TECH_STACK.md §8.1 D); `TrailI18n` merges them over the app's at run time.
 *
 * What a step names is the student's own work (the plan's sub-questions, a search's words, a source's
 * title): never how Eulen does it (CLAUDE.md §6 item 1). Nothing here counts toward a total the backend
 * does not give, or calls a look finished before it is (§4.2, goal gradient).
 */
const en = {
  "trail.planning": "Planning the research",
  "trail.researching": "Looking into {count, plural, one {# question} other {# questions}}",
  "trail.researchingWhole": "Researching your question",
  "trail.writing": "Writing the report",
  "trail.done": "Finished",
  "trail.stopped": "Stopped",
  "trail.reconnecting": "Reconnecting. The research goes on meanwhile.",
  "trail.watching": "The report will appear here when it’s ready.",
  "trail.steps": "Research steps",
  "trail.show": "Show the research steps",
  "trail.hide": "Hide the research steps",
  "trail.summary":
    "{planned, select, yes {Looked into {questions, plural, one {# question} other {# questions}}} other {Looked into your question}}, {sources, plural, =0 {no sources read} one {read # source} other {read # sources}}.",
  "trail.unkept": "The steps of this research weren’t kept.",
  "trail.whole": "Your question as a whole",
  "trail.part": "Another part of your question",
  "trail.q.waiting": "Up next",
  "trail.q.searching": "Searching for “{query}”",
  "trail.q.reading": "Reading what it found",
  "trail.q.supported": "Found sources that support this.",
  "trail.q.open": "Nothing solid yet. It may be looked at again.",
  "trail.q.unresolved": "No solid support found. The report will say so.",
  "trail.q.settled": "Looked into.",
  "trail.state.waiting": "Up next.",
  "trail.state.working": "Working on it.",
  "trail.state.supported": "Supported.",
  "trail.state.open": "Still open.",
  "trail.state.unresolved": "No support found.",
  "trail.state.settled": "Looked into.",
  "trail.sources": "{count, plural, one {# source} other {# sources}}<hidden>, for {part}</hidden>",
  "trail.sources.list": "Sources read for this",
  "trail.announce.supported": "Found support: {question}",
  "trail.announce.open": "Nothing solid yet: {question}",
  "trail.announce.unresolved": "No solid support found: {question}",
  "trail.announce.settled": "Looked into: {question}",
  "trail.announce.many":
    "{count, plural, one {Looked into # part} other {Looked into # parts}}: {parts}",
} as const;

export type TrailMessageId = keyof typeof en;

const ar: Record<TrailMessageId, string> = {
  "trail.planning": "التخطيط للبحث",
  "trail.researching":
    "{count, plural, zero {البحث في سؤالك} one {البحث في سؤال واحد} two {البحث في سؤالين} few {البحث في # أسئلة} many {البحث في # سؤالًا} other {البحث في # سؤال}}",
  "trail.researchingWhole": "البحث في سؤالك",
  "trail.writing": "كتابة التقرير",
  "trail.done": "اكتمل",
  "trail.stopped": "توقّف",
  "trail.reconnecting": "جارٍ إعادة الاتصال. يستمر البحث في هذه الأثناء.",
  "trail.watching": "سيظهر التقرير هنا عندما يجهز.",
  "trail.steps": "خطوات البحث",
  "trail.show": "إظهار خطوات البحث",
  "trail.hide": "إخفاء خطوات البحث",
  "trail.summary":
    "{planned, select, yes {تناول البحث {questions, plural, zero {سؤالك} one {سؤالًا واحدًا} two {سؤالين} few {# أسئلة} many {# سؤالًا} other {# سؤال}}} other {تناول البحث سؤالك}}، {sources, plural, =0 {ولم يُقرأ أي مصدر} one {وقُرئ مصدر واحد} two {وقُرئ مصدران} few {وقُرئت # مصادر} many {وقُرئ # مصدرًا} other {وقُرئ # مصدر}}.",
  "trail.unkept": "لم تُحفظ خطوات هذا البحث.",
  "trail.whole": "سؤالك كاملًا",
  "trail.part": "جزء آخر من سؤالك",
  "trail.q.waiting": "التالي",
  "trail.q.searching": "البحث عن {query}",
  "trail.q.reading": "قراءة ما وُجد",
  "trail.q.supported": "وُجدت مصادر تدعم هذا.",
  "trail.q.open": "لا شيء مؤكد بعد. قد يُبحث فيه مرة أخرى.",
  "trail.q.unresolved": "لم يُعثر على ما يدعمه بوضوح، وسيذكر التقرير ذلك.",
  "trail.q.settled": "تم البحث فيه.",
  "trail.state.waiting": "التالي.",
  "trail.state.working": "قيد العمل.",
  "trail.state.supported": "مدعوم.",
  "trail.state.open": "ما زال مفتوحًا.",
  "trail.state.unresolved": "لم يُعثر على دعم.",
  "trail.state.settled": "تم البحث فيه.",
  "trail.sources":
    "{count, plural, zero {لا مصادر} one {مصدر واحد} two {مصدران} few {# مصادر} many {# مصدرًا} other {# مصدر}}<hidden>، عن {part}</hidden>",
  "trail.sources.list": "المصادر التي قُرئت لهذا",
  "trail.announce.supported": "وُجد دعم: {question}",
  "trail.announce.open": "لا شيء مؤكد بعد: {question}",
  "trail.announce.unresolved": "لم يُعثر على دعم: {question}",
  "trail.announce.settled": "تم البحث في: {question}",
  "trail.announce.many":
    "{count, plural, zero {تم البحث في # جزء} one {تم البحث في جزء واحد} two {تم البحث في جزأين} few {تم البحث في # أجزاء} many {تم البحث في # جزءًا} other {تم البحث في # جزء}}: {parts}",
};

export const TRAIL_MESSAGES = { en, ar } as const;
