import type { LegalWords } from "../components/legal/LegalText";
import type { SiteLocale } from "../locales";
import { COMPANY, LEGAL_FRAME } from "./legal-common";

/*
 * The Terms (docs/design/54-site-legal-texts.md §4): the contract a person accepts at sign-up.
 *
 * Written in Eulen's favor as far as Jordanian law allows (founder instruction, 2026-12-25). The
 * Consumer Protection Law voids a clause that cuts a consumer's rights or a provider's duties (Article
 * 21) and names unfair ones (Article 22), so each protection here keeps inside those limits rather than
 * claiming more and being struck out.
 *
 * Founder decisions of 2026-12-26 (§2 of the document), to be kept as decided: liability is capped at the
 * payments of the preceding twelve months, which is zero for a free user (`responsibility`); the courts of
 * Amman come first, without limiting any other the law permits (`disputes`); at least thirty days' notice
 * by email of price increases and material changes (`price-changes`, `service-changes`, `changes`); no
 * refund of the unused part when Eulen closes a paid account (`ending`).
 */

export const TERMS_WORDS: Record<SiteLocale, LegalWords> = {
  en: {
    ...LEGAL_FRAME.en,
    title: "Terms",
    lead: [
      "These terms are the contract between you and us for using Eulen. Please read them before you create an account.",
      "The {privacy} says how we handle your personal data.",
    ],
    sections: [
      {
        id: "agreement",
        title: "This agreement",
        clauses: [
          {
            text: "Eulen is provided by Aimware Labs, a company registered in the Hashemite Kingdom of Jordan under the details below. “We” and “us” mean this company, “you” means the person who uses Eulen, and “Eulen” means the app and this site.",
            rows: COMPANY.en,
          },
          {
            text: "You accept these terms when you create an account and confirm that you agree to them. That confirmation is given electronically and binds you as a written one does. If you don't agree, don't use Eulen.",
          },
          { text: "To reach us about these terms, write to {support}." },
        ],
        law: [
          "Electronic Transactions Law No. 15 of 2015, Articles 6 and 9.",
          "Consumer Protection Law No. 7 of 2017, Article 3.",
        ],
      },
      {
        id: "account",
        title: "Your account",
        clauses: [
          { text: "You must be 18 or over, and you confirm this when you create your account." },
          {
            text: "The details you give us must be true, and an account is for one person. Don't share it, sell it or pass it to anyone else.",
          },
          {
            text: "Keep your sign-in safe. You answer for what is done through your account, unless it happened through no fault of yours. If you think someone else has used it, sign out your other devices in Settings and write to {support} at once.",
          },
        ],
        law: ["Civil Code No. 43 of 1976, Article 43."],
      },
      {
        id: "service",
        title: "What Eulen does, and what it doesn't",
        clauses: [
          {
            text: "Eulen is a study and research assistant. It answers questions, reads the files you add, helps you write and revise, and carries out the tasks you give it. What each plan includes is shown on the plans page.",
          },
          {
            text: "Eulen's answers are produced automatically and can be wrong, incomplete or out of date, and so can the sources it cites. Check anything that matters before you rely on it.",
          },
          {
            text: "Eulen doesn't give medical, legal, financial or other professional advice, and nothing it says replaces a qualified person.",
          },
          {
            text: "Reminders, exam dates and tasks are there to help. You remain responsible for your deadlines, and for confirming dates with your institution.",
          },
        ],
        law: ["Consumer Protection Law No. 7 of 2017, Articles 3(a)(2) and 8."],
      },
      {
        id: "your-work",
        title: "Your work",
        clauses: [
          {
            text: "What you bring to Eulen stays yours. As between you and us, what Eulen makes for you is yours too, as far as the law allows it to be owned.",
          },
          {
            text: "So that Eulen can work, you allow us to store, copy, convert, display and send your content, and to have the kinds of company described in the {privacy} do so for us. This permission is free of charge, isn't exclusive, applies wherever we and they work, covers only the purposes in the {privacy}, and lasts for as long as we hold the content under that policy.",
          },
          {
            text: "You must have the right to use what you add. Don't add a work whose use in Eulen would infringe its author's rights.",
          },
          {
            text: "Eulen can give similar answers to different people, so what it makes for you may not be unique.",
          },
        ],
        law: ["Copyright Protection Law No. 22 of 1992, Articles 9, 13 and 17."],
      },
      {
        id: "fair-use",
        title: "Using Eulen properly",
        clauses: [
          {
            text: "When you use Eulen, you must not:",
            items: [
              "break the law, or help anyone else to;",
              "infringe anyone's rights, including their copyright and their privacy;",
              "harm, threaten, harass, deceive or impersonate anyone;",
              "present Eulen's work in a way your institution's rules don't allow. Knowing and following those rules is up to you;",
              "try to reach another person's account or data, or test, get around or overload Eulen's security or limits;",
              "add files or code made to do damage;",
              "copy Eulen, take its answers out in bulk by automated means, or use it to build a competing product;",
              "resell Eulen or give others access to it, except as an institution that has agreed this with us.",
            ],
          },
          {
            text: "If you break these terms and that causes us a loss, you compensate us for the harm that actually results.",
          },
        ],
        law: [
          "Cybercrimes Law No. 17 of 2023.",
          "Copyright Protection Law No. 22 of 1992, Article 9.",
          "Civil Code No. 43 of 1976, Article 363.",
        ],
      },
      {
        id: "paying",
        title: "Plans and payment",
        clauses: [
          {
            text: "Eulen has a free plan, Idle, and paid plans: Plus, Pro and Max. Prices are in US dollars, and you see the total before you pay. Your bank may add charges of its own, which we don't set or receive.",
          },
          {
            text: "You pay on a secure page run by a payment company, in advance, for a month or a year.",
          },
          {
            text: "A paid plan renews by itself at the end of each period, for another period of the same length, and your card is charged, until you cancel.",
          },
          {
            text: "If a payment fails, you keep your plan while the payment is tried again. If it still fails, the plan pauses until you pay. Your work is kept.",
          },
          { text: "You can change your plan or its period in billing settings." },
        ],
        law: ["Consumer Protection Law No. 7 of 2017, Articles 3(a)(2), 3(a)(3) and 3(a)(5)."],
      },
      {
        id: "price-changes",
        title: "Changes to prices",
        clauses: [
          {
            text: "We may change our prices. We email you at least 30 days before a new price applies to you, and it applies only from your next renewal, never to a period you've already paid for.",
          },
          {
            text: "If you don't accept the new price, cancel before that renewal and you won't be charged it.",
          },
        ],
      },
      {
        id: "cancelling",
        title: "Cancelling, and refunds",
        clauses: [
          {
            text: "You can cancel a paid plan at any time in billing settings. It runs to the end of the period you paid for, and isn't charged again. Deleting your account cancels a plan paid for with your card in the same way.",
          },
          {
            text: "Payments aren't refunded, for the unused part of a period or for any other reason, except where the law gives you a right to a refund, such as for a paid service that wasn't provided or was defective.",
          },
        ],
        law: ["Consumer Protection Law No. 7 of 2017, Articles 6 and 7(b)."],
      },
      {
        id: "limits",
        title: "Limits and extra credits",
        clauses: [
          {
            text: "Each plan has limits on how much you can use Eulen. When you reach one, Eulen tells you when you can go on. We may also apply limits that keep Eulen safe and working for everyone.",
          },
          {
            text: "At a limit, Eulen may offer you extra credits, with their price shown before you pay. Credits are used only in Eulen, can't be exchanged for money or passed to another account, and end if you delete your account.",
          },
          {
            text: "If a payment for credits is refunded, we take back the matching credits, including any already used. If you dispute the payment with your bank, we hold them until the dispute ends, and return them if it is decided in our favor. If it isn't, we keep them back and that account can't buy credits again.",
          },
        ],
      },
      {
        id: "institutions",
        title: "Plans from an institution",
        clauses: [
          {
            text: "An activation key gives one person a seat on a plan that an institution has paid for. A key works once. Don't sell it or publish it.",
          },
          {
            text: "The seat lasts until the date the institution has paid to. After that, your plan pauses, unless you agreed in advance to continue with your own card.",
          },
          {
            text: "The institution's administrator can see how much you use Eulen, and never your content. The {privacy} says exactly what.",
          },
          {
            text: "The institution's own agreement with us covers its payment and its seats. Institutions can write to {institutions}.",
          },
        ],
      },
      {
        id: "sharing",
        title: "Study groups and sharing",
        clauses: [
          {
            text: "What you share with a study group can be read by its members. Share only what you have the right to share.",
          },
          {
            text: "Members who took part in a shared conversation keep a copy of it when it stops being shared or when they leave.",
          },
          {
            text: "A group's owner manages it, and can remove members and stop anything being shared in it. We may also remove content or members that break these terms.",
          },
        ],
      },
      {
        id: "other-services",
        title: "Other people's sites and services",
        clauses: [
          {
            text: "Eulen can link to sources, search the web if you turn that on, and connect to tools you choose. Those belong to others, who set their own terms. We don't control them and don't answer for them.",
          },
        ],
      },
      {
        id: "our-rights",
        title: "What belongs to us",
        clauses: [
          {
            text: "Eulen itself, with its name, its logo, its character, its design and its software, belongs to us or to those who license it to us. These terms give you a personal right to use Eulen while you have an account, and nothing more.",
          },
          {
            text: "If you send us an idea or a comment about Eulen, we may use it freely, without owing you anything.",
          },
        ],
        law: ["Copyright Protection Law No. 22 of 1992."],
      },
      {
        id: "service-changes",
        title: "Changes to Eulen",
        clauses: [
          {
            text: "We improve Eulen all the time, and may add, change or remove features. Eulen may also be unavailable at times for maintenance or because of a fault.",
          },
          {
            text: "If we make a material change to Eulen or to what your plan includes, we email you at least 30 days before it takes effect. If you don't accept it, you can cancel as {#cancelling} says.",
          },
        ],
      },
      {
        id: "ending",
        title: "Closing an account",
        clauses: [
          { text: "You can stop using Eulen and delete your account at any time in Settings." },
          {
            text: "We may suspend or close your account if you seriously or repeatedly break these terms, if you don't pay what you owe, or if the law requires it. We tell you why and give you a reasonable time to put it right, unless the matter can't be put right, or waiting would harm someone, harm Eulen or break the law.",
          },
          {
            text: "We may also stop providing Eulen, altogether or where you are, by emailing you at least 30 days before.",
          },
          {
            text: "If we close your account or stop providing Eulen, we don't refund the unused part of what you paid, as {#cancelling} says.",
          },
          {
            text: "If you think we closed your account by mistake, write to {support} and a person will look at it again.",
          },
          {
            text: "The parts of these terms that are meant to last, such as {#your-work}, {#our-rights}, {#responsibility} and {#disputes}, go on applying after an account closes.",
          },
        ],
        law: ["Civil Code No. 43 of 1976, Article 246."],
      },
      {
        id: "responsibility",
        title: "What we answer for",
        clauses: [
          {
            text: "We provide Eulen with reasonable care. We don't promise that it will always be available or free of faults, that its answers will be right, or that using it will bring a particular mark or result.",
          },
          {
            text: "We don't answer for harm that comes from your own fault, from relying on an answer without checking what mattered, or from a cause that has nothing to do with us, such as an event beyond our control or a service we don't run.",
          },
          {
            text: "Where we do answer for a breach of these terms, compensation covers the harm that actually happened. It doesn't cover profit or opportunities you hoped for.",
          },
          {
            text: "Where the law allows liability to be limited, the total we owe you for everything connected with Eulen is no more than what you paid us in the 12 months before the harm happened. If you use Eulen free of charge and paid us nothing in that time, the limit is zero.",
          },
          {
            text: "Nothing in these terms limits or excludes our liability for fraud, gross fault or a harmful act, or takes away a right that the Consumer Protection Law or another law gives you and that can't be given up.",
          },
        ],
        law: [
          "Civil Code No. 43 of 1976, Articles 261, 270, 358 and 363.",
          "Consumer Protection Law No. 7 of 2017, Articles 19, 21 and 22.",
        ],
      },
      {
        id: "changes",
        title: "Changes to these terms",
        clauses: [
          {
            text: "Each version of these terms carries its date. If we make a material change, we email you at least 30 days before it takes effect.",
          },
          {
            text: "If you don't accept the change, you can cancel your plan and close your account before it takes effect. If you go on using Eulen after it takes effect, the new version applies to you.",
          },
        ],
        law: ["Consumer Protection Law No. 7 of 2017, Article 22(b)(4)."],
      },
      {
        id: "disputes",
        title: "The law, and settling disputes",
        clauses: [
          { text: "The laws of the Hashemite Kingdom of Jordan govern these terms." },
          {
            text: "If something goes wrong, write to {support} first. Most problems are settled that way. Doing so isn't a condition for going to court.",
          },
          {
            text: "The competent courts in Amman have primary jurisdiction over any dispute that isn't settled. This doesn't limit your right to bring a claim before any other court that the applicable law permits, or to complain to a public authority.",
          },
        ],
        law: [
          "Civil Code No. 43 of 1976, Article 20.",
          "Civil Procedure Law No. 24 of 1988, Article 27.",
          "Consumer Protection Law No. 7 of 2017, Article 22(b)(7).",
        ],
      },
      {
        id: "general",
        title: "Everything else",
        clauses: [
          {
            text: "These terms, the {privacy} and the price you accept when you pay are the whole agreement between us about Eulen.",
          },
          {
            text: "If a court finds a part of these terms void, the rest goes on applying. If we don't use a right at once, we haven't given it up.",
          },
          {
            text: "You can't pass this agreement to anyone else. We may pass it to a company that takes over Eulen, if it keeps to these terms and we tell you first.",
          },
          {
            text: "We send notices to your account's email address, so keep it current. Send yours to {support}, or to {email} about personal data.",
          },
        ],
        law: ["Electronic Transactions Law No. 15 of 2015, Article 13."],
      },
    ],
  },
  ar: {
    ...LEGAL_FRAME.ar,
    title: "الشروط",
    lead: [
      "هذه الشروط هي العقد بينك وبيننا على استخدام Eulen. نرجو أن تقرأها قبل أن تنشئ حسابًا.",
      "وتبيّن {privacy} كيف نتعامل مع بياناتك الشخصية.",
    ],
    sections: [
      {
        id: "agreement",
        title: "هذا الاتفاق",
        clauses: [
          {
            text: "تقدّم Eulen شركة Aimware Labs، وهي شركة مسجّلة في المملكة الأردنية الهاشمية بالبيانات المبيّنة أدناه. ويُقصد بضمير المتكلم «نحن» هذه الشركة، وبالمخاطَب «أنت» من يستخدم Eulen، ويُقصد بـ«Eulen» التطبيق وهذا الموقع.",
            rows: COMPANY.ar,
          },
          {
            text: "تقبل هذه الشروط حين تنشئ حسابًا وتؤكد موافقتك عليها. ويصدر هذا التأكيد إلكترونيًّا ويُلزمك كما يُلزمك التأكيد الخطي. وإن لم توافق، فلا تستخدم Eulen.",
          },
          { text: "للتواصل معنا بشأن هذه الشروط، راسلنا على {support}." },
        ],
        law: [
          "قانون المعاملات الإلكترونية رقم (١٥) لسنة ٢٠١٥، المادتان (٦) و(٩).",
          "قانون حماية المستهلك رقم (٧) لسنة ٢٠١٧، المادة (٣).",
        ],
      },
      {
        id: "account",
        title: "حسابك",
        clauses: [
          { text: "يجب أن تكون قد أتممت الثامنة عشرة من عمرك، وتؤكد ذلك عند إنشاء حسابك." },
          {
            text: "ويجب أن تكون البيانات التي تقدّمها لنا صحيحة، والحساب لشخص واحد. فلا تشاركه ولا تبعه ولا تنقله إلى غيرك.",
          },
          {
            text: "حافظ على أمان تسجيل دخولك. وأنت مسؤول عمّا يجري من خلال حسابك، ما لم يحدث دون خطأ منك. وإن ظننت أن أحدًا غيرك استخدمه، فسجّل الخروج من أجهزتك الأخرى من الإعدادات وراسلنا فورًا على {support}.",
          },
        ],
        law: ["القانون المدني رقم (٤٣) لسنة ١٩٧٦، المادة (٤٣)."],
      },
      {
        id: "service",
        title: "ما يفعله Eulen، وما لا يفعله",
        clauses: [
          {
            text: "Eulen مساعد للدراسة والبحث. يجيب عن الأسئلة، ويقرأ الملفات التي تضيفها، ويساعدك على الكتابة والمراجعة، وينفّذ المهام التي توكلها إليه. وتبيّن صفحة الخطط ما تتضمنه كل خطة.",
          },
          {
            text: "وتُنتَج إجابات Eulen آليًّا، وقد تكون خاطئة أو ناقصة أو قديمة، وكذلك المصادر التي يستشهد بها. فتحقق من كل ما يهمّك قبل أن تعتمد عليه.",
          },
          {
            text: "ولا يقدّم Eulen مشورة طبية أو قانونية أو مالية أو أي مشورة مهنية أخرى، ولا يحل ما يقوله محل المختصين.",
          },
          {
            text: "والتذكيرات ومواعيد الاختبارات والمهام وسائل تعينك. وتبقى أنت المسؤول عن مواعيدك وعن التأكد منها لدى مؤسستك.",
          },
        ],
        law: ["قانون حماية المستهلك رقم (٧) لسنة ٢٠١٧، المادتان (٣/أ/٢) و(٨)."],
      },
      {
        id: "your-work",
        title: "عملك",
        clauses: [
          {
            text: "ما تحضره إلى Eulen يبقى لك. وما يصنعه Eulen لك هو لك أيضًا في العلاقة بينك وبيننا، بقدر ما يجيز القانون تملّكه.",
          },
          {
            text: "وليتمكن Eulen من العمل، تأذن لنا بتخزين محتواك ونسخه وتحويله وعرضه وإرساله، وبأن تقوم بذلك لحسابنا أنواع الشركات المبيّنة في {privacy}. وهذا الإذن دون مقابل، وغير حصري، ويسري حيثما نعمل نحن وهي، ويقتصر على الأغراض المبيّنة في {privacy}، ويستمر ما دمنا نحتفظ بالمحتوى وفقًا لها.",
          },
          {
            text: "ويجب أن يكون لك الحق في استخدام ما تضيفه. فلا تُضِف مصنّفًا يكون استخدامه في Eulen تعدّيًا على حقوق مؤلفه.",
          },
          {
            text: "وقد يعطي Eulen إجابات متشابهة لأشخاص مختلفين، فقد لا يكون ما يصنعه لك فريدًا.",
          },
        ],
        law: ["قانون حماية حق المؤلف رقم (٢٢) لسنة ١٩٩٢، المواد (٩) و(١٣) و(١٧)."],
      },
      {
        id: "fair-use",
        title: "استخدام Eulen كما ينبغي",
        clauses: [
          {
            text: "حين تستخدم Eulen، لا يجوز لك:",
            items: [
              "أن تخالف القانون أو تعين غيرك على مخالفته؛",
              "أن تتعدّى على حقوق أحد، ومنها حق المؤلف والخصوصية؛",
              "أن تؤذي أحدًا أو تهدّده أو تضايقه أو تخدعه أو تنتحل شخصيته؛",
              "أن تقدّم عمل Eulen على نحو لا تجيزه قواعد مؤسستك. ومعرفة تلك القواعد واتباعها مسؤوليتك؛",
              "أن تحاول الوصول إلى حساب غيرك أو بياناته، أو أن تختبر أمان Eulen أو حدوده أو تتحايل عليها أو تُثقل عليها؛",
              "أن تضيف ملفات أو برمجيات صُنعت لإحداث الضرر؛",
              "أن تنسخ Eulen، أو تستخرج إجاباته بكميات كبيرة بوسائل آلية، أو تستخدمه لبناء منتج منافس؛",
              "أن تعيد بيع Eulen أو تتيح لغيرك الدخول إليه، إلا إن كنت مؤسسة اتفقت معنا على ذلك.",
            ],
          },
          {
            text: "وإن خالفت هذه الشروط وألحق ذلك بنا خسارة، عوّضتنا عن الضرر الواقع فعلًا.",
          },
        ],
        law: [
          "قانون الجرائم الإلكترونية رقم (١٧) لسنة ٢٠٢٣.",
          "قانون حماية حق المؤلف رقم (٢٢) لسنة ١٩٩٢، المادة (٩).",
          "القانون المدني رقم (٤٣) لسنة ١٩٧٦، المادة (٣٦٣).",
        ],
      },
      {
        id: "paying",
        title: "الخطط والدفع",
        clauses: [
          {
            text: "في Eulen خطة مجانية هي Idle، وخطط مدفوعة هي Plus وPro وMax. والأسعار بالدولار الأمريكي، ويظهر لك المبلغ الإجمالي قبل أن تدفع. وقد يضيف مصرفك رسومًا من عنده، لا نحددها ولا نتقاضاها.",
          },
          {
            text: "وتدفع في صفحة آمنة تديرها شركة دفع، مقدّمًا، عن شهر أو سنة.",
          },
          {
            text: "وتتجدد الخطة المدفوعة تلقائيًّا في نهاية كل مدة، لمدة أخرى مماثلة، ويُخصم المبلغ من بطاقتك، إلى أن تلغيها.",
          },
          {
            text: "وإن لم تنجح عملية دفع، بقيت خطتك معك بينما تُعاد المحاولة. فإن لم تنجح، توقفت الخطة مؤقتًا إلى أن تدفع. ويبقى عملك محفوظًا.",
          },
          { text: "ويمكنك تغيير خطتك أو مدتها من إعدادات الفوترة." },
        ],
        law: ["قانون حماية المستهلك رقم (٧) لسنة ٢٠١٧، المواد (٣/أ/٢) و(٣/أ/٣) و(٣/أ/٥)."],
      },
      {
        id: "price-changes",
        title: "تغيير الأسعار",
        clauses: [
          {
            text: "يجوز لنا تغيير أسعارنا. ونراسلك بالبريد الإلكتروني قبل ٣٠ يومًا على الأقل من سريان السعر الجديد عليك، ولا يسري إلا من تجديدك التالي، ولا يمسّ أبدًا مدة دفعت ثمنها.",
          },
          { text: "وإن لم تقبل السعر الجديد، فألغِ الخطة قبل ذلك التجديد ولن تُحاسَب عليه." },
        ],
      },
      {
        id: "cancelling",
        title: "الإلغاء، واسترداد المدفوعات",
        clauses: [
          {
            text: "يمكنك إلغاء الخطة المدفوعة في أي وقت من إعدادات الفوترة. وتستمر حتى نهاية المدة التي دفعت ثمنها، ولا تُحاسَب مرة أخرى. وحذف حسابك يلغي الخطة المدفوعة ببطاقتك على النحو نفسه.",
          },
          {
            text: "ولا تُستردّ المدفوعات، لا عن الجزء غير المستخدم من المدة ولا لأي سبب آخر، إلا حيث يمنحك القانون حق الاسترداد، كما في الخدمة المدفوعة التي لم تُقدَّم أو كانت معيبة.",
          },
        ],
        law: ["قانون حماية المستهلك رقم (٧) لسنة ٢٠١٧، المادتان (٦) و(٧/ب)."],
      },
      {
        id: "limits",
        title: "الحدود والرصيد الإضافي",
        clauses: [
          {
            text: "لكل خطة حدود لمقدار استخدامك لـEulen. وحين تبلغ حدًّا، يخبرك Eulen متى يمكنك المتابعة. ويجوز لنا كذلك وضع حدود تحفظ أمان Eulen وعمله للجميع.",
          },
          {
            text: "وعند بلوغ الحد، قد يعرض عليك Eulen رصيدًا إضافيًّا، ويظهر سعره قبل أن تدفع. ولا يُستخدم الرصيد إلا في Eulen، ولا يُستبدل بالنقود، ولا يُنقل إلى حساب آخر، وينتهي إن حذفت حسابك.",
          },
          {
            text: "وإن استُردّ ثمن رصيد، استعدنا ما يقابله منه، ولو كان قد استُخدم. وإن اعترضت على الدفع لدى مصرفك، حجزنا ذلك الرصيد إلى أن ينتهي الاعتراض، وأعدناه إن انتهى لصالحنا. وإن لم ينتهِ لصالحنا، لم نُعده، ولم يعد بإمكان ذلك الحساب شراء رصيد.",
          },
        ],
      },
      {
        id: "institutions",
        title: "الخطط التي توفّرها مؤسسة",
        clauses: [
          {
            text: "يمنح مفتاح التفعيل شخصًا واحدًا مقعدًا في خطة دفعت المؤسسة ثمنها. ويعمل المفتاح مرة واحدة. فلا تبعه ولا تنشره.",
          },
          {
            text: "ويستمر المقعد حتى التاريخ الذي دفعت المؤسسة إلى حينه. وبعده تتوقف خطتك مؤقتًا، ما لم تكن قد وافقت مسبقًا على مواصلتها ببطاقتك.",
          },
          {
            text: "ويستطيع مشرف المؤسسة أن يرى مقدار استخدامك لـEulen، ولا يرى محتواك أبدًا. وتبيّن {privacy} ما يراه بالتحديد.",
          },
          {
            text: "ويخضع دفع المؤسسة ومقاعدها لاتفاقها الخاص معنا. ويمكن للمؤسسات مراسلتنا على {institutions}.",
          },
        ],
      },
      {
        id: "sharing",
        title: "المجموعات الدراسية والمشاركة",
        clauses: [
          {
            text: "ما تشاركه مع مجموعة دراسية يستطيع أعضاؤها قراءته. فلا تشارك إلا ما يحق لك مشاركته.",
          },
          {
            text: "ومن شارك من الأعضاء في محادثة مشتركة يحتفظ بنسخة منها حين تتوقف مشاركتها أو حين يغادر.",
          },
          {
            text: "ويدير المجموعة مالكها، وله أن يزيل الأعضاء ويوقف مشاركة أي شيء فيها. ويجوز لنا أيضًا إزالة ما يخالف هذه الشروط من محتوى أو أعضاء.",
          },
        ],
      },
      {
        id: "other-services",
        title: "مواقع الآخرين وخدماتهم",
        clauses: [
          {
            text: "قد يحيلك Eulen إلى مصادر، ويبحث في الويب إن فعّلت ذلك، ويتصل بأدوات تختارها. وهذه يملكها آخرون يضعون شروطهم الخاصة. ولا سيطرة لنا عليها ولا نُسأل عنها.",
          },
        ],
      },
      {
        id: "our-rights",
        title: "ما هو ملك لنا",
        clauses: [
          {
            text: "Eulen نفسه، باسمه وشعاره وشخصيته وتصميمه وبرمجياته، ملك لنا أو لمن رخّص لنا باستخدامه. وتمنحك هذه الشروط حقًّا شخصيًّا في استخدام Eulen ما دام لك حساب، ولا شيء غير ذلك.",
          },
          {
            text: "وإن أرسلت إلينا فكرة أو تعليقًا عن Eulen، جاز لنا استخدامه بحرية دون أن يترتب لك علينا شيء.",
          },
        ],
        law: ["قانون حماية حق المؤلف رقم (٢٢) لسنة ١٩٩٢."],
      },
      {
        id: "service-changes",
        title: "تغيير Eulen",
        clauses: [
          {
            text: "نحسّن Eulen باستمرار، ويجوز لنا أن نضيف مزايا أو نغيّرها أو نزيلها. وقد يتوقف Eulen أحيانًا للصيانة أو بسبب عطل.",
          },
          {
            text: "وإن أجرينا تغييرًا جوهريًّا على Eulen أو على ما تتضمنه خطتك، راسلناك بالبريد الإلكتروني قبل ٣٠ يومًا على الأقل من سريانه. وإن لم تقبله، فلك أن تلغي خطتك وفق {#cancelling}.",
          },
        ],
      },
      {
        id: "ending",
        title: "إغلاق الحساب",
        clauses: [
          { text: "يمكنك التوقف عن استخدام Eulen وحذف حسابك في أي وقت من الإعدادات." },
          {
            text: "ويجوز لنا تعليق حسابك أو إغلاقه إن خالفت هذه الشروط مخالفة جسيمة أو متكررة، أو لم تدفع ما عليك، أو أوجب القانون ذلك. ونبيّن لك السبب ونمهلك وقتًا معقولًا لتصحيح الأمر، ما لم يكن تصحيحه غير ممكن، أو كان الانتظار يضر بأحد أو بـEulen أو يخالف القانون.",
          },
          {
            text: "ويجوز لنا أيضًا التوقف عن تقديم Eulen، كليًّا أو حيث تقيم، بإشعار نرسله إلى بريدك الإلكتروني قبل ٣٠ يومًا على الأقل.",
          },
          {
            text: "وإن أغلقنا حسابك أو توقفنا عن تقديم Eulen، فلا نردّ الجزء غير المستخدم مما دفعته. ويسري في ذلك {#cancelling}.",
          },
          {
            text: "وإن رأيت أننا أغلقنا حسابك خطأً، فراسلنا على {support} ليعيد شخص من فريقنا النظر في الأمر.",
          },
          {
            text: "وما وُضع من هذه الشروط ليبقى، مثل {#your-work} و{#our-rights} و{#responsibility} و{#disputes}، يظل ساريًا بعد إغلاق الحساب.",
          },
        ],
        law: ["القانون المدني رقم (٤٣) لسنة ١٩٧٦، المادة (٢٤٦)."],
      },
      {
        id: "responsibility",
        title: "ما نُسأل عنه",
        clauses: [
          {
            text: "نقدّم Eulen بعناية معقولة. ولا نعد بأن يكون متاحًا دائمًا أو خاليًا من الأعطال، ولا بأن تكون إجاباته صحيحة، ولا بأن يحقق لك استخدامه علامة أو نتيجة معيّنة.",
          },
          {
            text: "ولا نُسأل عن ضرر نشأ عن خطئك، أو عن اعتمادك على إجابة دون التحقق مما يهم فيها، أو عن سبب لا علاقة لنا به، كحادث خارج عن سيطرتنا أو خدمة لا نديرها.",
          },
          {
            text: "وحيث نُسأل عن الإخلال بهذه الشروط، يشمل التعويض الضرر الواقع فعلًا، ولا يشمل ما كنت ترجوه من ربح أو فرص.",
          },
          {
            text: "وحيث يجيز القانون تحديد المسؤولية، لا يتجاوز مجموع ما نلتزم به تجاهك عن كل ما يتصل بـEulen ما دفعته لنا خلال الأشهر الاثني عشر السابقة لوقوع الضرر. وإن كنت تستخدم Eulen مجانًا ولم تدفع لنا شيئًا خلال تلك المدة، فالحد صفر.",
          },
          {
            text: "وليس في هذه الشروط ما يحدّ من مسؤوليتنا عن الغش أو الخطأ الجسيم أو الفعل الضار أو يعفينا منها، ولا ما يُسقط حقًّا يمنحك إياه قانون حماية المستهلك أو أي قانون آخر ولا يجوز التنازل عنه.",
          },
        ],
        law: [
          "القانون المدني رقم (٤٣) لسنة ١٩٧٦، المواد (٢٦١) و(٢٧٠) و(٣٥٨) و(٣٦٣).",
          "قانون حماية المستهلك رقم (٧) لسنة ٢٠١٧، المواد (١٩) و(٢١) و(٢٢).",
        ],
      },
      {
        id: "changes",
        title: "تغيير هذه الشروط",
        clauses: [
          {
            text: "تحمل كل نسخة من هذه الشروط تاريخها. وإن أجرينا تغييرًا جوهريًّا، راسلناك بالبريد الإلكتروني قبل ٣٠ يومًا على الأقل من سريانه.",
          },
          {
            text: "وإن لم تقبل التغيير، فلك أن تلغي خطتك وتغلق حسابك قبل سريانه. وإن واصلت استخدام Eulen بعد سريانه، سرت عليك النسخة الجديدة.",
          },
        ],
        law: ["قانون حماية المستهلك رقم (٧) لسنة ٢٠١٧، المادة (٢٢/ب/٤)."],
      },
      {
        id: "disputes",
        title: "القانون، وتسوية النزاعات",
        clauses: [
          { text: "تخضع هذه الشروط لقوانين المملكة الأردنية الهاشمية." },
          {
            text: "وإن حدث خلاف، فراسلنا أولًا على {support}، فمعظم المشكلات يُحل بذلك. وليس هذا شرطًا للجوء إلى القضاء.",
          },
          {
            text: "وينعقد الاختصاص في المقام الأول للمحاكم المختصة في عمّان بالنظر في أي نزاع لم يُسوَّ. ولا يحدّ ذلك من حقك في رفع دعواك أمام أي محكمة أخرى يجيزها القانون الواجب التطبيق، ولا في الشكوى إلى جهة رسمية.",
          },
        ],
        law: [
          "القانون المدني رقم (٤٣) لسنة ١٩٧٦، المادة (٢٠).",
          "قانون أصول المحاكمات المدنية رقم (٢٤) لسنة ١٩٨٨، المادة (٢٧).",
          "قانون حماية المستهلك رقم (٧) لسنة ٢٠١٧، المادة (٢٢/ب/٧).",
        ],
      },
      {
        id: "general",
        title: "أحكام عامة",
        clauses: [
          {
            text: "هذه الشروط و{privacy} والسعر الذي تقبله حين تدفع هي كامل الاتفاق بيننا بشأن Eulen.",
          },
          {
            text: "وإن قضت محكمة ببطلان جزء من هذه الشروط، ظل الباقي ساريًا. وإن لم نستعمل حقًّا في حينه، فلا يعني ذلك تنازلنا عنه.",
          },
          {
            text: "ولا يجوز لك نقل هذا الاتفاق إلى غيرك. ويجوز لنا نقله إلى شركة تتولى Eulen، إن التزمت بهذه الشروط وأبلغناك أولًا.",
          },
          {
            text: "ونرسل الإشعارات إلى بريد حسابك الإلكتروني، فأبقِه محدَّثًا. وأرسل إشعاراتك إلى {support}، أو إلى {email} فيما يخص البيانات الشخصية.",
          },
        ],
        law: ["قانون المعاملات الإلكترونية رقم (١٥) لسنة ٢٠١٥، المادة (١٣)."],
      },
    ],
  },
};
