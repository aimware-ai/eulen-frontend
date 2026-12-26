import type { SiteLocale } from "../locales";
import type { HomeWords } from "../components/home/words";

/**
 * Home's words after Moments, for the design review (docs/design/41-site-bridge-and-page.md §5): working
 * copy in both languages, each claim one the app and `eulen-backend` bear out today. The Arabic is written
 * on its own, not translated line by line.
 */
export const HOME_WORDS: Record<SiteLocale, HomeWords> = {
  en: {
    answers: {
      heading: "Answers you can check",
      lead: "I show you where each answer comes from, tell you plainly when I'm not sure, and leave every change to your writing up to you.",
      cited: {
        title: "Every claim shows its source",
        text: "A citation opens the exact passage it came from, in the reading you gave me.",
      },
      unsure: {
        title: "I tell you when I'm not sure",
        text: "When your material doesn't cover something, I tell you, and say where my answer comes from instead.",
      },
      drafts: {
        title: "I draft with you, never for you",
        text: "I suggest changes to your document. Nothing goes in until you accept it.",
      },
    },
    revise: {
      heading: "From an answer to cards you can revise",
      lead: "When an answer is worth keeping, I can make flashcards from it, so it's there to test yourself on before the exam.",
      answer: "The answer",
      cards: "Cards made from it",
      facts: [
        {
          title: "From what you're studying",
          text: "I make a set from an answer, or from a file in your Library. On Plus, Pro and Max.",
        },
        {
          title: "Or write your own",
          text: "On every plan, Idle too, you can write your own cards.",
        },
        {
          title: "Cards or a quiz",
          text: "Go through a set as flashcards, or take it as a quiz with questions checked for you.",
        },
      ],
    },
    plans: {
      heading: "Start free, and add more when you need it",
      lead: "Idle is free. Plus, Pro and Max let me do more for you.",
      compare: "Compare plans",
      free: "Free",
      noCard: "No card needed",
      perYear: "{price} a year",
      perMonth: "{price} a month",
      daily: "about {price} a day",
      monthly: "about {price} a month",
      loading: "Loading prices",
      failed: "Prices couldn't load here.",
      unavailable: "Prices aren't available right now.",
    },
    commitments: {
      heading: "Your work stays yours",
      items: [
        {
          title: "See what I remember",
          text: "What I remember about you is listed in Settings, for you to change or forget.",
        },
        {
          title: "Take it with you, or delete it",
          text: "Download what you make as files whenever you like. Delete your account when you're done, and ask me to erase what I hold.",
        },
        {
          title: "Your institution sees use, never content",
          text: "If your university gives you a seat, it sees your email address and how much you use me, never what you write or ask.",
        },
        {
          title: "Paying happens on a secure page",
          text: "You enter your card on a secure payment page. Its full number never reaches me.",
        },
      ],
      more: "Privacy and security",
    },
    institutions: {
      heading: "For universities that want me beside their students",
      text: "Give each of your students a seat. They join with a key from you, and your institution sees how I'm used, never what anyone writes.",
      action: "For institutions",
    },
    questions: {
      heading: "Questions before you start",
      items: [
        {
          question: "Can I start for free?",
          answer:
            "Yes. Idle is free and needs no card. Move to another plan whenever you need more.",
        },
        {
          question: "Will you write my assignment for me?",
          answer:
            "No. I explain, give you notes on your drafts and suggest changes you accept or reject. The writing stays yours.",
        },
        {
          question: "Can I use my own course files?",
          answer:
            "Yes. Add them to your Library, and I answer from them and show you where in them each answer comes from.",
        },
        {
          question: "What happens when I reach a limit?",
          answer:
            "I tell you the time you can go on. At a limit, I may also offer extra credits so you can go on right away.",
        },
        {
          question: "Is what I share private?",
          answer:
            "Your conversations and files are yours. Your institution never sees them. You can download what you make at any time, and ask me to erase what I hold.",
        },
        {
          question: "Can my university give me a seat?",
          answer:
            "Yes. A university can give each student a seat, and students join with a key from their institution.",
        },
      ],
    },
    closing: {
      heading: "Whatever the hour, you're not studying alone",
      text: "I'm here at any hour, for any question about your course.",
      primary: "Start free",
      secondary: "Sign in",
    },
  },
  ar: {
    answers: {
      heading: "إجابات يمكنك التحقق منها",
      lead: "أُريك من أين جاءت كل إجابة، وأقول لك بوضوح حين لا أكون متأكدًا، وأترك لك القرار في كل تعديل على كتابتك.",
      cited: {
        title: "لكل معلومة مصدرها",
        text: "يفتح كل استشهاد الفقرة نفسها التي جاء منها، في القراءة التي أعطيتني إياها.",
      },
      unsure: {
        title: "أقول لك حين لا أكون متأكدًا",
        text: "حين لا تغطي موادك أمرًا ما، أخبرك بذلك، وأقول لك من أين جاءت إجابتي بدلًا منها.",
      },
      drafts: {
        title: "أصوغ معك، لا عنك",
        text: "أقترح تعديلات على مستندك، ولا يدخل شيء منها حتى تقبله.",
      },
    },
    revise: {
      heading: "من الإجابة إلى بطاقات تراجع بها",
      lead: "حين تستحق إجابةٌ أن تبقى، أصنع منها بطاقات تعليمية، لتختبر بها نفسك قبل الامتحان.",
      answer: "الإجابة",
      cards: "بطاقات صُنعت منها",
      facts: [
        {
          title: "مما تدرسه",
          text: "أصنع مجموعة من إجابة، أو من ملف في مكتبتك. في خطط Plus وPro وMax.",
        },
        {
          title: "أو اكتبها بنفسك",
          text: "في كل الخطط، وIdle منها، يمكنك أن تكتب بطاقاتك بنفسك.",
        },
        {
          title: "بطاقات أو اختبار",
          text: "راجع المجموعة بطاقةً بطاقة، أو خذها اختبارًا تُصحَّح أسئلته لك.",
        },
      ],
    },
    plans: {
      heading: "ابدأ مجانًا، وزِد حين تحتاج",
      lead: "خطة Idle مجانية، ومع Plus وPro وMax أقدّم لك المزيد.",
      compare: "قارن بين الخطط",
      free: "مجانية",
      noCard: "دون بطاقة",
      perYear: "{price} في السنة",
      perMonth: "{price} في الشهر",
      daily: "نحو {price} في اليوم",
      monthly: "نحو {price} في الشهر",
      loading: "جارٍ تحميل الأسعار",
      failed: "تعذّر تحميل الأسعار هنا.",
      unavailable: "الأسعار غير متاحة الآن.",
    },
    commitments: {
      heading: "عملك يبقى لك",
      items: [
        {
          title: "اطّلع على ما أتذكره",
          text: "ما أتذكره عنك مُدرج في الإعدادات، لتغيّره أو تطلب مني نسيانه.",
        },
        {
          title: "خذه معك، أو احذفه",
          text: "نزّل ما تصنعه في ملفات متى شئت. واحذف حسابك حين تنتهي، واطلب مني محو ما أحتفظ به.",
        },
        {
          title: "ترى مؤسستك الاستخدام، لا المحتوى",
          text: "إن منحتك جامعتك مقعدًا، فإنها ترى بريدك الإلكتروني ومقدار استخدامك لي، ولا ترى أبدًا ما تكتبه أو تسأل عنه.",
        },
        {
          title: "يتم الدفع في صفحة آمنة",
          text: "تُدخل بيانات بطاقتك في صفحة دفع آمنة، ولا يصلني رقمها كاملًا أبدًا.",
        },
      ],
      more: "الخصوصية والأمان",
    },
    institutions: {
      heading: "للجامعات التي تريدني إلى جانب طلابها",
      text: "امنح كل طالب من طلابك مقعدًا. ينضمون بمفتاح منكم، وترى مؤسستك كيف أُستخدَم، ولا ترى أبدًا ما يكتبه أحد.",
      action: "للمؤسسات",
    },
    questions: {
      heading: "أسئلة قبل أن تبدأ",
      items: [
        {
          question: "هل يمكنني البدء مجانًا؟",
          answer:
            "نعم. خطة Idle مجانية ولا تحتاج إلى بطاقة. انتقل إلى خطة أخرى متى احتجت إلى المزيد.",
        },
        {
          question: "هل ستكتب واجبي عني؟",
          answer:
            "لا. أشرح لك، وأعطيك ملاحظات على مسوداتك، وأقترح تعديلات تقبلها أو ترفضها. وتبقى الكتابة لك.",
        },
        {
          question: "هل يمكنني استخدام ملفات مقرري؟",
          answer: "نعم. أضفها إلى مكتبتك، فأجيبك منها وأُريك الموضع الذي جاءت منه كل إجابة.",
        },
        {
          question: "ماذا يحدث حين أبلغ حدًّا؟",
          answer:
            "أخبرك بالوقت الذي يمكنك فيه المتابعة. وقد أعرض عليك عند الحد أرصدة إضافية لتتابع فورًا.",
        },
        {
          question: "هل ما أشاركه خاص؟",
          answer:
            "محادثاتك وملفاتك لك. لا تراها مؤسستك أبدًا. ويمكنك تنزيل ما تصنعه في أي وقت، وأن تطلب مني محو ما أحتفظ به.",
        },
        {
          question: "هل يمكن أن تمنحني جامعتي مقعدًا؟",
          answer: "نعم. يمكن للجامعة أن تمنح كل طالب مقعدًا، وينضم الطلاب بمفتاح من مؤسستهم.",
        },
      ],
    },
    closing: {
      heading: "في أي ساعة، لست تذاكر وحدك",
      text: "أنا هنا في أي ساعة، لأي سؤال في مقررك.",
      primary: "ابدأ مجانًا",
      secondary: "تسجيل الدخول",
    },
  },
};
