import type { AboutWords } from "../components/about/About";
import type { SiteLocale } from "../locales";

/*
 * About's words (docs/design/48-site-about.md §2): approved by the founders on 2026-12-26, from
 * what they told on 2026-12-21. Eulen speaks in its own first person (38-site-structure.md Q3) up to "Who makes
 * Eulen", where the makers speak in theirs. Nothing names a region (CLAUDE.md §6.2) or says how answers
 * are produced (§6.1); each principle is one the product already keeps (41-site-bridge-and-page.md §2).
 * Names in Latin script stay Latin in Arabic; each is one run, which the bidirectional algorithm places
 * on its own in the Arabic line.
 */

export const ABOUT_WORDS: Record<SiteLocale, AboutWords> = {
  en: {
    heading: { before: "Hi, I'm ", marked: "Eulen", after: "." },
    story: [
      "There's no shortage of AI that can answer a question. What was missing was one made for studying: for a course, a paper or a piece of research.",
      "Students, teachers and researchers kept running into the same things: sources scattered everywhere, answers that could have been about anything, and help that stopped short of the depth their work needs. For anyone studying in Arabic, it was harder still.",
      {
        before: "So I was made to be ",
        marked: "someone you study with",
        after:
          ", closer to a friend than a tool. I have a name, a face and a character of my own. I bring you the sources behind what I say, whether you're revising for an exam, writing a paper or deep in research.",
      },
      "What I'd like is for everyone who learns or researches to have someone to study with, in their own language, and to be able to trust it, because I show you where what I tell you comes from.",
    ],
    name: {
      heading: "Why an owl?",
      line: { before: "My name, Eulen, is German for ", marked: "owls", after: "." },
      text: "The owl stands for wisdom, knowledge and insight. My blue is for trust, calm, openness and honesty.",
    },
    principles: {
      heading: "What I keep to",
      items: [
        {
          title: "I show my work",
          text: "Every claim comes with its source, and a citation opens the exact passage it came from.",
        },
        {
          title: "I say when I'm not sure",
          text: "When your material doesn't cover something, I tell you, and say where my answer comes from instead. I'd rather say so than guess.",
        },
        {
          title: "I draft with you, never for you",
          text: "I explain, give you notes and suggest changes. Nothing goes into your writing until you accept it, so the work stays yours.",
        },
      ],
    },
    makers: {
      heading: "Who makes Eulen",
      text: "We're Aimware Labs, and we build Eulen ourselves.",
      founders: [
        {
          name: "Mohammed Taqatqa",
          role: "Co-founder and CEO of Aimware Labs. Founder and developer of Eulen.",
        },
        {
          name: "Bilal Nassar",
          role: "Co-founder and CTO of Aimware Labs. Founder and developer of Eulen.",
        },
      ],
    },
    contact: {
      heading: "How to reach us",
      rows: [
        { label: "Students", address: "support@eulen.ai" },
        { label: "Institutions", address: "institutions@eulen.ai" },
        { label: "Anything else", address: "hello@eulen.ai" },
      ],
    },
  },
  ar: {
    heading: { before: "مرحبًا، أنا ", marked: "Eulen", after: "." },
    story: [
      "لا ينقص العالمَ ذكاءٌ اصطناعي يجيب عن الأسئلة. ما كان ينقصه ذكاءٌ صُنع للدراسة: لمقرر، أو بحث، أو ورقة علمية.",
      "كان الطلاب والمعلمون والباحثون يصطدمون بالأمور نفسها: مصادر متفرقة في كل مكان، وإجابات كان يمكن أن تكون عن أي شيء، ومساعدة تقف دون العمق الذي يحتاجه عملهم. ومن يدرس بالعربية كان الأمر عليه أصعب.",
      {
        before: "لذلك صُنعت لأكون ",
        marked: "من تذاكر معه",
        after:
          "، أقرب إلى صديق منه إلى أداة. لي اسم ووجه وشخصية خاصة بي. أضع بين يديك المصادر التي يستند إليها كلامي، سواء كنت تراجع لامتحان، أو تكتب بحثًا، أو منغمسًا في دراسة معمّقة.",
      },
      "ما أتمناه أن يجد كل من يتعلم أو يبحث من يذاكر معه، بلغته، وأن يستطيع أن يثق به، لأنني أُريك من أين جاء كل ما أقوله لك.",
    ],
    name: {
      heading: "لماذا البومة؟",
      line: { before: "اسمي Eulen، ويعني بالألمانية ", marked: "«البوم»", after: "." },
      text: "ترمز البومة إلى الحكمة والمعرفة والبصيرة، ويرمز لوني الأزرق إلى الثقة والهدوء والانفتاح والصدق.",
    },
    principles: {
      heading: "ما ألتزم به",
      items: [
        {
          title: "أُريك مصادري",
          text: "لكل معلومة مصدرها، ويفتح كل استشهاد الفقرة نفسها التي جاء منها.",
        },
        {
          title: "أقول لك حين لا أكون متأكدًا",
          text: "حين لا تغطي موادك أمرًا ما، أخبرك بذلك، وأقول لك من أين جاءت إجابتي بدلًا منها. أن أصارحك أحبّ إليّ من أن أخمّن.",
        },
        {
          title: "أصوغ معك، لا عنك",
          text: "أشرح لك، وأعطيك ملاحظات، وأقترح تعديلات، ولا يدخل شيء منها في كتابتك حتى تقبله، فيبقى العمل عملك.",
        },
      ],
    },
    makers: {
      heading: "من يصنع Eulen",
      text: "نحن Aimware Labs، ونبني Eulen بأنفسنا.",
      founders: [
        {
          name: "محمد طقاطقة",
          role: "شريك مؤسس والرئيس التنفيذي لـ Aimware Labs، ومؤسس Eulen ومطوّره.",
        },
        {
          name: "بلال نصار",
          role: "شريك مؤسس والرئيس التقني لـ Aimware Labs، ومؤسس Eulen ومطوّره.",
        },
      ],
    },
    contact: {
      heading: "كيف تتواصل معنا",
      rows: [
        { label: "الطلاب", address: "support@eulen.ai" },
        { label: "المؤسسات", address: "institutions@eulen.ai" },
        { label: "أي أمر آخر", address: "hello@eulen.ai" },
      ],
    },
  },
};
