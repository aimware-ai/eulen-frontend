import type { SiteLocale } from "../../locales";
import type { CitedExchange, DraftChange } from "../home/content";

/*
 * What Product's demonstrations hold (docs/design/52-site-product.md §4): a moment of real use for each
 * part of Eulen, written for each language rather than translated, as Home's and the Moments' are. The
 * sources are the student's own material, described, never a real work quoted with words it does not
 * contain; the names are classmates', invented, and no one's in particular.
 */

export interface ReaderPage {
  title: string;
  page: number;
  /** The paragraph around the selection, and the words the student has selected. */
  before: string;
  selected: string;
  after: string;
}

export interface SessionCard {
  set: string;
  prompt: string;
  answer: string;
  /** The reading the session goes back to afterwards. */
  reading: { title: string; page: number };
}

export interface CourseView {
  name: string;
  topics: readonly string[];
  exam: { title: string; days: number; due: number };
}

export interface DashboardView {
  due: number;
  courses: readonly { name: string; due: number }[];
  streak: number;
}

export interface TaskView {
  kind: "recurring_monitoring" | "deadline_prep" | "parallel_research";
  title: string;
  /** When it runs, said as the app says it: the message, and the hour and minute in the page's own format. */
  when:
    | { id: "tasks.when.daily"; at: readonly [number, number] }
    | { id: "tasks.when.weekly"; days: string; at: readonly [number, number] }
    | { id: "tasks.when.now" };
  status: "active" | "completed";
}

export interface GroupView {
  name: string;
  members: readonly string[];
  threads: readonly { title: string; by: string; date: string }[];
  set: { title: string; by: string; date: string };
}

export interface ProductContent {
  chat: CitedExchange;
  reader: ReaderPage;
  draft: DraftChange;
  session: SessionCard;
  course: CourseView;
  dashboard: DashboardView;
  tasks: readonly TaskView[];
  group: GroupView;
}

