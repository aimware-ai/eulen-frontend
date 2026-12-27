import type { SiteLocale } from "../locales";
import type { ProductWords } from "../components/product/Product";

/*
 * Product's words (docs/design/52-site-product.md), approved by the founders on 2026-12-26, in Eulen's
 * voice (38-site-structure.md Q3). Each chapter's purpose is the line the header's Product panel gives it
 * (header-words.ts). Only what a student can use in the app today is described, as the app says it; no
 * number appears that isn't a plan's, and bilingual support is never offered as a reason to choose
 * (CLAUDE.md §5).
 */

export const PRODUCT_WORDS: Record<SiteLocale, ProductWords> = {
  en: {
    heading: { before: "Everything I can do ", marked: "for you", after: ", part by part" },
    lead: "All of it is in the app today. Each part says which plans include it, so you know what you get before you choose.",
    start: "Start free",
    plans: "See plans",
    onThisPage: "On this page",
    chapters: {
      chat: {
        name: "Chat",
        purpose: "Ask anything, and check the sources behind each answer.",
        lead: "Ask the way you’d ask a friend who has read everything you have. When I answer from your files, each claim opens the page it came from.",
        specifics: [
          {
            id: "sources",
            title: "Every claim, with its page",
            text: "A citation opens your own file at the passage it came from. Where your material stops, I say so, and say what I’m adding.",
          },
          {
            id: "thinking",
            title: "As much thought as the question needs",
            text: "Choose how long I think before I answer, from a quick reply to Deepest, my most careful.",
            note: "Deepest",
          },
          {
            id: "research",
            title: "Deep research",
            text: "Give me a big question and I’ll search widely, read what I find and write it up as a report with every source listed. You can follow each step as I go.",
            note: "Deep research",
          },
          {
            id: "council",
            title: "Council",
            text: "For a hard question, four perspectives each give a view and review one another’s. Then I write the answer from what holds up.",
            note: "Council",
          },
        ],
      },
      library: {
        name: "Library and Reader",
        purpose: "Your course files in one place, read with me beside you.",
        lead: "Bring your slides, readings, papers and lecture recordings. Open any of them to read, and ask about a line without leaving the page.",
        specifics: [
          {
            id: "ask",
            title: "Ask about any line",
            text: "Select a passage to ask about it, have it explained simply, pick out its key ideas or turn it into a card.",
          },
          {
            id: "recordings",
            title: "Recordings, with what was said",
            text: "A lecture recording plays beside its transcript, and an answer that cites it starts at the moment it was said.",
          },
          {
            id: "references",
            title: "Your references, formatted",
            text: "Add a paper by its DOI or link, or import a BibTeX, RIS or EndNote file. Copy any citation in APA, MLA, Chicago, Turabian, IEEE or Harvard.",
          },
          {
            id: "place",
            title: "Back where you stopped",
            text: "Each file opens on the page you left it, on whichever device you pick up.",
          },
        ],
      },
      writer: {
        name: "Writer",
        purpose: "Write essays and reports. Nothing changes until you accept it.",
        lead: "Write in documents, spreadsheets and slides. Ask me for a change and I’ll suggest it, marked, and it waits until you accept or discard it.",
        specifics: [
          {
            id: "decide",
            title: "You decide every change",
            text: "Each suggestion shows what goes and what comes in. Take it, leave it, or write it your own way.",
            note: "Suggestions",
          },
          {
            id: "feedback",
            title: "Feedback against your rubric",
            text: "I read the whole draft against your instructions or your course’s rubric and say where it stands on each point. It’s guidance, not a mark, and I never edit it.",
            note: "Feedback",
          },
          {
            id: "bibliography",
            title: "A bibliography that keeps up",
            text: "Cite from your library as you write, and the bibliography follows in the style your course asks for.",
          },
          {
            id: "sheets",
            title: "Spreadsheets and slides",
            text: "Work figures out with formulas, or turn your points into slides with speaker notes.",
            note: "Spreadsheets and slides",
          },
        ],
      },
      flashcards: {
        name: "Flashcards and quizzes",
        purpose: "Make cards or a quiz from your material, and practise.",
        lead: "Write a set yourself, or have me make one from a file, a few of its pages or one of my answers. Every card I make keeps the page it came from.",
        specifics: [
          {
            id: "made",
            title: "Made from your material",
            text: "Flashcards, a quiz of multiple choice and short answers, or key terms, from exactly the pages you choose.",
            note: "Making sets",
          },
          {
            id: "review",
            title: "Practice that comes back",
            text: "Due cards come back for review across your sets, by course or before an exam, and the ones you missed come round again.",
          },
          {
            id: "session",
            title: "A session for the time you have",
            text: "Tell me how long you have today. I’ll bring the cards for your nearest exam, what’s due and what you missed, then take you back to the page you stopped reading.",
          },
        ],
      },
      courses: {
        name: "Courses and exams",
        purpose: "Each course in one place, and every exam on your calendar.",
        lead: "Find your course and keep what belongs to it together: files, card sets, documents and conversations, beside what your university publishes about it.",
        specifics: [
          {
            id: "topics",
            title: "Start from a topic",
            text: "Each topic in the course comes with a way in: ask about it, quiz yourself, or explain it to me and let me check.",
          },
          {
            id: "exams",
            title: "Exams on your calendar",
            text: "Add your exam dates and send them to your calendar, which reminds you a week before and again the day before.",
          },
          {
            id: "next",
            title: "Always a next step",
            text: "Each course says what to do next: the cards due before its exam, or the reading to pick up where you left it.",
          },
        ],
      },
      dashboard: {
        name: "Dashboard and memory",
        purpose: "Your studying in one place, and what I remember, yours to change.",
        lead: "Open the dashboard to see what needs you today: cards due, your next exams and the courses you’re working in. And see everything I remember about you.",
        specifics: [
          {
            id: "today",
            title: "What needs you today",
            text: "Cards due in each course, your exams coming up, and the conversations worth picking up again.",
          },
          {
            id: "recap",
            title: "Your week, looking back",
            text: "At the start of each week, a recap of the one before: the days you studied and what you worked on. Share it as an image if you like.",
            note: "Weekly recap",
          },
          {
            id: "memory",
            title: "Memory you control",
            text: "The facts I use about you are listed. Change one, forget one or add your own, and each answer names the ones it used.",
            note: "Memory",
          },
        ],
      },
      tasks: {
        name: "Tasks",
        purpose: "Hand off work that keeps going while you’re away.",
        lead: "Give me work that runs on its own schedule. I put what I find in a conversation and let you know.",
        specifics: [
          {
            id: "watch",
            title: "Watch a page",
            text: "I check a public page, such as your course’s, and tell you only when it changes.",
          },
          {
            id: "deadline",
            title: "Prepare for a deadline",
            text: "Practice questions, a plan and what to cover next, building toward the date.",
          },
          {
            id: "research",
            title: "Research a question",
            text: "Deep research that runs when you ask or when you schedule it, its report waiting in a conversation.",
          },
          {
            id: "schedule",
            title: "On your schedule",
            text: "Every day, on the days you pick, once, or a set time before a deadline. Pause, change or end a task whenever you like.",
          },
        ],
      },
      groups: {
        name: "Study groups",
        purpose: "Share conversations with classmates, and study from the same sources.",
        lead: "Bring your classmates into one place. Share the conversations worth keeping, and the card sets you’ve made.",
        specifics: [
          {
            id: "invite",
            title: "Invite by link",
            text: "Each invite works once, for someone who can write or someone who can read. Whoever opens it sees the group before joining.",
            note: "Starting a group",
          },
          {
            id: "sets",
            title: "Shared card sets",
            text: "Share a set with the group, and anyone in it can add their own copy, with their own review schedule.",
          },
          {
            id: "reports",
            title: "Kept considerate",
            text: "Anyone can report a message to the group’s owner, who can remove a member.",
          },
        ],
      },
    },
    also: {
      name: "Also in Eulen",
      items: [
        {
          title: "Search everything",
          text: "One search across your courses, library, documents, card sets and conversations, archived ones too.",
          keys: "Ctrl K  ·  ⌘ K",
        },
        {
          title: "Explain it back",
          text: "Explain an idea in your own words, and I’ll check your explanation and say what’s missing.",
        },
        {
          title: "Notifications",
          text: "In the app and by email, each kind on or off by itself, from a study reminder at the hour you choose to a task’s findings.",
        },
        {
          title: "Take your work with you",
          text: "Download documents as DOCX or PDF, spreadsheets as XLSX or CSV, slides as PPTX or PDF, card sets as CSV and references as BibTeX or RIS.",
        },
        {
          title: "The way that suits you",
          text: "Turn up the contrast, turn the sounds off, or reduce motion.",
        },
      ],
    },
  },
  ar: {
    heading: { before: "كل ما أستطيع فعله ", marked: "لأجلك", after: "، جزءًا جزءًا" },
    lead: "كل ذلك موجود في التطبيق اليوم. ويذكر كل جزء الخطط التي تشمله، لتعرف ما ستحصل عليه قبل أن تختار.",
    start: "ابدأ مجانًا",
    plans: "اطّلع على الخطط",
    onThisPage: "في هذه الصفحة",
    chapters: {
      chat: {
        name: "المحادثة",
        purpose: "اسأل عن أي شيء، وتحقّق من المصادر وراء كل إجابة.",
        lead: "اسأل كما تسأل صديقًا قرأ كل ما قرأته. وحين أجيب من ملفاتك، تفتح كل معلومة الصفحة التي جاءت منها.",
        specifics: [
          {
            id: "sources",
            title: "كل معلومة مع صفحتها",
            text: "يفتح الاستشهاد ملفك أنت عند الفقرة التي جاء منها. وحين لا تغطي موادك أمرًا أقول ذلك، وأوضح ما أضيفه من عندي.",
          },
          {
            id: "thinking",
            title: "تفكير بقدر ما يحتاجه السؤال",
            text: "اختر كم أفكر قبل أن أجيب، من ردّ سريع إلى «الأعمق»، أكثر إجاباتي تأنّيًا.",
            note: "الأعمق",
          },
          {
            id: "research",
            title: "البحث المعمّق",
            text: "أعطني سؤالًا كبيرًا، فأبحث على نطاق واسع وأقرأ ما أجده، ثم أكتبه تقريرًا بكل مصادره. ويمكنك متابعة كل خطوة وأنا أعمل.",
            note: "البحث المعمّق",
          },
          {
            id: "council",
            title: "المجلس",
            text: "للسؤال الصعب، تقدّم أربع وجهات نظر رأيها، وتراجع كل منها آراء الأخرى. ثم أكتب الإجابة مما يصمد منها.",
            note: "المجلس",
          },
        ],
      },
      library: {
        name: "المكتبة والقارئ",
        purpose: "ملفات مقرراتك في مكان واحد، تقرؤها وأنا إلى جانبك.",
        lead: "أحضر شرائحك وقراءاتك وأوراقك البحثية وتسجيلات محاضراتك. افتح أيًّا منها لتقرأه، واسأل عن سطر دون أن تغادر الصفحة.",
        specifics: [
          {
            id: "ask",
            title: "اسأل عن أي سطر",
            text: "حدّد فقرة لتسأل عنها، أو ليُشرح لك ببساطة، أو لتستخرج أفكارها الأساسية، أو لتحوّلها إلى بطاقة.",
          },
          {
            id: "recordings",
            title: "تسجيلات مع ما قيل فيها",
            text: "يُعرض تسجيل المحاضرة إلى جانب نصّه، والإجابة التي تستشهد به تبدأ من اللحظة التي قيل فيها.",
          },
          {
            id: "references",
            title: "مراجعك منسّقة",
            text: "أضف ورقة بحثية بمعرّف DOI أو برابطها، أو استورد ملف BibTeX أو RIS أو EndNote. وانسخ أي استشهاد بأسلوب APA أو MLA أو Chicago أو Turabian أو IEEE أو Harvard.",
          },
          {
            id: "place",
            title: "من حيث توقفت",
            text: "يُفتح كل ملف على الصفحة التي تركته عندها، على أي جهاز تعود إليه.",
          },
        ],
      },
      writer: {
        name: "الكاتب",
        purpose: "اكتب مقالاتك وتقاريرك، ولا يتغيّر شيء حتى تقبله.",
        lead: "اكتب في مستندات وجداول بيانات وشرائح. اطلب مني تغييرًا فأقترحه مميَّزًا، ويبقى كذلك حتى تقبله أو تتجاهله.",
        specifics: [
          {
            id: "decide",
            title: "أنت من يقرر كل تغيير",
            text: "يُظهر كل اقتراح ما سيُحذف وما سيُضاف. خذه أو اتركه أو اكتبه بطريقتك.",
            note: "الاقتراحات",
          },
          {
            id: "feedback",
            title: "ملاحظات وفق معايير التقييم",
            text: "أقرأ المسودة كاملة في ضوء تعليماتك أو معايير تقييم مقررك، وأقول أين تقف في كل معيار. إنها توجيه لا درجة، ولا أعدّل فيها شيئًا.",
            note: "الملاحظات",
          },
          {
            id: "bibliography",
            title: "قائمة مراجع تواكب كتابتك",
            text: "استشهد من مكتبتك وأنت تكتب، فتتبعك قائمة المراجع بالأسلوب الذي يطلبه مقررك.",
          },
          {
            id: "sheets",
            title: "جداول البيانات والشرائح",
            text: "احسب أرقامك بالصيغ، أو حوّل نقاطك إلى شرائح مع ملاحظات للمتحدث.",
            note: "جداول البيانات والشرائح",
          },
        ],
      },
      flashcards: {
        name: "البطاقات والاختبارات",
        purpose: "أنشئ بطاقات أو اختبارًا من موادك، وتمرّن عليها.",
        lead: "اكتب مجموعة بنفسك، أو دعني أصنعها من ملف أو من بضع صفحات منه أو من إحدى إجاباتي. وكل بطاقة أصنعها تحتفظ بالصفحة التي جاءت منها.",
        specifics: [
          {
            id: "made",
            title: "من موادك أنت",
            text: "بطاقات، أو اختبار من اختيار من متعدد وإجابات قصيرة، أو مصطلحات أساسية، من الصفحات التي تختارها بالضبط.",
            note: "إنشاء المجموعات",
          },
          {
            id: "review",
            title: "تمرين يعود في وقته",
            text: "تعود البطاقات المستحقة للمراجعة من كل مجموعاتك، أو حسب المقرر، أو قبل امتحان، وتعود إليك البطاقات التي أخطأت فيها من جديد.",
          },
          {
            id: "session",
            title: "جلسة على قدر وقتك",
            text: "أخبرني كم لديك من الوقت اليوم، فأجمع لك بطاقات أقرب امتحاناتك وما حان موعده وما أخطأت فيه، ثم أعيدك إلى الصفحة التي توقفت عندها في قراءتك.",
          },
        ],
      },
      courses: {
        name: "المقررات والامتحانات",
        purpose: "كل مقرر في مكان واحد، وكل امتحان في تقويمك.",
        lead: "ابحث عن مقررك واجمع ما يخصّه معًا: ملفاته وبطاقاته ومستنداته ومحادثاته، إلى جانب ما تنشره جامعتك عنه.",
        specifics: [
          {
            id: "topics",
            title: "ابدأ من موضوع",
            text: "لكل موضوع في المقرر مدخل: اسأل عنه، أو اختبر نفسك فيه، أو اشرحه لي ودعني أراجع شرحك.",
          },
          {
            id: "exams",
            title: "امتحاناتك في تقويمك",
            text: "أضف مواعيد امتحاناتك وأرسلها إلى تقويمك، فيذكّرك قبل كل امتحان بأسبوع ثم بيوم.",
          },
          {
            id: "next",
            title: "خطوة تالية دائمًا",
            text: "يخبرك كل مقرر بما تفعله بعد ذلك: البطاقات المستحقة قبل امتحانه، أو القراءة التي تتابعها من حيث تركتها.",
          },
        ],
      },
      dashboard: {
        name: "لوحة المتابعة والذاكرة",
        purpose: "دراستك في مكان واحد، وما أتذكّره عنك، تعدّله متى شئت.",
        lead: "افتح لوحة المتابعة لترى ما ينتظرك اليوم: البطاقات المستحقة، وامتحاناتك القادمة، والمقررات التي تعمل عليها. واطّلع على كل ما أتذكّره عنك.",
        specifics: [
          {
            id: "today",
            title: "ما ينتظرك اليوم",
            text: "البطاقات المستحقة في كل مقرر، وامتحاناتك القادمة، والمحادثات التي تستحق أن تعود إليها.",
          },
          {
            id: "recap",
            title: "أسبوعك في نظرة",
            text: "في بداية كل أسبوع، ملخص للأسبوع الذي سبقه: الأيام التي درست فيها وما عملت عليه. وشاركه صورةً إن أحببت.",
            note: "الملخص الأسبوعي",
          },
          {
            id: "memory",
            title: "ذاكرة بيدك",
            text: "ما أستعين به عنك مدرج أمامك. عدّله أو احذفه أو أضف ما تريد، وكل إجابة تذكر ما استعانت به منه.",
            note: "الذاكرة",
          },
        ],
      },
      tasks: {
        name: "المهام",
        purpose: "سلّم عملًا يستمر وأنت بعيد، ويضع ما يجده في محادثة.",
        lead: "أعطني عملًا يجري وفق جدوله الخاص. أضع ما أجده في محادثة وأُعلمك به.",
        specifics: [
          {
            id: "watch",
            title: "راقب صفحة",
            text: "أتفقّد صفحة عامة، كصفحة مقررك، ولا أخبرك إلا حين تتغير.",
          },
          {
            id: "deadline",
            title: "استعد لموعد نهائي",
            text: "أسئلة تدريبية وخطة وما تغطيه بعد ذلك، تتدرّج حتى الموعد.",
          },
          {
            id: "research",
            title: "ابحث في سؤال",
            text: "بحث معمّق يجري حين تطلبه أو حين تجدوله، وينتظرك تقريره في محادثة.",
          },
          {
            id: "schedule",
            title: "وفق جدولك",
            text: "كل يوم، أو في الأيام التي تختارها، أو مرة واحدة، أو قبل موعد نهائي بوقت تحدده. أوقف المهمة مؤقتًا أو عدّلها أو أنهِها متى شئت.",
          },
        ],
      },
      groups: {
        name: "مجموعات الدراسة",
        purpose: "شارك محادثاتك مع زملائك، وادرسوا من المصادر نفسها.",
        lead: "اجمع زملاءك في مكان واحد. شاركوا المحادثات التي تستحق الحفظ، ومجموعات البطاقات التي صنعتموها.",
        specifics: [
          {
            id: "invite",
            title: "دعوة برابط",
            text: "تصلح كل دعوة مرة واحدة، لمن يستطيع الكتابة أو لمن يستطيع القراءة. ومن يفتحها يرى المجموعة قبل أن ينضم.",
            note: "إنشاء مجموعة",
          },
          {
            id: "sets",
            title: "بطاقات مشتركة",
            text: "شارك مجموعة بطاقات مع المجموعة، فيستطيع كل من فيها إضافة نسخته الخاصة، بجدول مراجعة خاص به.",
          },
          {
            id: "reports",
            title: "مساحة محترمة",
            text: "يستطيع أي عضو أن يبلّغ مالك المجموعة عن رسالة، والمالك يستطيع إزالة عضو.",
          },
        ],
      },
    },
    also: {
      name: "وفي Eulen أيضًا",
      items: [
        {
          title: "ابحث في كل شيء",
          text: "بحث واحد في مقرراتك ومكتبتك ومستنداتك وبطاقاتك ومحادثاتك، حتى المؤرشفة منها.",
          keys: "Ctrl K  ·  ⌘ K",
        },
        {
          title: "اشرحه لي",
          text: "اشرح فكرة بكلماتك، وأراجع شرحك وأخبرك بما ينقصه.",
        },
        {
          title: "الإشعارات",
          text: "في التطبيق وبالبريد الإلكتروني، كل نوع تشغّله أو توقفه وحده، من تذكير بالمذاكرة في الساعة التي تختارها إلى ما وجدته مهامك.",
        },
        {
          title: "عملك معك",
          text: "نزّل المستندات بصيغة DOCX أو PDF، وجداول البيانات بصيغة XLSX أو CSV، والشرائح بصيغة PPTX أو PDF، والبطاقات بصيغة CSV، والمراجع بصيغة BibTeX أو RIS.",
        },
        {
          title: "كما يناسبك",
          text: "زِد التباين، أو أوقف الأصوات، أو قلّل الحركة.",
        },
      ],
    },
  },
};

/** Product's sentences with values in them, merged over the app's and the plans pages' catalogs. */
export const PRODUCT_MESSAGES: Record<SiteLocale, Readonly<Record<string, string>>> = {
  en: {
    "site.product.included": "Included in",
    "site.product.includedSaid": "Included in {plans}.",
    "site.product.includedEvery": "Included in every plan.",
    "site.product.note": "{label}: {plans}",
    "site.product.note.every": "{label}: every plan",
    "site.product.note.value": "{plan}: {value}",
  },
  ar: {
    "site.product.included": "متاح في",
    "site.product.includedSaid": "متاح في {plans}.",
    "site.product.includedEvery": "متاح في كل الخطط.",
    "site.product.note": "{label}: {plans}",
    "site.product.note.every": "{label}: كل الخطط",
    "site.product.note.value": "{plan}: {value}",
  },
};
