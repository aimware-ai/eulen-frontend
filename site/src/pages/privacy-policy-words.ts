import type { LegalWords } from "../components/legal/LegalText";
import type { PartId } from "../components/privacy/Privacy";
import type { SiteLocale } from "../locales";
import { COMPANY, LEGAL_FRAME } from "./legal-common";
import { PRIVACY_WORDS } from "./privacy-words";

/*
 * The Privacy Policy (docs/design/54-site-legal-texts.md §3): the notice a person accepts at sign-up.
 * It says in the company's "we" what Privacy and security says in Eulen's "I", from the same checked
 * facts (docs/design/53-site-privacy-and-security.md §5), and names the same provisions: each section
 * takes them from that page, so the two can't cite the law differently.
 *
 * It keeps that page's founder decisions and founder-instructed exceptions (2026-12-25): Jordan's laws
 * are named; the kinds of company that handle data are described and none is named; erasure is on request;
 * nothing is said about the training of models, which the founders have not confirmed.
 */

/** The provisions Privacy and security names under some of its parts, each once. */
const lawOf = (locale: SiteLocale, ...parts: PartId[]): string[] => [
  ...new Set(
    PRIVACY_WORDS[locale].full.parts.flatMap((part) => (parts.includes(part.id) ? part.law : [])),
  ),
];

