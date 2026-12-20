import agriculturalEconomics from "../../assets/courses/agricultural-economics.webp";
import economics201 from "../../assets/courses/economics-201.webp";
import humanGeography from "../../assets/courses/human-geography.webp";
import politicalScience110 from "../../assets/courses/political-science-110.webp";
import type { SiteLocale } from "../../locales";

/*
 * What the Moments' windows hold (docs/design/40-site-moments.md §3), written separately for each
 * language, not translated: simulations of real use, the facts in them accurate. The sources are the
 * student's own material, described, never a real work quoted with words it does not contain; the
 * Muqaddimah line is Ibn Khaldun's own.
 */

interface LibraryResult {
  title: string;
  course: string;
  /** The course's cover, portrait 3:4. */
  cover: string;
  before: string;
  match: string;
  after: string;
}

export interface MomentContent {
  exam: { set: string; prompt: string; answer: string };
  passage: {
    title: string;
    page: number;
    quote: string;
    /** The words in the quote a student underlines: its point (scroll-path/notes.ts). */
    marked: string;
    answer: string;
  };
  assignment: { question: string; file: string; answer: string };
  courses: { query: string; count: string; results: readonly LibraryResult[] };
}

export const MOMENT_CONTENT: Record<SiteLocale, MomentContent> = {
  en: {
    exam: {
      set: "Thermodynamics – Lecture 7",
      prompt: "What does the second law say about the entropy of an isolated system?",
      answer:
        "It never decreases: ΔS ≥ 0. It stays constant only if every process inside is reversible.",
    },
    passage: {
      title: "Sociology 101 – Course reader",
      page: 144,
      quote:
        "When the old limits no longer hold and new ones are not yet fixed, aspirations become boundless.",
      marked: "aspirations become boundless",
      answer:
        "Durkheim means that rules about *what's enough* keep our hopes in proportion. When a crash or a boom breaks those rules, hopes have nothing to measure themselves against, and people feel unmoored. That feeling is **anomie** [1].",
    },
    assignment: {
      question: "Be honest: does my discussion section hold together?",
      file: "Enzyme kinetics – lab report draft.docx",
      answer:
        "Mostly, yes. Three things would make it stronger:\n\n- **Lead with your result.** Your Km only appears in the third paragraph; open with it.\n- **Compare before you explain.** Set your values beside a published one before discussing error.\n- **Name one fix.** You list four sources of error; say which mattered most and what you'd change.\n\nThe writing is yours and it reads clearly. This is about order, not voice.",
    },
    courses: {
      query: "climate policy",
      count: "3 matches in 2 courses",
      results: [
        {
          title: "Externalities and market failure",
          course: "Economics 201",
          cover: economics201,
          before: "…why a carbon tax corrects the cost of ",
          match: "climate policy",
          after: " leaves out…",
        },
        {
          title: "Collective action problems",
          course: "Political Science 110",
          cover: politicalScience110,
          before: "…each state bears the cost; ",
          match: "climate policy",
          after: " depends on trust…",
        },
        {
          title: "Week 9 notes",
          course: "Political Science 110",
          cover: politicalScience110,
          before: "…pledge and review: how ",
          match: "climate policy",
          after: " agreements stay voluntary…",
        },
      ],
    },
  },
  ar: {
    exam: {
      set: "الكيمياء العضوية - المحاضرة ٥",
      prompt: "لماذا تفضّل الهاليدات الثالثية آلية SN1 على SN2؟",
      answer:
        "لأن الكاتيون الكربوني الثالثي أكثر استقرارًا، ولأن الإعاقة الفراغية حول الكربون الثالثي تمنع هجوم النيوكليوفيل من الخلف.",
    },
    passage: {
      title: "مقدمة ابن خلدون - مختارات المقرر",
      page: 53,
      quote: "العصبية إنما تكون من الالتحام بالنسب أو ما في معناه.",
      marked: "الالتحام بالنسب",
      answer:
        "يقصد ابن خلدون أن ما يجعل الجماعة تتماسك هو شعور أفرادها بأنهم «أهل»، سواء جمعهم نسب حقيقي أو روابط تقوم مقامه كالحلف والعيش المشترك [1]. هذه الرابطة هي **العصبية**.",
    },
    assignment: {
      question: "كن صريحًا: هل قسم التحليل في تقريري متماسك؟",
      file: "التضخم وأسعار الفائدة - مسودة.docx",
      answer:
        "في معظمه نعم. ثلاثة أمور تجعله أقوى:\n\n- **ابدأ بالنتيجة.** النمط الرئيسي لا يظهر إلا في الفقرة الثالثة؛ قدّمه أولًا.\n- **قارن قبل أن تفسّر.** ضع نتيجتك إلى جانب ما تتوقعه النظرية قبل الحديث عن الأسباب.\n- **سمِّ قيدًا واحدًا بوضوح.** ذكرت أربعة قيود؛ قل أيّها الأهم وما الذي ستغيّره.\n\nالكتابة كتابتك وهي واضحة، والملاحظات عن الترتيب لا عن الأسلوب.",
    },
    courses: {
      query: "الأمن الغذائي",
      count: "٣ نتائج في مقررين",
      results: [
        {
          title: "توزيع الغذاء في العالم",
          course: "الجغرافيا البشرية",
          cover: humanGeography,
          before: "…المشكلة في الوصول لا في الإنتاج، ومفهوم ",
          match: "الأمن الغذائي",
          after: " يبدأ من هنا…",
        },
        {
          title: "أسواق الحبوب وتقلّب الأسعار",
          course: "الاقتصاد الزراعي",
          cover: agriculturalEconomics,
          before: "…ارتفاع الأسعار يهدد ",
          match: "الأمن الغذائي",
          after: " للأسر الفقيرة…",
        },
        {
          title: "ملاحظات الأسبوع التاسع",
          course: "الاقتصاد الزراعي",
          cover: agriculturalEconomics,
          before: "…الري ورفع الإنتاجية بوصفهما طريقًا إلى ",
          match: "الأمن الغذائي",
          after: "…",
        },
      ],
    },
  },
};
