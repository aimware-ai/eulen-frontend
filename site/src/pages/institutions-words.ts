import type { InstitutionsWords } from "../components/institutions/Institutions";
import type { SiteLocale } from "../locales";

/*
 * Institutions' words (docs/design/49-site-institutions.md §2): approved by the founders on 2026-12-26,
 * from their answers of 2026-12-21. The makers speak, in their "we", to a university's or college's
 * administrator. Every answer is what eulen-backend does, or what the founders decided: no volume
 * percentages (Q5: given in conversation), one address (Q6), no prices on the page, and nothing of
 * what an administrator sees of each student beyond "not their work" (38-site-structure.md §5). Plan
 * names stay in Latin script in Arabic.
 */

export const INSTITUTIONS_WORDS: Record<SiteLocale, InstitutionsWords> = {
  en: {
    heading: "Eulen for your university's students",
    lead: {
      before:
        "Give every student a year of Eulen. You choose the plan and the number of seats, and ",
      marked: "we give you a key for each student",
      after: ".",
    },
    contact: "Write to us",
    how: "How it works",
    seat: {
      heading: "What a seat is",
      text: "A seat is a year of Plus, Pro or Max for one student: the plan they'd have if they chose it themselves.",
      plans: ["Plus", "Pro", "Max"],
      terms:
        "Seats start at 50. The more you take, the less each one costs: we'll give you the terms for your numbers.",
      compare: "What each plan includes",
    },
    steps: {
      heading: "From agreement to your students using Eulen",
      items: [
        {
          title: "We agree your seats",
          text: "You tell us the plan and how many students. We agree the price, the dates and how you'll pay.",
        },
        {
          title: "We send your keys",
          text: "One key for each seat, sent to you once. Keep the list safe: we can't show it again.",
        },
        {
          title: "Students activate their seats",
          text: "Each student opens their key's link, or enters the key when they sign up.",
        },
        {
          title: "You follow how seats are used",
          text: "Your institution's page in Eulen shows which seats are taken and how much they're used.",
        },
      ],
    },
    students: {
      heading: "For your students",
      items: [
        {
          title: "The same Eulen as everyone",
          text: "A seat is a full Plus, Pro or Max plan. Nothing is held back because an institution pays for it.",
        },
        {
          title: "Their work stays theirs",
          text: "What students ask, upload and write stays theirs, and isn't shared with you.",
          link: "Privacy and security",
        },
      ],
    },
    questions: {
      heading: "Questions institutions ask",
      items: [
        {
          question: "What happens if we don't renew?",
          answer:
            "Each student is told a week before the term ends. Their plan then pauses, with nothing lost, and picks up again as soon as you renew.",
        },
        {
          question: "Can we add seats during the year?",
          answer:
            "Yes. Write to us and we'll send you new keys. Added seats end on the same date as the rest.",
        },
        {
          question: "What happens when a student leaves?",
          answer:
            "Their seat stays theirs until the term ends. A seat can't be passed on to another student.",
        },
        {
          question: "How do we pay, and get an invoice?",
          answer: "How you pay, and the invoice you need, are agreed when we talk.",
        },
        {
          question: "Can we have the list of students as a file?",
          answer:
            "Yes. Your institution's page lets you download it as a spreadsheet file, Arabic included.",
        },
      ],
    },
    write: {
      heading: "Write to us",
      text: "Tell us your institution, about how many students, and the plan you have in mind. We'll reply with the terms for your numbers.",
      address: "institutions@eulen.ai",
    },
  },
  ar: {
    heading: "Eulen لطلاب جامعتك",
    lead: {
      before: "امنح كل طالب سنة مع Eulen. تختار أنت الخطة وعدد المقاعد، ",
      marked: "ونعطيك مفتاحًا لكل طالب",
      after: ".",
    },
    contact: "راسلنا",
    how: "كيف يعمل",
    seat: {
      heading: "ما المقعد؟",
      text: "المقعد سنة من Plus أو Pro أو Max لطالب واحد: الخطة نفسها التي كان سيختارها لنفسه.",
      plans: ["Plus", "Pro", "Max"],
      terms:
        "تبدأ المقاعد من ٥٠ مقعدًا. وكلما زاد عددها قلّت كلفة المقعد الواحد: نعطيك الشروط التي تناسب أعدادك.",
      compare: "ما تشمله كل خطة",
    },
    steps: {
      heading: "من الاتفاق إلى استخدام طلابك لـ Eulen",
      items: [
        {
          title: "نتفق على مقاعدك",
          text: "تخبرنا بالخطة وعدد الطلاب، ونتفق على السعر والمواعيد وطريقة الدفع.",
        },
        {
          title: "نرسل إليك المفاتيح",
          text: "مفتاح لكل مقعد، يُرسل إليك مرة واحدة. احتفظ بالقائمة في مكان آمن، فلا يمكننا عرضها مرة أخرى.",
        },
        {
          title: "يفعّل الطلاب مقاعدهم",
          text: "يفتح كل طالب رابط مفتاحه، أو يُدخل المفتاح حين ينشئ حسابه.",
        },
        {
          title: "تتابع استخدام المقاعد",
          text: "تعرض صفحة مؤسستك في Eulen المقاعد المستخدمة ومقدار استخدامها.",
        },
      ],
    },
    students: {
      heading: "من أجل طلابك",
      items: [
        {
          title: "Eulen نفسه للجميع",
          text: "المقعد خطة Plus أو Pro أو Max كاملة، لا ينقص منها شيء لأن مؤسسة تدفع ثمنها.",
        },
        {
          title: "عملهم يبقى لهم",
          text: "ما يسأله الطلاب ويرفعونه ويكتبونه يبقى لهم، ولا يُعرض عليك.",
          link: "الخصوصية والأمان",
        },
      ],
    },
    questions: {
      heading: "أسئلة تطرحها المؤسسات",
      items: [
        {
          question: "ماذا يحدث إن لم نجدّد؟",
          answer:
            "يُبلَّغ كل طالب قبل انتهاء المدة بأسبوع. ثم تتوقف خطته مؤقتًا دون أن يضيع شيء، وتعود حالما تجدّدون.",
        },
        {
          question: "هل يمكننا إضافة مقاعد خلال السنة؟",
          answer:
            "نعم. راسلنا ونرسل إليك مفاتيح جديدة. وتنتهي المقاعد المضافة في الموعد نفسه مع بقية المقاعد.",
        },
        {
          question: "ماذا يحدث حين يغادر طالب؟",
          answer: "يبقى مقعده له حتى نهاية المدة، ولا يمكن نقل المقعد إلى طالب آخر.",
        },
        {
          question: "كيف ندفع، وكيف نحصل على فاتورة؟",
          answer: "نتفق معكم على طريقة الدفع والفاتورة التي تحتاجونها حين نتحدث.",
        },
        {
          question: "هل يمكننا الحصول على قائمة الطلاب في ملف؟",
          answer: "نعم. تتيح لك صفحة مؤسستك تنزيلها في ملف جدول بيانات، بالعربية أيضًا.",
        },
      ],
    },
    write: {
      heading: "راسلنا",
      text: "أخبرنا باسم مؤسستك، وبعدد الطلاب تقريبًا، وبالخطة التي تفكر فيها، ونرد عليك بالشروط التي تناسب أعدادك.",
      address: "institutions@eulen.ai",
    },
  },
};