export const PRODUCT_CONTENT: Record<SiteLocale, ProductContent> = {
  en: {
    chat: {
      question: "Why does a price ceiling cause a shortage?",
      title: "Microeconomics – Lecture 5",
      page: 23,
      quote:
        "A ceiling set below the equilibrium price raises the quantity demanded and lowers the quantity supplied.",
      answer:
        "Because it holds the price below the point where buyers and sellers would meet [1]. At that lower price more people want to buy and fewer want to sell, and the gap between the two is the shortage.",
    },
    reader: {
      title: "History of Science – Week 3 reading",
      page: 41,
      before:
        "Most science, Kuhn argues, is normal science: work inside a shared framework that decides which questions are worth asking. ",
      selected: "A crisis begins when anomalies pile up that the framework cannot absorb.",
      after: " Only then do scientists seriously weigh a rival framework.",
    },
    draft: {
      instruction: "Make my thesis clearer",
      kept: "Summers in cities are getting hotter, and the hottest streets are often the ones with the fewest trees.",
      removed:
        "In this essay I am going to try to look at the question of whether or not planting more trees might possibly help with this.",
      added: "This essay argues that street trees are among the cheapest ways to cool a city.",
    },
    session: {
      set: "Cell Biology – Lecture 9",
      prompt: "What does the inner membrane of a mitochondrion fold into, and why?",
      answer: "Cristae. The folds give it more surface for the reactions that make ATP.",
      reading: { title: "Cell Biology – Chapter 4", page: 112 },
    },
    course: {
      name: "Intermediate Microeconomics",
      topics: ["Consumer choice", "Market structures", "Price controls"],
      exam: { title: "Midterm", days: 9, due: 14 },
    },
    dashboard: {
      due: 18,
      courses: [
        { name: "Cell Biology", due: 9 },
        { name: "Intermediate Microeconomics", due: 6 },
        { name: "History of Science", due: 3 },
      ],
      streak: 6,
    },
    tasks: [
      {
        kind: "recurring_monitoring",
        title: "The Microeconomics course page",
        when: { id: "tasks.when.daily", at: [8, 0] },
        status: "active",
      },
      {
        kind: "deadline_prep",
        title: "Midterm, Intermediate Microeconomics",
        when: { id: "tasks.when.weekly", days: "Monday and Thursday", at: [18, 0] },
        status: "active",
      },
      {
        kind: "parallel_research",
        title: "How do rent controls affect the supply of housing?",
        when: { id: "tasks.when.now" },
        status: "completed",
      },
    ],
    group: {
      name: "Micro study group",
      members: ["Lina Farah", "Omar Haddad", "Sara Ito", "Daniel Mensah"],
      threads: [
        { title: "Price floors, worked through", by: "Lina", date: "Monday" },
        { title: "Which graphs will be on the midterm?", by: "Omar", date: "Tuesday" },
      ],
      set: { title: "Market structures, key terms", by: "Sara", date: "Wednesday" },
    },
  },
  ar: {
    chat: {
      question: "لماذا يؤدي تحديد سقف للسعر إلى نقص في السلعة؟",
      title: "الاقتصاد الجزئي - المحاضرة الخامسة",
      page: 23,
      quote: "السقف الذي يُحدَّد دون سعر التوازن يرفع الكمية المطلوبة ويخفض الكمية المعروضة.",
      answer:
        "لأنه يُبقي السعر دون النقطة التي يلتقي عندها المشترون والبائعون [1]. فعند هذا السعر الأدنى يريد الشراءَ عددٌ أكبر ويريد البيعَ عددٌ أقل، والفرق بين الكميتين هو النقص.",
    },
    reader: {
      title: "تاريخ العلم - قراءة الأسبوع الثالث",
      page: 41,
      before:
        "يرى كون أن معظم العلم «علم قياسي»: عمل داخل إطار مشترك يحدد الأسئلة الجديرة بالطرح. ",
      selected: "وتبدأ الأزمة حين تتراكم شواذّ لا يستطيع الإطار استيعابها.",
      after: " عندها فقط ينظر العلماء جديًّا في إطار منافس.",
    },
    draft: {
      instruction: "اجعل أطروحتي أوضح",
      kept: "يزداد الصيف حرًّا في المدن، وأشدّ الشوارع حرارةً كثيرًا ما تكون أقلّها أشجارًا.",
      removed:
        "في هذا المقال سأحاول أن أنظر في مسألة ما إذا كانت زراعة مزيد من الأشجار قد تساعد ربما في ذلك.",
      added: "يرى هذا المقال أن أشجار الشوارع من أرخص السبل لتبريد المدينة.",
    },
    session: {
      set: "بيولوجيا الخلية - المحاضرة التاسعة",
      prompt: "إلامَ يتطوّى الغشاء الداخلي للميتوكوندريا، ولماذا؟",
      answer: "إلى أعراف. تمنحه الطيّات مساحة أكبر للتفاعلات التي تنتج الطاقة في الخلية.",
      reading: { title: "بيولوجيا الخلية - الفصل الرابع", page: 112 },
    },
    course: {
      name: "الاقتصاد الجزئي المتوسط",
      topics: ["اختيار المستهلك", "هياكل السوق", "التحكم في الأسعار"],
      exam: { title: "الامتحان النصفي", days: 9, due: 14 },
    },
    dashboard: {
      due: 18,
      courses: [
        { name: "بيولوجيا الخلية", due: 9 },
        { name: "الاقتصاد الجزئي المتوسط", due: 6 },
        { name: "تاريخ العلم", due: 3 },
      ],
      streak: 6,
    },
    tasks: [
      {
        kind: "recurring_monitoring",
        title: "صفحة مقرر الاقتصاد الجزئي",
        when: { id: "tasks.when.daily", at: [8, 0] },
        status: "active",
      },
      {
        kind: "deadline_prep",
        title: "الامتحان النصفي، الاقتصاد الجزئي المتوسط",
        when: { id: "tasks.when.weekly", days: "الاثنين والخميس", at: [18, 0] },
        status: "active",
      },
      {
        kind: "parallel_research",
        title: "كيف يؤثر تحديد الإيجارات في المعروض من المساكن؟",
        when: { id: "tasks.when.now" },
        status: "completed",
      },
    ],
    group: {
      name: "مجموعة مذاكرة الاقتصاد الجزئي",
      members: ["لينا فرح", "عمر حداد", "سارة إيتو", "يوسف منصور"],
      threads: [
        { title: "الحد الأدنى للأسعار، خطوة بخطوة", by: "لينا", date: "الاثنين" },
        { title: "أي الرسوم البيانية ستأتي في الامتحان النصفي؟", by: "عمر", date: "الثلاثاء" },
      ],
      set: { title: "هياكل السوق، مصطلحات أساسية", by: "سارة", date: "الأربعاء" },
    },
  },
};