export const PRIVACY_POLICY_WORDS: Record<SiteLocale, LegalWords> = {
  en: {
    ...LEGAL_FRAME.en,
    title: "Privacy Policy",
    lead: [
      "This policy says what personal data we process when you use Eulen, why, who receives it, how long we keep it, and what you can ask of us.",
      "{plain} explains the same things in plain words.",
    ],
    sections: [
      {
        id: "controller",
        title: "Who we are",
        clauses: [
          {
            text: "Eulen is provided by Aimware Labs, a company registered in the Hashemite Kingdom of Jordan under the details below. “We” and “us” mean this company, and “Eulen” means the app and this site.",
            rows: COMPANY.en,
          },
          {
            text: "We are the Controller of your personal data: the one that has it in its custody and answers for it.",
          },
          { text: "For anything about your data, write to {email}." },
        ],
        law: lawOf("en", "who"),
      },
      {
        id: "data",
        title: "The data we process",
        clauses: [
          {
            text: "We process these kinds of data, from the day you create your account or, for the last kind, from your first connection to Eulen.",
            rows: [
              {
                term: "Account",
                text: "Your email address and how you sign in; the name and picture you choose; your language and time zone; and what you tell us about your studies: your role, the country you study or work in, your university, your major, your year, and where you live if you add it. If you sign in with another account, we receive its email address, and its picture if it has one.",
              },
              {
                term: "Content",
                text: "Your questions and the answers; the files you add and the text read from them; your documents, spreadsheets and slides; your flashcards and how your reviews went; your courses, exam dates and tasks; your study groups and what you share with them; and the ratings and notes you send about an answer.",
              },
              {
                term: "Memory",
                text: "Short facts about you and your studies, worked out from what you write or added by you.",
              },
              {
                term: "Use",
                text: "The days you studied, counts of answers, cards and pages, the page you stopped on in each file, and a weekly recap.",
              },
              {
                term: "Plan and payments",
                text: "Your plan, when it renews or ends, how much of it you've used, and the payment company's record of each payment. That record can include your name and billing address, the kind of card, and its last four digits. The card's full number and its security code never reach us.",
              },
              {
                term: "Security",
                text: "The internet address your device connects from and its network; a code worked out from your browser when an account is created; and technical records of requests and errors, which leave out what you wrote.",
              },
            ],
          },
          {
            text: "We don't ask for sensitive data, such as data about your health or beliefs. If you put it in a question or a file, we process it only as part of that content.",
          },
          {
            text: "If your content includes another person's data, you are responsible for having the right to give it to us.",
          },
        ],
        law: lawOf("en", "device"),
      },
      {
        id: "purposes",
        title: "Why we process it, and on what ground",
        clauses: [
          {
            text: "We process personal data for these purposes only:",
            rows: [
              {
                term: "To provide Eulen",
                text: "To answer you, read your files, keep your work, run your tasks, take payment and send you the messages your account needs. The ground is our contract with you, the {terms}. The law requires no separate consent for this.",
              },
              {
                term: "To keep Eulen safe",
                text: "To check that a person is creating an account, prevent misuse, and find and fix faults. The ground is the duty the law puts on us to protect data, and our contract with you.",
              },
              {
                term: "To meet the law",
                text: "To keep the records a business must keep, and to answer the competent authorities. The ground is the legislation that requires it.",
              },
              {
                term: "To improve Eulen",
                text: "To read the ratings and notes you choose to send, and to count how Eulen is used. The ground is your choice to send them, and the law's permission for statistics.",
              },
              {
                term: "What you consented to",
                text: "Processing outside the Kingdom, and passing data to those who help us provide Eulen. We ask for this consent when you create your account.",
              },
            ],
          },
          {
            text: "We don't sell your data, use it for advertising, or pass it to anyone for their marketing. We send no marketing email, and you can switch off every email your account doesn't need.",
          },
          {
            text: "If we need to process your data for a different purpose, we tell you first, and we ask for your consent where the law requires it.",
          },
        ],
        law: lawOf("en", "keep"),
      },
      {
        id: "memory",
        title: "Memory",
        clauses: [
          {
            text: "Eulen works out short facts about you and your studies from what you write, and uses them to shape its answers to you. The law calls this profiling. It doesn't change your plan, its price or what you're allowed to do.",
          },
          {
            text: "The facts in use are listed in Settings, where you can change one, add one or forget one. Forgetting a fact erases it at once. Each answer shows when it used them.",
          },
          {
            text: "When Eulen replaces a fact with a newer one, the old one is no longer used or listed. We keep it as a record of the change until you ask us to erase your data.",
          },
          {
            text: "Memory can't be switched off as a whole. You can object to it by writing to {email}.",
          },
        ],
        law: lawOf("en", "memory"),
      },
      {
        id: "recipients",
        title: "Who receives your data",
        clauses: [
          {
            text: "People you share with. In a study group, members see your name, your picture and when you're online, unless you choose to appear offline, and they can read what you share. Members who wrote in a shared conversation keep a copy of it when you stop sharing it or leave.",
          },
          {
            text: "Our team. People at Aimware Labs may open what is in an account only when the work needs it, and are bound to keep it confidential. When a copy of an account's data is taken, who took it and why is recorded.",
          },
          {
            text: "Companies that process data for us, under contract, on our instructions, and only to provide Eulen:",
            items: [
              "hosting: they run the computers Eulen works on and store its data;",
              "answering: they help write answers and read files, and receive what an answer needs, which can include your question, parts of your files and conversations, memory, and what you told us about your studies;",
              "searching: they receive search words, never who you are. The web is searched only if you turn that on;",
              "payment: they take your payment on their own page and tell us the result;",
              "email: they deliver our messages to you;",
              "sign-in: if you sign in with another account, its provider confirms who you are;",
              "protection and measurement: they check that a person is creating an account, receive error reports with what you wrote removed, and count how Eulen is used by account number.",
            ],
          },
          {
            text: "Tools you connect, such as a reference manager. We read from them with the permission you give, and you can disconnect them at any time.",
          },
          {
            text: "Your institution, if it provides your plan. What it receives is in {#institutions}.",
          },
          {
            text: "Courts, public prosecutors and other competent authorities, only where Jordanian law requires or allows it, and no more than is needed.",
          },
        ],
        law: lawOf("en", "who-sees"),
      },
      {
        id: "outside-jordan",
        title: "Processing outside the Kingdom",
        clauses: [
          {
            text: "Eulen runs on computers outside the Hashemite Kingdom of Jordan, and the companies that process data for us work outside it too. Your data is therefore transferred and processed outside the Kingdom.",
          },
          {
            text: "Some of the countries involved do not give personal data the level of protection that Jordanian law sets. We tell you this so that your consent is an informed one.",
          },
          {
            text: "We ask for your consent to this when you create your account. You can withdraw it at any time, but Eulen can't work without this processing, so withdrawing it means closing your account.",
          },
        ],
        law: ["Personal Data Protection Law No. 24 of 2023, Article 15(a)(5)."],
      },
      {
        id: "retention",
        title: "How long we keep it",
        clauses: [
          { text: "We keep the data in your account for as long as you have the account." },
          {
            text: "Sooner than that: a file prepared for download is removed after 7 days; and a memory fact, a set of flashcards, an exam date or a rating is erased when you delete it.",
          },
          {
            text: "Archived conversations, deleted messages, files removed from your Library and deleted documents are put away, so that you can bring them back. We keep them until you ask us to erase them.",
          },
          {
            text: "After you delete your account, the data we still hold is hidden from everyone. We keep it to look into misuse and to meet the law, until you ask us to erase it.",
          },
          {
            text: "We keep records of plans and payments for the periods that the Commercial Law and the Income Tax Law set, even if you ask for erasure.",
          },
          { text: "We may keep what no longer identifies anyone, such as statistics." },
        ],
        law: lawOf("en", "how-long"),
      },
      {
        id: "erasure",
        title: "Deleting your account, and erasure",
        clauses: [
          {
            text: "You can delete your account in Settings. It closes at once and can't be brought back, and everything in it disappears from view. Your picture, your connections to reference managers and your place in study groups are erased at once. Deleting the account doesn't by itself erase the rest.",
          },
          {
            text: "To have the rest erased, write to {email} from your account's email address. We erase it, or make it anonymous so that it can no longer be traced to you, within the period in {#rights}.",
          },
          {
            text: "These stay: records the law requires us to keep; copies that study group members hold of conversations they took part in; and what no longer identifies you.",
          },
          {
            text: "We ask every company that processed your data for us to erase it too. If we can't confirm that one of them has, we tell you which one and how to reach it.",
          },
        ],
        law: lawOf("en", "export-and-delete"),
      },
      {
        id: "institutions",
        title: "Plans from an institution",
        clauses: [
          {
            text: "If you activate a key from a university or another institution, its administrator receives your email address, the day you activated the key, and how much you use Eulen on that seat. The administrator can download this as a file, and each download is recorded.",
          },
          {
            text: "The institution never receives your content or your memory.",
          },
          {
            text: "The institution answers for what it does with the data it receives, under the same duties the law puts on us.",
          },
        ],
        law: lawOf("en", "institution"),
      },
      {
        id: "security",
        title: "Security, and breaches",
        clauses: [
          {
            text: "We protect data with technical and organisational measures. They include encrypted connections, a check of every request against the account it comes from, private file storage with links that last a few minutes, checks on the files you add, and encryption of the permissions you give us for connected tools.",
          },
          {
            text: "If a breach of your data is likely to cause you serious harm, we tell you within 24 hours of discovering it, with what you can do, and we report it to the Personal Data Protection Unit within 72 hours. We report cybersecurity incidents to the National Cyber Security Center as the law requires.",
          },
          { text: "To report a weakness in Eulen's security, write to {email}." },
        ],
        law: lawOf("en", "protection"),
      },
      {
        id: "device",
        title: "On your device",
        clauses: [
          {
            text: "We set no cookies, and carry no advertising or code that follows you across other sites. The tool that checks that a person is creating an account belongs to another company, and may keep data of its own in your browser for a short time.",
          },
          {
            text: "Your browser keeps what Eulen needs to work: that you're signed in, your choices of language, appearance and sound, what you were writing, the page you stopped on in each file, and whether you've visited this site. Clearing your browser's data for Eulen removes it.",
          },
          {
            text: "We don't ask for your location, camera or microphone. Your time zone is read from your device once.",
          },
        ],
        law: lawOf("en", "device"),
      },
      {
        id: "rights",
        title: "Your rights, and how to use them",
        clauses: [
          {
            text: "The law gives you these rights over your personal data, free of charge:",
            items: [
              "to know what we hold, to see it, and to get a copy;",
              "to withdraw a consent you gave;",
              "to correct, complete or update it;",
              "to have its processing limited to a set scope;",
              "to have it erased, or what identifies you concealed, as the law provides;",
              "to object to processing or profiling that is unnecessary for its purpose, excessive, discriminatory, unfair or against the law;",
              "to have a copy moved to another controller;",
              "to know of any breach of its security.",
            ],
          },
          {
            text: "Write to {email} from your account's email address and say what you're asking for. We confirm that we received it. We may ask you to show that the request is yours, or to complete a form.",
          },
          {
            text: "We act within 15 working days, counted from the day after your request reaches us. For a justified reason we may extend this once, by the same period, and we tell you why.",
          },
          {
            text: "Withdrawing consent doesn't undo what was done before it, and doesn't stop processing that rests on another ground.",
          },
          {
            text: "If a disability makes asking harder, tell us what you need and we'll arrange it.",
          },
        ],
        law: [
          "Personal Data Protection Law No. 24 of 2023, Articles 4, 8(c), 8(d), 8(f) and 10.",
          "Regulation No. 68 of 2025 Organising the Rights of the Data Subject, Articles 3 and 7.",
        ],
      },
      {
        id: "complaints",
        title: "Complaints",
        clauses: [
          {
            text: "To complain about how we handle your data, write to {email} and say that it is a complaint. We give it a reference number and answer within 10 days, counted from the day after you send it.",
          },
          {
            text: "If the answer doesn't satisfy you, or the 10 days pass without one, you can complain to the Personal Data Protection Unit at the Ministry of Digital Economy and Entrepreneurship. You can always go to the courts.",
          },
        ],
        law: [
          "Regulation No. 68 of 2025 Organising the Rights of the Data Subject, Article 8.",
          "Regulation No. 95 of 2025 Organising the Work of the Personal Data Protection Unit, Article 4.",
        ],
      },
      {
        id: "age",
        title: "Age",
        clauses: [
          {
            text: "Eulen is for people aged 18 or over, and we ask you to confirm this when you create your account. If we learn that an account belongs to someone under 18, we close it.",
          },
        ],
        law: lawOf("en", "age"),
      },
      {
        id: "changes",
        title: "Changes to this policy",
        clauses: [
          {
            text: "Each version carries its date. If a change affects what we do with your data in a way that matters, we email you before it takes effect, and we ask for your consent again where the law requires it.",
          },
        ],
        law: lawOf("en", "changes"),
      },
    ],
  },
  ar: {
    ...LEGAL_FRAME.ar,
    title: "سياسة الخصوصية",
    lead: [
      "تبيّن هذه السياسة ما نعالجه من بياناتك الشخصية حين تستخدم Eulen، ولماذا، ومن يتلقاها، وكم نحتفظ بها، وما يحق لك أن تطلبه منا.",
      "وتشرح صفحة {plain} الأمور نفسها بلغة مبسّطة.",
    ],
    sections: [
      {
        id: "controller",
        title: "من نحن",
        clauses: [
          {
            text: "تقدّم Eulen شركة Aimware Labs، وهي شركة مسجّلة في المملكة الأردنية الهاشمية بالبيانات المبيّنة أدناه. ويُقصد بضمير المتكلم «نحن» في هذه السياسة هذه الشركة، ويُقصد بـ«Eulen» التطبيق وهذا الموقع.",
            rows: COMPANY.ar,
          },
          {
            text: "نحن «المسؤول» عن بياناتك الشخصية، أي الجهة التي تكون البيانات في عهدتها وتُسأل عنها.",
          },
          { text: "لكل ما يتعلق ببياناتك، راسلنا على {email}." },
        ],
        law: lawOf("ar", "who"),
      },
      {
        id: "data",
        title: "البيانات التي نعالجها",
        clauses: [
          {
            text: "نعالج الأنواع الآتية من البيانات، ابتداءً من يوم إنشاء حسابك، أو من أول اتصال لك بـEulen فيما يخص النوع الأخير.",
            rows: [
              {
                term: "الحساب",
                text: "بريدك الإلكتروني وطريقة تسجيل دخولك؛ والاسم والصورة اللذان تختارهما؛ ولغتك ومنطقتك الزمنية؛ وما تخبرنا به عن دراستك: صفتك، والبلد الذي تدرس أو تعمل فيه، وجامعتك، وتخصصك، وسنتك الدراسية، ومكان إقامتك إن أضفته. وإن سجّلت الدخول بحساب آخر، تلقينا منه بريدك الإلكتروني، وصورته إن كانت له صورة.",
              },
              {
                term: "المحتوى",
                text: "أسئلتك والإجابات عنها؛ والملفات التي تضيفها والنص المقروء منها؛ ومستنداتك وجداولك وشرائحك؛ وبطاقاتك التعليمية ونتائج مراجعتك لها؛ ومقرراتك ومواعيد اختباراتك ومهامك؛ ومجموعاتك الدراسية وما تشاركه معها؛ والتقييمات والملاحظات التي ترسلها عن إجابة.",
              },
              {
                term: "الذاكرة",
                text: "معلومات قصيرة عنك وعن دراستك، تُستخلص مما تكتبه أو تضيفها بنفسك.",
              },
              {
                term: "الاستخدام",
                text: "الأيام التي درست فيها، وأعداد الإجابات والبطاقات والصفحات، والصفحة التي توقفت عندها في كل ملف، وملخّص أسبوعي.",
              },
              {
                term: "الخطة والمدفوعات",
                text: "خطتك، وموعد تجديدها أو انتهائها، ومقدار ما استخدمته منها، وسجلّ شركة الدفع لكل عملية. وقد يتضمن هذا السجل اسمك وعنوان الفوترة ونوع البطاقة وآخر أربعة أرقام منها. ولا يصلنا رقم البطاقة كاملًا ولا رمز أمانها.",
              },
              {
                term: "الأمان",
                text: "عنوان الإنترنت الذي يتصل منه جهازك والشبكة التي ينتمي إليها؛ ورمز يُستخرج من متصفحك عند إنشاء الحساب؛ وسجلات تقنية للطلبات والأخطاء تخلو مما كتبته.",
              },
            ],
          },
          {
            text: "لا نطلب بيانات حساسة، كالبيانات المتعلقة بصحتك أو معتقداتك. وإن وضعتها في سؤال أو ملف، فلا نعالجها إلا بوصفها جزءًا من ذلك المحتوى.",
          },
          {
            text: "وإن تضمّن محتواك بيانات شخص آخر، فأنت مسؤول عن أن يكون لك الحق في تزويدنا بها.",
          },
        ],
        law: lawOf("ar", "device"),
      },
      {
        id: "purposes",
        title: "لماذا نعالجها، وعلى أي أساس",
        clauses: [
          {
            text: "نعالج البيانات الشخصية للأغراض الآتية فقط:",
            rows: [
              {
                term: "تقديم Eulen",
                text: "أن نجيبك، ونقرأ ملفاتك، ونحفظ عملك، وننفّذ مهامك، ونستوفي المدفوعات، ونرسل إليك ما يحتاج إليه حسابك من رسائل. والأساس هو عقدنا معك، أي {terms}. ولا يشترط القانون لذلك موافقة مستقلة.",
              },
              {
                term: "حفظ أمان Eulen",
                text: "أن نتحقق من أن من ينشئ الحساب شخص حقيقي، ونمنع إساءة الاستخدام، ونكتشف الأعطال ونصلحها. والأساس هو واجب حماية البيانات الذي يفرضه القانون علينا، وعقدنا معك.",
              },
              {
                term: "الالتزام بالقانون",
                text: "أن نحفظ السجلات التي يجب على المنشآت حفظها، ونستجيب للجهات المختصة. والأساس هو التشريعات التي توجب ذلك.",
              },
              {
                term: "تحسين Eulen",
                text: "أن نقرأ التقييمات والملاحظات التي تختار إرسالها، ونُحصي كيف يُستخدم Eulen. والأساس هو اختيارك إرسالها، وإجازة القانون للأغراض الإحصائية.",
              },
              {
                term: "ما وافقت عليه",
                text: "المعالجة خارج المملكة، ونقل البيانات إلى من يساعدنا في تقديم Eulen. ونطلب منك هذه الموافقة عند إنشاء حسابك.",
              },
            ],
          },
          {
            text: "لا نبيع بياناتك، ولا نستخدمها في الإعلانات، ولا نسلّمها لأحد لأغراضه التسويقية. ولا نرسل رسائل تسويقية، ويمكنك إيقاف كل رسالة لا يحتاج إليها حسابك.",
          },
          {
            text: "وإن احتجنا إلى معالجة بياناتك لغرض مختلف، أبلغناك أولًا، وطلبنا موافقتك حيث يشترطها القانون.",
          },
        ],
        law: lawOf("ar", "keep"),
      },
      {
        id: "memory",
        title: "الذاكرة",
        clauses: [
          {
            text: "يستخلص Eulen معلومات قصيرة عنك وعن دراستك مما تكتبه، ويستعين بها في صياغة إجاباته لك. ويسمّي القانون ذلك «التشخيص». ولا يغيّر ذلك خطتك ولا سعرها ولا ما يُتاح لك.",
          },
          {
            text: "والمعلومات المستعان بها مُدرجة في الإعدادات، حيث يمكنك تعديل معلومة أو إضافتها أو حذفها. والحذف يمحوها فورًا. وتبيّن كل إجابة متى استعانت بها.",
          },
          {
            text: "وحين يستبدل Eulen معلومة بأحدث منها، لا تعود القديمة مستخدمة ولا مُدرجة. ونحتفظ بها سجلًّا للتغيير إلى أن تطلب محو بياناتك.",
          },
          {
            text: "ولا يمكن إيقاف الذاكرة كلّها. ولك أن تعترض عليها بمراسلتنا على {email}.",
          },
        ],
        law: lawOf("ar", "memory"),
      },
      {
        id: "recipients",
        title: "من يتلقى بياناتك",
        clauses: [
          {
            text: "من تشاركهم. في المجموعة الدراسية يرى الأعضاء اسمك وصورتك ومتى تكون متصلًا، ما لم تختر الظهور غير متصل، ويستطيعون قراءة ما تشاركه. ومن كتب من الأعضاء في محادثة مشتركة يحتفظ بنسخة منها حين توقف مشاركتها أو تغادر.",
          },
          {
            text: "فريقنا. لا يجوز للعاملين في Aimware Labs فتح ما في حسابٍ إلا حين يقتضي العمل ذلك، وهم ملزمون بالحفاظ على سريته. وحين تؤخذ نسخة من بيانات حساب، يُسجَّل من أخذها ولماذا.",
          },
          {
            text: "شركات تعالج البيانات لحسابنا، بموجب عقود، ووفق تعليماتنا، ولغرض تقديم Eulen فقط:",
            items: [
              "الاستضافة: تشغّل الحواسيب التي يعمل عليها Eulen وتخزّن بياناته؛",
              "الإجابة: تساعد في كتابة الإجابات وقراءة الملفات، ويصلها ما تحتاج إليه الإجابة، وقد يشمل سؤالك وأجزاءً من ملفاتك ومحادثاتك والذاكرة وما أخبرتنا به عن دراستك؛",
              "البحث: تصلها كلمات البحث، ولا يصلها أبدًا من أنت. ولا يُبحث في الويب إلا إذا فعّلت ذلك؛",
              "الدفع: تستوفي المبلغ في صفحتها وتبلغنا بالنتيجة؛",
              "البريد: توصل رسائلنا إليك؛",
              "تسجيل الدخول: إن سجّلت الدخول بحساب آخر، أكد مزوّده هويتك؛",
              "الحماية والقياس: تتحقق من أن من ينشئ الحساب شخص حقيقي، وتتلقى تقارير الأخطاء بعد حذف ما كتبته منها، وتُحصي كيف يُستخدم Eulen برقم الحساب.",
            ],
          },
          {
            text: "الأدوات التي تربطها، كبرامج إدارة المراجع. نقرأ منها بالإذن الذي تمنحه، ويمكنك فصلها في أي وقت.",
          },
          {
            text: "مؤسستك، إن كانت هي من توفّر خطتك. ويبيّن {#institutions} ما تتلقاه.",
          },
          {
            text: "المحاكم والمدّعون العامون وسائر الجهات المختصة، حيث يوجب القانون الأردني ذلك أو يجيزه فقط، ودون تجاوز الحد اللازم.",
          },
        ],
        law: lawOf("ar", "who-sees"),
      },
      {
        id: "outside-jordan",
        title: "المعالجة خارج المملكة",
        clauses: [
          {
            text: "يعمل Eulen على حواسيب خارج المملكة الأردنية الهاشمية، والشركات التي تعالج البيانات لحسابنا تعمل خارجها أيضًا. ولذلك تُنقل بياناتك إلى خارج المملكة وتُعالَج فيه.",
          },
          {
            text: "وبعض الدول المعنية لا يوفّر للبيانات الشخصية مستوى الحماية الذي يقرّره القانون الأردني. ونعلمك بذلك لتكون موافقتك عن علم.",
          },
          {
            text: "ونطلب موافقتك على ذلك عند إنشاء حسابك. ولك أن تسحبها في أي وقت، لكن Eulen لا يعمل دون هذه المعالجة، فسحبها يعني إغلاق حسابك.",
          },
        ],
        law: ["قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادة (١٥/أ/٥)."],
      },
      {
        id: "retention",
        title: "كم نحتفظ بها",
        clauses: [
          { text: "نحتفظ بالبيانات التي في حسابك ما دام الحساب قائمًا." },
          {
            text: "وقبل ذلك: يُزال الملف المُجهَّز للتنزيل بعد ٧ أيام؛ وتُمحى المعلومة المحفوظة في الذاكرة ومجموعة البطاقات وموعد الاختبار والتقييم حين تحذفها.",
          },
          {
            text: "أما المحادثات المؤرشفة والرسائل المحذوفة والملفات المُزالة من مكتبتك والمستندات المحذوفة فتُنحّى جانبًا كي تستطيع استعادتها. ونحتفظ بها إلى أن تطلب محوها.",
          },
          {
            text: "وبعد أن تحذف حسابك، يبقى ما نحتفظ به من بيانات مخفيًّا عن الجميع. ونحتفظ به للتحقق من إساءة الاستخدام والالتزام بالقانون، إلى أن تطلب محوه.",
          },
          {
            text: "ونحتفظ بسجلات الخطط والمدفوعات للمدد التي يحددها قانون التجارة وقانون ضريبة الدخل، ولو طلبت المحو.",
          },
          { text: "ويجوز لنا الاحتفاظ بما لم يعد يدل على هوية أحد، كالإحصاءات." },
        ],
        law: lawOf("ar", "how-long"),
      },
      {
        id: "erasure",
        title: "حذف حسابك، والمحو",
        clauses: [
          {
            text: "يمكنك حذف حسابك من الإعدادات. يُغلق فورًا ولا يمكن استعادته، ويختفي كل ما فيه عن الأنظار. وتُمحى فورًا صورتك وروابطك ببرامج إدارة المراجع وعضويتك في المجموعات الدراسية. وحذف الحساب لا يمحو الباقي بذاته.",
          },
          {
            text: "ولمحو الباقي، راسلنا على {email} من بريد حسابك. فنمحوه، أو نخفي ما يدل على هويتك فيه بحيث يتعذّر ربطه بك، خلال المدة المبيّنة في {#rights}.",
          },
          {
            text: "ويبقى ما يأتي: السجلات التي يوجب القانون علينا حفظها؛ والنسخ التي يحتفظ بها أعضاء المجموعات الدراسية من المحادثات التي شاركوا فيها؛ وما لم يعد يدل على هويتك.",
          },
          {
            text: "ونطلب كذلك من كل شركة عالجت بياناتك لحسابنا أن تمحوها. وإن لم نتمكن من التأكد من أن إحداها فعلت، أخبرناك أيّها هي وكيف تصل إليها.",
          },
        ],
        law: lawOf("ar", "export-and-delete"),
      },
      {
        id: "institutions",
        title: "الخطط التي توفّرها مؤسسة",
        clauses: [
          {
            text: "إن فعّلت مفتاحًا من جامعة أو مؤسسة أخرى، تلقى مشرفها بريدك الإلكتروني، ويوم تفعيلك المفتاح، ومقدار استخدامك لـEulen على ذلك المقعد. ويستطيع المشرف تنزيل ذلك في ملف، ويُسجَّل كل تنزيل.",
          },
          { text: "ولا تتلقى المؤسسة أبدًا محتواك ولا ما في ذاكرتك." },
          {
            text: "وتُسأل المؤسسة عمّا تفعله بالبيانات التي تتلقاها، وتقع عليها الواجبات نفسها التي يفرضها القانون علينا.",
          },
        ],
        law: lawOf("ar", "institution"),
      },
      {
        id: "security",
        title: "الأمان، والإخلال به",
        clauses: [
          {
            text: "نحمي البيانات بتدابير تقنية وتنظيمية، منها الاتصال المشفَّر، والتحقق من كل طلب مقابل الحساب الذي يصدر عنه، والتخزين الخاص للملفات بروابط تعمل دقائق معدودة، وفحص الملفات التي تضيفها، وتشفير الأذونات التي تمنحنا إياها للأدوات المرتبطة.",
          },
          {
            text: "وإن وقع إخلال بأمن بياناتك وسلامتها من شأنه إحداث ضرر جسيم بك، أبلغناك خلال ٢٤ ساعة من اكتشافه، مع ما يمكنك فعله، وأبلغنا وحدة حماية البيانات الشخصية خلال ٧٢ ساعة. ونبلّغ المركز الوطني للأمن السيبراني بحوادث الأمن السيبراني كما يوجب القانون.",
          },
          { text: "وللإبلاغ عن ثغرة في أمان Eulen، راسلنا على {email}." },
        ],
        law: lawOf("ar", "protection"),
      },
      {
        id: "device",
        title: "على جهازك",
        clauses: [
          {
            text: "لا نضع ملفات تعريف ارتباط، ولا نحمل إعلانات ولا برمجيات تتتبّعك في مواقع أخرى. وأداة التحقق من أن من ينشئ الحساب شخص حقيقي تعود إلى شركة أخرى، وقد تحفظ في متصفحك بيانات خاصة بها لمدة قصيرة.",
          },
          {
            text: "ويحفظ متصفحك ما يحتاج إليه Eulen ليعمل: أنك سجّلت الدخول، واختياراتك للّغة والمظهر والصوت، وما كنت تكتبه، والصفحة التي توقفت عندها في كل ملف، وأنك زرت هذا الموقع. ومسح بيانات Eulen من متصفحك يزيل ذلك.",
          },
          {
            text: "ولا نطلب موقعك الجغرافي ولا الكاميرا ولا الميكروفون. وتُقرأ منطقتك الزمنية من جهازك مرة واحدة.",
          },
        ],
        law: lawOf("ar", "device"),
      },
      {
        id: "rights",
        title: "حقوقك، وكيف تمارسها",
        clauses: [
          {
            text: "يمنحك القانون هذه الحقوق على بياناتك الشخصية، دون مقابل:",
            items: [
              "أن تعلم ما نحتفظ به وتطّلع عليه وتحصل على نسخة منه؛",
              "أن تسحب موافقة منحتها؛",
              "أن تصحّحه أو تكمله أو تحدّثه؛",
              "أن تُحصر معالجته في نطاق محدد؛",
              "أن يُمحى، أو يُخفى ما يدل على هويتك فيه، وفق أحكام القانون؛",
              "أن تعترض على المعالجة أو التشخيص إن لم يكن ضروريًّا لغرضه، أو زاد على متطلباته، أو كان تمييزيًّا أو مجحفًا أو مخالفًا للقانون؛",
              "أن تُنقل نسخة منه إلى مسؤول آخر؛",
              "أن تعلم بأي خرق أو إخلال بأمنه.",
            ],
          },
          {
            text: "راسلنا على {email} من بريد حسابك، وبيّن ما تطلبه. نؤكد لك استلام الطلب. وقد نطلب منك ما يثبت أن الطلب طلبك، أو أن تملأ نموذجًا.",
          },
          {
            text: "وننفّذ الطلب خلال ١٥ يوم عمل تبدأ من اليوم التالي لوصوله. ولسبب مبرَّر يجوز لنا تمديدها مرة واحدة لمدة مماثلة، ونبلغك بالسبب.",
          },
          {
            text: "وسحب الموافقة لا يُبطل ما تمّ قبله، ولا يوقف المعالجة التي تستند إلى أساس آخر.",
          },
          { text: "وإن كانت لديك إعاقة تجعل تقديم الطلب أصعب، فأخبرنا بما تحتاج إليه ونرتّبه لك." },
        ],
        law: [
          "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المواد (٤) و(٨/ج) و(٨/د) و(٨/و) و(١٠).",
          "نظام تنظيم حقوق الشخص المعني رقم (٦٨) لسنة ٢٠٢٥، المادتان (٣) و(٧).",
        ],
      },
      {
        id: "complaints",
        title: "الشكاوى",
        clauses: [
          {
            text: "لتقديم شكوى بشأن تعاملنا مع بياناتك، راسلنا على {email} واذكر أنها شكوى. نمنحها رقمًا مرجعيًّا ونردّ عليها خلال ١٠ أيام تبدأ من اليوم التالي لتقديمها.",
          },
          {
            text: "وإن لم تقتنع بالرد، أو انقضت الأيام العشرة دونه، فلك أن ترفع شكواك إلى وحدة حماية البيانات الشخصية في وزارة الاقتصاد الرقمي والريادة. ولك في كل حال أن تلجأ إلى القضاء.",
          },
        ],
        law: [
          "نظام تنظيم حقوق الشخص المعني رقم (٦٨) لسنة ٢٠٢٥، المادة (٨).",
          "نظام تنظيم آليات وإجراءات عمل وحدة حماية البيانات الشخصية رقم (٩٥) لسنة ٢٠٢٥، المادة (٤).",
        ],
      },
      {
        id: "age",
        title: "السن",
        clauses: [
          {
            text: "Eulen لمن أتمّ الثامنة عشرة من عمره، ونطلب منك تأكيد ذلك عند إنشاء حسابك. وإن علمنا أن حسابًا يعود لمن هو دون الثامنة عشرة، أغلقناه.",
          },
        ],
        law: lawOf("ar", "age"),
      },
      {
        id: "changes",
        title: "تغيير هذه السياسة",
        clauses: [
          {
            text: "تحمل كل نسخة تاريخها. وإن مسّ التغيير ما نفعله ببياناتك مساسًا مؤثّرًا، راسلناك بالبريد الإلكتروني قبل أن يسري، وطلبنا موافقتك من جديد حيث يشترطها القانون.",
          },
        ],
        law: lawOf("ar", "changes"),
      },
    ],
  },
};
