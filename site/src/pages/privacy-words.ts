import type { PrivacyWords } from "../components/privacy/Privacy";
import type { SiteLocale } from "../locales";

/*
 * Privacy and security's words (docs/design/53-site-privacy-and-security.md §3): approved by the founders on 2026-12-26,
 * in both languages, in Eulen's own voice. The Arabic is written on its own, in the
 * law's own terms, not translated line by line; if the two differ, the Arabic prevails (founder decision,
 * 2026-12-25).
 *
 * Every sentence is one the product bears out or one the founders decided on 2026-12-25 (the controller,
 * the address, the age, erasure on request, consent asked at sign-up, the Arabic prevailing), and every
 * provision named was read in the law's own text (§4 of the document lists each with its source).
 *
 * Two founder-instructed exceptions to CLAUDE.md §6 (founder instruction, 2026-12-25), recorded in §2
 * of the document so neither is mistaken for a defect:
 * - Jordan's laws are named directly, each by its name, number and year (against §6.2's rule on region).
 * - The kinds of company that work for Eulen are described, because the law asks that a person know who
 *   handles their data (against §6.1's rule on disclosure). No company is named, here or anywhere.
 *
 * Nothing here says whether what people write is used to train models: the founders have not confirmed
 * it, so the page is silent (founder decision, 2026-12-25).
 */

/** The address people write to about their data (founder decision, 2026-12-25). */
export const PRIVACY_EMAIL = "privacy@eulen.ai";

/** The day these words are from. A later version of the legal texts changes them (legal-versions.ts). */
export const PRIVACY_UPDATED = new Date(Date.UTC(2026, 11, 25));

export const PRIVACY_WORDS: Record<SiteLocale, PrivacyWords> = {
  en: {
    heading: { before: "What happens to ", marked: "your work", after: "" },
    lead: [
      "Your work stays yours. This page says what I keep when you use me, why I keep it, who can see it, and what you can do about it.",
      "Plain words come first. Under each part is the law it rests on.",
    ],
    updated: "Last updated {date}",
    short: {
      heading: "In short",
      answers: [
        {
          part: "keep",
          title: "What I keep",
          text: "What you ask, add and make, the details of your account, and what keeps Eulen safe. I keep it to do what you ask. I don't sell it or use it for advertising.",
        },
        {
          part: "memory",
          title: "What I remember, and how you change it",
          text: "Short facts about you and your studies, so you don't have to repeat yourself. They're listed in Settings, where you can change or forget any of them.",
        },
        {
          part: "export-and-delete",
          title: "Export and delete",
          text: "Download what you make as files, one item at a time. Deleting your account closes it at once and hides everything in it. To have what I hold erased, write to me, and I act within the time the law sets.",
        },
        {
          part: "institution",
          title: "If your institution provides your plan",
          text: "Its administrator sees your email address, the day you joined, and how much you use me. Never what you ask, write or add.",
        },
        {
          part: "paying",
          title: "Paying",
          text: "You pay on a secure page run by a payment company. Your card's full number and its security code never reach me.",
        },
        {
          part: "rights",
          title: "Asking me about your data",
          text: "Write to {email} to see, correct, move or erase your data, or to object to how I use it. The law gives me 15 working days to act, and asking costs nothing.",
        },
      ],
    },
    full: {
      heading: "In full",
      contents: "On this page",
      law: "In the law",
      parts: [
        {
          id: "who",
          title: "Who is responsible",
          blocks: [
            {
              kind: "text",
              text: "Eulen is made and run by Aimware Labs, a company registered in the Hashemite Kingdom of Jordan under the legal name and number below. Where this page says “I”, it means Eulen as Aimware Labs runs it, and Aimware Labs answers for what is said here.",
            },
            {
              kind: "text",
              text: "Under Jordanian law, Aimware Labs is the Controller of your personal data: the one that has your data in its custody.",
            },
            {
              kind: "terms",
              rows: [
                { term: "Legal name", text: "Masar Al-Hadaf for Software (مسار الهدف للبرمجيات)" },
                { term: "Registration number", text: "84584" },
                {
                  term: "Address",
                  text: "Apartment 7, Floor 5, Building 1, Tla' Al-Ali-17, Tla' Al-Ali, Amman, Jordan",
                },
              ],
            },
            { kind: "text", text: "For anything about your data, write to {email}." },
          ],
          law: ["Personal Data Protection Law No. 24 of 2023, Article 2: “the Controller”."],
        },
        {
          id: "keep",
          title: "What I keep, and why",
          blocks: [
            {
              kind: "text",
              text: "I keep what I need to do what you ask, to keep Eulen safe, and to meet the law.",
            },
            {
              kind: "terms",
              rows: [
                {
                  term: "Your account",
                  text: "Your email address and how you sign in. The name you choose and your picture. Your language and your time zone. What you tell me about your studies: your role, the country where you study or work, your university, your major and your year, and where you live if you add it. If you sign in with another account, I receive your email address from it, and its picture if it has one.",
                },
                {
                  term: "What you bring and what we make",
                  text: "Your questions and my answers. The files you add and the text I read from them. Your documents, spreadsheets and slides. Your flashcards and how your reviews went. Your courses, your exam dates, your tasks and what they found. Your study groups and what you share with them. The ratings and notes you send me about an answer.",
                },
                {
                  term: "What I remember",
                  text: "Short facts about you and your studies. The next part is about them.",
                },
                {
                  term: "Your studying, counted",
                  text: "The days you studied, how many answers, cards and pages, your streaks, the page you stopped on in each file, and a short weekly recap written from what you did.",
                },
                {
                  term: "Your plan and payments",
                  text: "Which plan you have, when it renews or ends, how much of it you've used, and the payment company's record of each payment.",
                },
                {
                  term: "What keeps Eulen safe",
                  text: "The internet address your device connects from and the network it belongs to. When an account is created, a signature worked out from the browser, of which I keep only a code and not the details behind it. Technical records of requests and reports of errors, which leave out what you wrote.",
                },
              ],
            },
            { kind: "heading", text: "Why I keep it" },
            {
              kind: "list",
              items: [
                "To do what you ask: to answer you, read your files, keep your work where you left it, run your tasks and tell you what you asked to be told. Eulen can't be provided to you without this, so it rests on our agreement with you and needs no separate consent.",
                "To keep Eulen and its accounts safe: to check that a person is creating an account, to stop misuse, and to find and fix faults.",
                "To meet the law: to keep the records a business must keep, and to answer an authority when the law requires it.",
                "To make Eulen better: the Eulen team reads the ratings and notes you choose to send about an answer, and counts how Eulen is used.",
                "With your consent, where the law asks for it: when you create your account, I ask you to agree to this page and to your data being processed outside the Kingdom.",
              ],
            },
            {
              kind: "text",
              text: "I don't sell your data. I don't use it for advertising, and I don't pass it to anyone for their marketing.",
            },
            {
              kind: "text",
              text: "I send you emails about your account, such as confirmation links and codes. Every other email is one you can switch off, in Settings or from the email itself. I send no marketing email.",
            },
            {
              kind: "text",
              text: "I don't ask you for sensitive information, such as your health or your beliefs. What you choose to put in a question or a file is handled like the rest of your work.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Articles 5, 6(a)(5), 6(a)(7), 6(a)(9), 8 and 14(a)(3).",
            "Regulation No. 68 of 2025 Organising the Rights of the Data Subject, Article 6(a).",
          ],
        },
        {
          id: "memory",
          title: "What I remember",
          blocks: [
            {
              kind: "text",
              text: "As we talk, I keep short facts about you and your studies, such as your major or how you like things explained, so that you don't have to repeat yourself. I work them out from what you write to me, and you can tell me things to remember yourself.",
            },
            {
              kind: "text",
              text: "Everything I use is listed in Settings, under Memory. Change a fact, add one, or forget one. Forgetting a fact erases it for good, at once.",
            },
            { kind: "text", text: "Each answer shows when it used what I remember." },
            {
              kind: "text",
              text: "When I replace a fact with a newer one myself, I stop using the old one and keep it as a record of what changed. It isn't shown in the list, and it is erased with the rest when you ask me to erase your data.",
            },
            { kind: "text", text: "Memory can't be switched off as a whole." },
            {
              kind: "text",
              text: "Memory is what I work out about you from what you write. I use it to shape my answers to you, and for nothing else: it doesn't change your plan, its price or what you're allowed to do. You can object to it by writing to {email}.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Article 2: “profiling”; Articles 4(b)(3), 4(b)(5), 4(b)(6) and 9(f).",
          ],
        },
        {
          id: "who-sees",
          title: "Who sees it",
          blocks: [
            { kind: "heading", text: "People you share with" },
            {
              kind: "text",
              text: "Nobody else sees your conversations, files or documents unless you share them. When you join a study group, its members see your name, your picture and when you're online, and can read what you share with the group. You can choose to appear offline. Members who wrote in a shared conversation keep a copy of it when you stop sharing it or leave.",
            },
            { kind: "heading", text: "The Eulen team" },
            {
              kind: "text",
              text: "People at Aimware Labs may open what is in an account only when the work needs it: to fix a problem you report, to answer a request about your data, to look into misuse, or because the law requires it. They are bound to keep it confidential. When a copy of an account's data is taken, who took it and why is recorded. The team reads the ratings and notes you send about an answer.",
            },
            { kind: "heading", text: "Companies that work for me" },
            {
              kind: "text",
              text: "Some of the work of running Eulen is done by other companies, under contract, on my instructions, and only to provide Eulen. These are the kinds, and what each does:",
            },
            {
              kind: "list",
              items: [
                "Hosting: the computers Eulen runs on, and where your work and your files are stored.",
                "Answering: the systems that help me write answers and read the text, pictures and recordings in your files. They receive what an answer needs: your question, the parts of your files and of our conversation it draws on, what I remember about you, and what you told me about your studies.",
                "Searching: when I look for sources, a search service receives the search words, and never who you are. I search the web only if you turn that on in Settings.",
                "Paying: a payment company takes your payment on its own page and tells me the result.",
                "Email: a delivery service sends you the emails about your account and the notifications you chose.",
                "Signing in: if you choose to sign in with another account, the company behind that account confirms who you are.",
                "Protecting and counting: one service checks that a person, not a program, is creating an account. One can receive reports of errors, with what you wrote removed. One counts how Eulen is used, by account number and without what you wrote.",
                "Tools you connect: if you connect a reference manager, I read your references from it with the permission you give, and you can disconnect it at any time.",
              ],
            },
            { kind: "heading", text: "Outside the Kingdom" },
            {
              kind: "text",
              text: "Eulen runs on computers outside the Hashemite Kingdom of Jordan, and the companies above work outside it too, so your data is processed outside the Kingdom. Some of the countries involved do not give personal data the level of protection that Jordanian law sets. That is why I ask for your consent to this when you create your account.",
            },
            { kind: "heading", text: "When the law requires it" },
            {
              kind: "text",
              text: "I give information to a court, a public prosecutor or another authority only where Jordanian law requires or allows it, and then only what is asked for and no more than is needed.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Articles 9(d), 13, 14 and 15(a)(5).",
            "Regulation No. 28 of 2025 on the Disclosure of Data, Articles 3 and 4.",
            "Cybercrimes Law No. 17 of 2023, Article 33.",
            "Cybersecurity Law No. 16 of 2019, Article 8.",
          ],
        },
        {
          id: "how-long",
          title: "How long I keep it",
          blocks: [
            {
              kind: "text",
              text: "I keep what is in your account for as long as you have the account, because I need it to do what you ask.",
            },
            {
              kind: "text",
              text: "Some things go sooner. A file I prepare for you to download is removed after 7 days. A fact you forget, a set of flashcards, an exam date or a rating you delete is erased at once.",
            },
            {
              kind: "text",
              text: "Other things you remove are put away and not erased, so that you can bring them back: an archived conversation, a deleted message, a file removed from your Library, a deleted document. They stay until you ask me to erase them.",
            },
            {
              kind: "text",
              text: "After you delete your account, what I hold stays, hidden from everyone, so that misuse can still be looked into and the law met, until you ask me to erase it.",
            },
            {
              kind: "text",
              text: "Some records the law requires me to keep whatever happens, such as records of plans and payments, for the periods the Commercial Law and the Income Tax Law set.",
            },
            {
              kind: "text",
              text: "What no longer identifies anyone, such as counts of how Eulen is used, I may keep.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Articles 9(c) and 10.",
            "Instructions on Security, Technical and Organisational Measures of 2025, Article 7.",
            "Commercial Law No. 12 of 1966, Article 19.",
            "Income Tax Law No. 34 of 2014, Article 23.",
          ],
        },
        {
          id: "export-and-delete",
          title: "Export and delete",
          blocks: [
            { kind: "heading", text: "Export" },
            {
              kind: "text",
              text: "You can download what you make, one item at a time: a document as a Word or PDF file, a spreadsheet, slides, a set of flashcards, your references, your exam dates as a calendar file, and a report from a conversation.",
            },
            {
              kind: "text",
              text: "For a copy of everything I hold about you, write to {email}.",
            },
            { kind: "heading", text: "Delete" },
            {
              kind: "text",
              text: "You can delete your account in Settings. It closes at once: you're signed out, the same sign-in no longer opens it, and it can't be brought back. Everything in it disappears from view: yours, other people's, and my answers. You leave your study groups, and a paid plan ends when the period you paid for ends, with no refund.",
            },
            {
              kind: "text",
              text: "Deleting your account doesn't by itself erase what I hold. A few things are erased straight away: your picture, your connections to reference managers, and your place in study groups.",
            },
            {
              kind: "text",
              text: "To have the rest erased, write to {email} from the address you signed in with. I erase it, or make it anonymous so that it can no longer be traced to you, within 15 working days, counted from the day after your request reaches me. If I need longer for a good reason, the law lets me extend that once, by the same period, and I tell you why.",
            },
            {
              kind: "text",
              text: "Three things stay: records the law requires me to keep, such as records of payments; the copies that members of your study groups hold of conversations they took part in; and what no longer identifies you.",
            },
            {
              kind: "text",
              text: "I also ask every company that handled your data for me to erase it. If I can't confirm that one of them has, I tell you which one and how to reach it.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Articles 4(b)(1), 4(b)(5), 4(b)(7) and 10.",
            "Regulation No. 68 of 2025 Organising the Rights of the Data Subject, Articles 2, 3(b) and 4.",
            "Instructions on Security, Technical and Organisational Measures of 2025, Article 7.",
          ],
        },
        {
          id: "institution",
          title: "If your institution provides your plan",
          blocks: [
            {
              kind: "text",
              text: "If you join with a key from your university or another institution, one person there, its administrator, can see three things about your seat: the email address you sign in with, the day you activated the key, and how much you use me on that seat.",
            },
            {
              kind: "text",
              text: "The administrator can download that list as a file, and each download is recorded.",
            },
            {
              kind: "text",
              text: "The administrator never sees what you ask, write or add: no conversation, no file, no document, and nothing I remember about you.",
            },
            {
              kind: "text",
              text: "Once it receives this information, your institution answers for what it does with it, under the same duties the law puts on me.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Article 2: “the Recipient”; Article 14.",
          ],
        },
        {
          id: "paying",
          title: "Paying",
          blocks: [
            {
              kind: "text",
              text: "You pay on a secure page run by a payment company, and you manage your card there too. Your card's full number and its security code never reach me.",
            },
            {
              kind: "text",
              text: "What I keep is your plan, when it renews or ends, and the payment company's record of each payment. That record can include your name and billing address as you entered them on the payment page, the kind of card, and its last four digits.",
            },
            {
              kind: "text",
              text: "I keep these records for as long as the law requires a business to keep its books.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Articles 6(a)(5) and 15(a)(6).",
            "Commercial Law No. 12 of 1966, Article 19.",
            "Income Tax Law No. 34 of 2014, Article 23.",
          ],
        },
        {
          id: "protection",
          title: "How it is protected",
          blocks: [
            {
              kind: "list",
              items: [
                "Everything that travels between your device and me goes over an encrypted connection.",
                "Every request is checked against your account before it reaches your work, so one person's work isn't shown to another.",
                "Your files are kept in private storage. A link to a file works for a few minutes, and only for the person allowed to open it.",
                "A file you add is checked for what it really is, and it is never run.",
                "The permissions you give me for a tool you connect are stored encrypted.",
                "Changing your email address has to be confirmed from both the old address and the new one. Changing your password from a sign-in more than a day old needs a code sent to your email.",
                "You can sign out all your other devices from Settings.",
                "I don't write what you ask or add into my technical records.",
              ],
            },
            { kind: "heading", text: "If something goes wrong" },
            {
              kind: "text",
              text: "If the security of your data is breached in a way likely to cause you serious harm, I tell you within 24 hours of finding out, with what you can do to protect yourself, and I report it to the Personal Data Protection Unit within 72 hours. I report incidents that threaten cybersecurity to the National Cyber Security Center, as the Cybersecurity Law requires.",
            },
            {
              kind: "text",
              text: "If you find a weakness in Eulen's security, write to {email}.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Articles 8(a), 8(b), 9(e) and 20.",
            "Instructions on Security, Technical and Organisational Measures of 2025.",
            "Cybersecurity Law No. 16 of 2019, Article 8.",
          ],
        },
        {
          id: "device",
          title: "On your device",
          blocks: [
            {
              kind: "text",
              text: "I set no cookies in your browser. Neither this site nor the app carries advertising, or code that follows you across other sites.",
            },
            {
              kind: "text",
              text: "The check that a person is creating an account is run by another company's tool on the account pages, and it may keep data of its own in your browser for a short time.",
            },
            {
              kind: "text",
              text: "Your browser keeps a few things so that Eulen works: that you're signed in, until you sign out; your choices of language, appearance and sound; and what you were writing, until it's sent or you sign out.",
            },
            {
              kind: "text",
              text: "It also keeps, even after you sign out, the page you stopped on in each file, by the file's number and never by its name or its words. Clearing your browser's data for Eulen removes all of this.",
            },
            {
              kind: "text",
              text: "I don't ask for your location, your camera or your microphone, and I don't send notifications through your browser.",
            },
            {
              kind: "text",
              text: "Your time zone is read from your device once, so that your days and reminders follow your clock. After that, only you change it.",
            },
            {
              kind: "text",
              text: "This site remembers on your device that you've visited before, to greet you properly. It sends that nowhere.",
            },
          ],
          law: ["Personal Data Protection Law No. 24 of 2023, Article 9(a)."],
        },
        {
          id: "rights",
          title: "Your rights, and asking me about your data",
          blocks: [
            {
              kind: "text",
              text: "The law gives you these rights over your personal data. Using them costs nothing.",
            },
            {
              kind: "terms",
              rows: [
                {
                  term: "To know, and to get a copy",
                  text: "To know what I hold about you, to see it, and to get a copy of it.",
                },
                {
                  term: "To withdraw consent",
                  text: "To take back a consent you gave, at any time, by writing to {email}. Taking it back doesn't undo what was done before, and it doesn't stop what rests on another legal ground. Eulen can't run without processing outside the Kingdom, so taking that consent back means closing your account.",
                },
                {
                  term: "To correct",
                  text: "To correct, complete or update what I hold. Most of it you can change yourself in Settings.",
                },
                {
                  term: "To limit",
                  text: "To have the processing of your data kept to a specific scope.",
                },
                {
                  term: "To erase",
                  text: "To have your data erased or made anonymous, as the law provides. “Export and delete” says how.",
                },
                {
                  term: "To object",
                  text: "To object to the processing of your data, or to what I work out about you, when it isn't necessary for its purpose, goes beyond what that purpose needs, or is discriminatory, unfair or against the law.",
                },
                {
                  term: "To move",
                  text: "To have a copy of your data passed to another party that will be responsible for it.",
                },
                {
                  term: "To be told of a breach",
                  text: "To know of any breach of the security of your data.",
                },
              ],
            },
            { kind: "heading", text: "How to ask" },
            {
              kind: "text",
              text: "Write to {email} from the email address of your account, and say what you're asking for. I confirm that I've received it. I may ask you to show that the request is yours, or to complete a short form, as the law provides.",
            },
            {
              kind: "text",
              text: "I act within 15 working days, counted from the day after your request reaches me. If I need longer for a good reason, the law lets me extend that once, by the same period, and I tell you why.",
            },
            {
              kind: "text",
              text: "If a disability makes asking harder, tell me what you need and I'll arrange it.",
            },
            { kind: "heading", text: "If you want to complain" },
            {
              kind: "text",
              text: "Write to {email} and say that it is a complaint. I give it a reference number and answer within 10 days, counted from the day after you send it, in plain words.",
            },
            {
              kind: "text",
              text: "If my answer doesn't satisfy you, or the 10 days pass without one, you can take your complaint to the Personal Data Protection Unit at the Ministry of Digital Economy and Entrepreneurship. You can always go to the courts.",
            },
          ],
          law: [
            "Personal Data Protection Law No. 24 of 2023, Articles 4, 8(c), 8(d) and 8(f).",
            "Regulation No. 68 of 2025 Organising the Rights of the Data Subject, Articles 3, 7 and 8.",
            "Regulation No. 95 of 2025 Organising the Work of the Personal Data Protection Unit, Article 4.",
          ],
        },
        {
          id: "age",
          title: "Age",
          blocks: [
            {
              kind: "text",
              text: "Eulen is for people aged 18 or over, the age at which Jordanian law gives a person full capacity to act for themselves. When you create your account, I ask you to confirm that you are.",
            },
            {
              kind: "text",
              text: "If you're under 18, please don't create an account. If I learn that an account belongs to someone under 18, I close it.",
            },
          ],
          law: [
            "Civil Code No. 43 of 1976, Article 43.",
            "Personal Data Protection Law No. 24 of 2023, Article 5(a)(4).",
          ],
        },
        {
          id: "laws",
          title: "The laws this page follows",
          blocks: [
            {
              kind: "text",
              text: "These are the laws of the Hashemite Kingdom of Jordan that this page rests on, each as amended.",
            },
            {
              kind: "terms",
              rows: [
                {
                  term: "The Constitution of the Hashemite Kingdom of Jordan",
                  original: "دستور المملكة الأردنية الهاشمية",
                  text: "Protects private life and the confidentiality of communications (Articles 7 and 18).",
                },
                {
                  term: "Personal Data Protection Law No. 24 of 2023",
                  original: "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣",
                  text: "The main law: when personal data may be processed, your rights, and my duties as Controller.",
                },
                {
                  term: "Regulation No. 68 of 2025 Organising the Rights of the Data Subject",
                  original: "نظام تنظيم حقوق الشخص المعني رقم (٦٨) لسنة ٢٠٢٥",
                  text: "How you use your rights, the time I have to act, and how complaints are handled.",
                },
                {
                  term: "Regulation No. 28 of 2025 on the Disclosure of Data",
                  original: "نظام الإفصاح عن البيانات رقم (٢٨) لسنة ٢٠٢٥",
                  text: "When data may be disclosed, and to whom.",
                },
                {
                  term: "Regulation No. 95 of 2025 Organising the Work of the Personal Data Protection Unit",
                  original:
                    "نظام تنظيم آليات وإجراءات عمل وحدة حماية البيانات الشخصية رقم (٩٥) لسنة ٢٠٢٥",
                  text: "How the Unit receives complaints and looks into them.",
                },
                {
                  term: "Instructions on Security, Technical and Organisational Measures of 2025",
                  original: "تعليمات التدابير الأمنية والتقنية والتنظيمية لسنة ٢٠٢٥",
                  text: "The measures a Controller takes to protect data, and how erasure is done.",
                },
                {
                  term: "Cybersecurity Law No. 16 of 2019",
                  original: "قانون الأمن السيبراني رقم (١٦) لسنة ٢٠١٩",
                  text: "Reporting security incidents to the National Cyber Security Center.",
                },
                {
                  term: "Cybercrimes Law No. 17 of 2023",
                  original: "قانون الجرائم الإلكترونية رقم (١٧) لسنة ٢٠٢٣",
                  text: "Makes unlawful access to systems and data a crime, and sets the orders a public prosecutor or a court may give.",
                },
                {
                  term: "Electronic Transactions Law No. 15 of 2015",
                  original: "قانون المعاملات الإلكترونية رقم (١٥) لسنة ٢٠١٥",
                  text: "Gives electronic records, and agreements made electronically, their legal effect.",
                },
                {
                  term: "Commercial Law No. 12 of 1966",
                  original: "قانون التجارة رقم (١٢) لسنة ١٩٦٦",
                  text: "How long a business keeps its books (Article 19).",
                },
                {
                  term: "Income Tax Law No. 34 of 2014",
                  original: "قانون ضريبة الدخل رقم (٣٤) لسنة ٢٠١٤",
                  text: "How long tax records are kept (Article 23).",
                },
                {
                  term: "Civil Code No. 43 of 1976",
                  original: "القانون المدني رقم (٤٣) لسنة ١٩٧٦",
                  text: "The age of full capacity (Article 43).",
                },
              ],
            },
          ],
          law: ["Personal Data Protection Law No. 24 of 2023, Article 8(c)."],
        },
        {
          id: "changes",
          title: "Changes, and which text prevails",
          blocks: [
            {
              kind: "text",
              text: "When this page changes, the date at its top changes with it. If a change affects what I do with your data in a way that matters, I tell you before it takes effect, and where the law requires your consent, I ask for it.",
            },
            {
              kind: "text",
              text: "This page is written in Arabic and in English. If the two differ, the Arabic text prevails.",
            },
            {
              kind: "text",
              text: "This page explains. The Privacy Policy and the Terms are the legal texts: where this page and they differ, they prevail.",
            },
          ],
          law: ["Personal Data Protection Law No. 24 of 2023, Articles 5(b)(2) and 8(c)."],
        },
      ],
    },
    texts: {
      heading: "The legal texts",
      text: "This page is the plain account. These are the texts themselves.",
      links: [
        { label: "Privacy policy", href: "/privacy" },
        { label: "Terms", href: "/terms" },
      ],
    },
  },
  ar: {
    heading: { before: "ماذا يحدث ", marked: "لعملك", after: "" },
    lead: [
      "عملك يبقى لك. تبيّن هذه الصفحة ما أحتفظ به حين تستخدمني، ولماذا أحتفظ به، ومن يستطيع رؤيته، وما الذي يمكنك فعله بشأنه.",
      "الكلام الواضح أولًا، وتحت كل جزء النص القانوني الذي يستند إليه.",
    ],
    updated: "آخر تحديث: {date}",
    short: {
      heading: "باختصار",
      answers: [
        {
          part: "keep",
          title: "ما أحتفظ به",
          text: "ما تسأل عنه وما تضيفه وما تصنعه، وبيانات حسابك، وما يحفظ أمان Eulen. أحتفظ به لأنفّذ ما تطلبه. ولا أبيعه ولا أستخدمه في الإعلانات.",
        },
        {
          part: "memory",
          title: "ما أتذكّره، وكيف تغيّره",
          text: "معلومات قصيرة عنك وعن دراستك، كي لا تكرّر ما قلته. تجدها في الإعدادات، وهناك تعدّل أيًّا منها أو تحذفه.",
        },
        {
          part: "export-and-delete",
          title: "التصدير والحذف",
          text: "نزّل ما تصنعه في ملفات، كل عنصر على حدة. وحذف حسابك يغلقه فورًا ويخفي كل ما فيه. ولمحو ما أحتفظ به راسلني، فأنفّذ ذلك خلال المدة التي يحددها القانون.",
        },
        {
          part: "institution",
          title: "إن كانت مؤسستك هي من توفّر خطتك",
          text: "يرى مشرفها بريدك الإلكتروني، ويوم انضمامك، ومقدار استخدامك لي. ولا يرى أبدًا ما تسأل عنه أو تكتبه أو تضيفه.",
        },
        {
          part: "paying",
          title: "الدفع",
          text: "تدفع في صفحة آمنة تديرها شركة دفع. ولا يصلني رقم بطاقتك كاملًا ولا رمز أمانها.",
        },
        {
          part: "rights",
          title: "أن تسألني عن بياناتك",
          text: "راسلني على {email} لتطّلع على بياناتك أو تصحّحها أو تنقلها أو تطلب محوها، أو لتعترض على استخدامي لها. يمنحني القانون ١٥ يوم عمل للتنفيذ، ولا يكلّفك الطلب شيئًا.",
        },
      ],
    },
    full: {
      heading: "بالتفصيل",
      contents: "في هذه الصفحة",
      law: "في القانون",
      parts: [
        {
          id: "who",
          title: "من المسؤول",
          blocks: [
            {
              kind: "text",
              text: "Eulen من صنع شركة Aimware Labs وإدارتها، وهي شركة مسجّلة في المملكة الأردنية الهاشمية بالاسم القانوني والرقم المبيّنين أدناه. وحيثما قلتُ «أنا» في هذه الصفحة فالمقصود Eulen كما تديره Aimware Labs، وهي من تُسأل عمّا يرد هنا.",
            },
            {
              kind: "text",
              text: "وبموجب القانون الأردني، Aimware Labs هي «المسؤول» عن بياناتك الشخصية، أي الجهة التي تكون بياناتك في عهدتها.",
            },
            {
              kind: "terms",
              rows: [
                { term: "الاسم القانوني", text: "مسار الهدف للبرمجيات" },
                { term: "رقم التسجيل", text: "٨٤٥٨٤" },
                {
                  term: "العنوان",
                  text: "الأردن، عمّان، تلاع العلي، تلاع العلي-١٧، بناية ١، طابق ٥، شقة ٧",
                },
              ],
            },
            { kind: "text", text: "لكل ما يتعلق ببياناتك، راسلني على {email}." },
          ],
          law: ["قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادة (٢): تعريف «المسؤول»."],
        },
        {
          id: "keep",
          title: "ما أحتفظ به، ولماذا",
          blocks: [
            {
              kind: "text",
              text: "أحتفظ بما أحتاج إليه لأنفّذ ما تطلبه، ولأحفظ أمان Eulen، ولألتزم بالقانون.",
            },
            {
              kind: "terms",
              rows: [
                {
                  term: "حسابك",
                  text: "بريدك الإلكتروني وطريقة تسجيل دخولك. الاسم الذي تختاره وصورتك. لغتك ومنطقتك الزمنية. وما تخبرني به عن دراستك: صفتك، والبلد الذي تدرس أو تعمل فيه، وجامعتك، وتخصصك، وسنتك الدراسية، ومكان إقامتك إن أضفته. وإن سجّلت الدخول بحساب آخر، وصلني منه بريدك الإلكتروني، وصورته إن كانت له صورة.",
                },
                {
                  term: "ما تحضره وما نصنعه معًا",
                  text: "أسئلتك وإجاباتي. الملفات التي تضيفها والنص الذي أقرؤه منها. مستنداتك وجداولك وشرائحك. بطاقاتك التعليمية ونتائج مراجعتك لها. مقرراتك ومواعيد اختباراتك ومهامك وما توصّلت إليه. مجموعاتك الدراسية وما تشاركه معها. والتقييمات والملاحظات التي ترسلها إليّ عن إجابة.",
                },
                {
                  term: "ما أتذكّره",
                  text: "معلومات قصيرة عنك وعن دراستك، ويتناولها الجزء التالي.",
                },
                {
                  term: "دراستك بالأرقام",
                  text: "الأيام التي درست فيها، وعدد الإجابات والبطاقات والصفحات، وأيام دراستك المتتالية، والصفحة التي توقفت عندها في كل ملف، وملخّص أسبوعي قصير يُكتب مما فعلته.",
                },
                {
                  term: "خطتك ومدفوعاتك",
                  text: "خطتك، وموعد تجديدها أو انتهائها، ومقدار ما استخدمته منها، وسجلّ كل عملية دفع كما تبلغني به شركة الدفع.",
                },
                {
                  term: "ما يحفظ أمان Eulen",
                  text: "عنوان الإنترنت الذي يتصل منه جهازك والشبكة التي ينتمي إليها. وعند إنشاء حساب، بصمة تُستخرج من المتصفح، لا أحتفظ منها إلا برمز دون التفاصيل التي بُني عليها. وسجلات تقنية للطلبات وتقارير عن الأخطاء، تخلو مما كتبته.",
                },
              ],
            },
            { kind: "heading", text: "لماذا أحتفظ به" },
            {
              kind: "list",
              items: [
                "لأنفّذ ما تطلبه: أن أجيبك، وأقرأ ملفاتك، وأحفظ عملك حيث تركته، وأنفّذ مهامك، وأبلغك بما طلبت أن تُبلَّغ به. ولا يمكن تقديم Eulen لك دون ذلك، فهو يستند إلى اتفاقنا معك ولا يحتاج إلى موافقة مستقلة.",
                "لأحفظ أمان Eulen وحساباته: أن أتحقق من أن من ينشئ الحساب شخص حقيقي، وأمنع إساءة الاستخدام، وأكتشف الأعطال وأصلحها.",
                "لألتزم بالقانون: أن أحفظ السجلات التي يجب على كل منشأة حفظها، وأستجيب للجهات المختصة حين يوجب القانون ذلك.",
                "لأجعل Eulen أفضل: يقرأ فريق Eulen التقييمات والملاحظات التي تختار إرسالها عن إجابة، ويُحصي كيف يُستخدم Eulen.",
                "بموافقتك حيث يشترطها القانون: عند إنشاء حسابك أطلب موافقتك على هذه الصفحة وعلى معالجة بياناتك خارج المملكة.",
              ],
            },
            {
              kind: "text",
              text: "لا أبيع بياناتك، ولا أستخدمها في الإعلانات، ولا أسلّمها لأحد لأغراضه التسويقية.",
            },
            {
              kind: "text",
              text: "أرسل إليك رسائل بريدية عن حسابك، مثل روابط التأكيد والرموز. وكل رسالة غيرها يمكنك إيقافها، من الإعدادات أو من الرسالة نفسها. ولا أرسل رسائل تسويقية.",
            },
            {
              kind: "text",
              text: "لا أطلب منك بيانات حساسة، كحالتك الصحية أو معتقداتك. وما تختار أن تضعه منها في سؤال أو ملف يُعامل كسائر عملك.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المواد (٥) و(٦/أ/٥) و(٦/أ/٧) و(٦/أ/٩) و(٨) و(١٤/أ/٣).",
            "نظام تنظيم حقوق الشخص المعني رقم (٦٨) لسنة ٢٠٢٥، المادة (٦/أ).",
          ],
        },
        {
          id: "memory",
          title: "ما أتذكّره",
          blocks: [
            {
              kind: "text",
              text: "أثناء حديثنا أحتفظ بمعلومات قصيرة عنك وعن دراستك، كتخصصك أو طريقة الشرح التي تفضّلها، كي لا تكرّر ما قلته. أستخلصها مما تكتبه لي، ويمكنك أن تخبرني بنفسك بما تريدني أن أتذكّره.",
            },
            {
              kind: "text",
              text: "كل ما أستعين به مُدرج في الإعدادات، في قسم «الذاكرة». عدّل أي معلومة، أو أضف معلومة، أو احذفها. والحذف يمحوها نهائيًّا وفورًا.",
            },
            { kind: "text", text: "وتبيّن كل إجابة متى استعانت بما أتذكّره." },
            {
              kind: "text",
              text: "وحين أستبدل أنا معلومة بأحدث منها، أتوقف عن استخدام القديمة وأحتفظ بها سجلًّا لما تغيّر. لا تظهر في القائمة، وتُمحى مع سائر بياناتك حين تطلب محوها.",
            },
            { kind: "text", text: "ولا يمكن إيقاف الذاكرة كلّها." },
            {
              kind: "text",
              text: "الذاكرة هي ما أستنتجه عنك مما تكتبه. أستعين به في صياغة إجاباتي لك لا غير: فلا يغيّر خطتك ولا سعرها ولا ما يُتاح لك. ولك أن تعترض عليه بمراسلتي على {email}.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادة (٢): تعريف «التشخيص»، والمواد (٤/ب/٣) و(٤/ب/٥) و(٤/ب/٦) و(٩/و).",
          ],
        },
        {
          id: "who-sees",
          title: "من يرى بياناتك",
          blocks: [
            { kind: "heading", text: "من تشاركهم" },
            {
              kind: "text",
              text: "لا يرى أحد غيرك محادثاتك أو ملفاتك أو مستنداتك ما لم تشاركها. وحين تنضم إلى مجموعة دراسية، يرى أعضاؤها اسمك وصورتك ومتى تكون متصلًا، ويستطيعون قراءة ما تشاركه مع المجموعة. ويمكنك أن تختار الظهور غير متصل. ومن كتب من الأعضاء في محادثة مشتركة يحتفظ بنسخة منها حين توقف مشاركتها أو تغادر.",
            },
            { kind: "heading", text: "فريق Eulen" },
            {
              kind: "text",
              text: "لا يجوز للعاملين في Aimware Labs فتح ما في حسابٍ إلا حين يقتضي العمل ذلك: لإصلاح مشكلة أبلغت عنها، أو للرد على طلب يخص بياناتك، أو للتحقق من إساءة استخدام، أو لأن القانون يوجب ذلك. وهم ملزمون بالحفاظ على سريته. وحين تؤخذ نسخة من بيانات حساب، يُسجَّل من أخذها ولماذا. ويقرأ الفريق التقييمات والملاحظات التي ترسلها عن إجابة.",
            },
            { kind: "heading", text: "شركات تعمل لحسابي" },
            {
              kind: "text",
              text: "تؤدّي شركات أخرى جزءًا من العمل اللازم لتشغيل Eulen، بموجب عقود، ووفق تعليماتي، ولغرض تقديم Eulen فقط. وهذه أنواعها وما يقوم به كل نوع:",
            },
            {
              kind: "list",
              items: [
                "الاستضافة: الحواسيب التي يعمل عليها Eulen، وحيث يُخزَّن عملك وملفاتك.",
                "الإجابة: الأنظمة التي تساعدني في كتابة الإجابات وفي قراءة ما في ملفاتك من نصوص وصور وتسجيلات. يصلها ما تحتاج إليه الإجابة: سؤالك، وما تستند إليه من ملفاتك ومن محادثتنا، وما أتذكّره عنك، وما أخبرتني به عن دراستك.",
                "البحث: حين أبحث عن مصادر، تصل كلمات البحث إلى خدمة بحث، ولا يصلها أبدًا من أنت. ولا أبحث في الويب إلا إذا فعّلت ذلك في الإعدادات.",
                "الدفع: شركة دفع تستوفي المبلغ في صفحتها وتبلغني بالنتيجة.",
                "البريد: خدمة إرسال توصل إليك رسائل حسابك والإشعارات التي اخترتها.",
                "تسجيل الدخول: إن اخترت الدخول بحساب آخر، تؤكد الشركة صاحبة ذلك الحساب هويتك.",
                "الحماية والإحصاء: خدمة تتحقق من أن من ينشئ الحساب شخص لا برنامج. وخدمة قد تتلقى تقارير الأخطاء بعد حذف ما كتبته منها. وخدمة تُحصي كيف يُستخدم Eulen، برقم الحساب ودون ما كتبته.",
                "الأدوات التي تربطها: إن ربطت برنامجًا لإدارة المراجع، قرأت مراجعك منه بالإذن الذي تمنحه، ويمكنك فصله في أي وقت.",
              ],
            },
            { kind: "heading", text: "خارج المملكة" },
            {
              kind: "text",
              text: "يعمل Eulen على حواسيب خارج المملكة الأردنية الهاشمية، والشركات المذكورة أعلاه تعمل خارجها أيضًا، فتُعالَج بياناتك خارج المملكة. وبعض الدول المعنية لا يوفّر للبيانات الشخصية مستوى الحماية الذي يقرّره القانون الأردني. ولهذا أطلب موافقتك على ذلك عند إنشاء حسابك.",
            },
            { kind: "heading", text: "حين يوجب القانون ذلك" },
            {
              kind: "text",
              text: "لا أقدّم معلومات إلى محكمة أو مدّعٍ عام أو جهة مختصة أخرى إلا حيث يوجب القانون الأردني ذلك أو يجيزه، وبقدر ما يُطلب فقط ودون تجاوز الحد اللازم.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المواد (٩/د) و(١٣) و(١٤) و(١٥/أ/٥).",
            "نظام الإفصاح عن البيانات رقم (٢٨) لسنة ٢٠٢٥، المادتان (٣) و(٤).",
            "قانون الجرائم الإلكترونية رقم (١٧) لسنة ٢٠٢٣، المادة (٣٣).",
            "قانون الأمن السيبراني رقم (١٦) لسنة ٢٠١٩، المادة (٨).",
          ],
        },
        {
          id: "how-long",
          title: "كم أحتفظ بها",
          blocks: [
            {
              kind: "text",
              text: "أحتفظ بما في حسابك ما دام الحساب قائمًا، لأنني أحتاج إليه لأنفّذ ما تطلبه.",
            },
            {
              kind: "text",
              text: "وبعض الأشياء يزول قبل ذلك. الملف الذي أجهّزه لتنزّله يُزال بعد ٧ أيام. والمعلومة التي تحذفها من الذاكرة، ومجموعة البطاقات، وموعد الاختبار، والتقييم الذي تحذفه: تُمحى فورًا.",
            },
            {
              kind: "text",
              text: "وأشياء أخرى تزيلها فتُنحّى جانبًا ولا تُمحى، كي تستطيع استعادتها: المحادثة المؤرشفة، والرسالة المحذوفة، والملف المُزال من مكتبتك، والمستند المحذوف. تبقى إلى أن تطلب مني محوها.",
            },
            {
              kind: "text",
              text: "وبعد أن تحذف حسابك، يبقى ما أحتفظ به مخفيًّا عن الجميع، ليتسنّى التحقق من إساءة الاستخدام والالتزام بالقانون، إلى أن تطلب مني محوه.",
            },
            {
              kind: "text",
              text: "وهناك سجلات يوجب القانون عليّ حفظها في كل الأحوال، كسجلات الخطط والمدفوعات، للمدد التي يحددها قانون التجارة وقانون ضريبة الدخل.",
            },
            {
              kind: "text",
              text: "وما لم يعد يدل على هوية أحد، كأعداد استخدام Eulen، يجوز لي الاحتفاظ به.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادتان (٩/ج) و(١٠).",
            "تعليمات التدابير الأمنية والتقنية والتنظيمية لسنة ٢٠٢٥، المادة (٧).",
            "قانون التجارة رقم (١٢) لسنة ١٩٦٦، المادة (١٩).",
            "قانون ضريبة الدخل رقم (٣٤) لسنة ٢٠١٤، المادة (٢٣).",
          ],
        },
        {
          id: "export-and-delete",
          title: "التصدير والحذف",
          blocks: [
            { kind: "heading", text: "التصدير" },
            {
              kind: "text",
              text: "يمكنك تنزيل ما تصنعه، كل عنصر على حدة: المستند بصيغة Word أو PDF، وجدول البيانات، والشرائح، ومجموعة البطاقات، ومراجعك، ومواعيد اختباراتك في ملف تقويم، والتقرير من محادثة.",
            },
            {
              kind: "text",
              text: "وللحصول على نسخة من كل ما أحتفظ به عنك، راسلني على {email}.",
            },
            { kind: "heading", text: "الحذف" },
            {
              kind: "text",
              text: "يمكنك حذف حسابك من الإعدادات. يُغلق فورًا: يُسجَّل خروجك، ولا يفتحه تسجيل الدخول نفسه بعد ذلك، ولا يمكن استعادته. ويختفي كل ما فيه عن الأنظار: عنك، وعن الآخرين، وعن إجاباتي. وتغادر مجموعاتك الدراسية، وتنتهي خطتك المدفوعة بانتهاء المدة التي دفعت ثمنها، دون استرداد.",
            },
            {
              kind: "text",
              text: "وحذف الحساب لا يمحو بذاته ما أحتفظ به. تُمحى أشياء قليلة فورًا: صورتك، وروابطك ببرامج إدارة المراجع، وعضويتك في المجموعات الدراسية.",
            },
            {
              kind: "text",
              text: "ولمحو الباقي، راسلني على {email} من العنوان الذي سجّلت به. فأمحوه، أو أخفي ما يدل على هويتك فيه بحيث يتعذّر ربطه بك، خلال ١٥ يوم عمل تبدأ من اليوم التالي لوصول طلبك. وإن احتجت إلى مدة أطول لسبب مبرَّر، أجاز لي القانون تمديدها مرة واحدة لمدة مماثلة، وأبلغك بالسبب.",
            },
            {
              kind: "text",
              text: "وتبقى ثلاثة أشياء: السجلات التي يوجب القانون حفظها، كسجلات المدفوعات، والنسخ التي يحتفظ بها أعضاء مجموعاتك الدراسية من المحادثات التي شاركوا فيها، وما لم يعد يدل على هويتك.",
            },
            {
              kind: "text",
              text: "وأطلب كذلك من كل شركة عالجت بياناتك لحسابي أن تمحوها. وإن لم أتمكن من التأكد من أن إحداها فعلت، أخبرتك أيّها هي وكيف تصل إليها.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المواد (٤/ب/١) و(٤/ب/٥) و(٤/ب/٧) و(١٠).",
            "نظام تنظيم حقوق الشخص المعني رقم (٦٨) لسنة ٢٠٢٥، المواد (٢) و(٣/ب) و(٤).",
            "تعليمات التدابير الأمنية والتقنية والتنظيمية لسنة ٢٠٢٥، المادة (٧).",
          ],
        },
        {
          id: "institution",
          title: "إن كانت مؤسستك هي من توفّر خطتك",
          blocks: [
            {
              kind: "text",
              text: "إن انضممت بمفتاح من جامعتك أو من مؤسسة أخرى، فإن شخصًا واحدًا فيها، هو مشرفها، يستطيع أن يرى ثلاثة أشياء عن مقعدك: البريد الإلكتروني الذي تسجّل به الدخول، ويوم تفعيلك المفتاح، ومقدار استخدامك لي على ذلك المقعد.",
            },
            {
              kind: "text",
              text: "ويستطيع المشرف تنزيل هذه القائمة في ملف، ويُسجَّل كل تنزيل.",
            },
            {
              kind: "text",
              text: "ولا يرى المشرف أبدًا ما تسأل عنه أو تكتبه أو تضيفه: لا محادثة، ولا ملف، ولا مستند، ولا شيء مما أتذكّره عنك.",
            },
            {
              kind: "text",
              text: "ومتى تسلّمت مؤسستك هذه المعلومات، صارت تُسأل عمّا تفعله بها، وتقع عليها الواجبات نفسها التي يفرضها القانون عليّ.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادة (٢): تعريف «المتلقي»، والمادة (١٤).",
          ],
        },
        {
          id: "paying",
          title: "الدفع",
          blocks: [
            {
              kind: "text",
              text: "تدفع في صفحة آمنة تديرها شركة دفع، ومنها تدير بطاقتك أيضًا. ولا يصلني رقم بطاقتك كاملًا ولا رمز أمانها.",
            },
            {
              kind: "text",
              text: "ما أحتفظ به هو خطتك، وموعد تجديدها أو انتهائها، وسجلّ شركة الدفع لكل عملية. وقد يتضمن هذا السجل اسمك وعنوان الفوترة كما أدخلتهما في صفحة الدفع، ونوع البطاقة، وآخر أربعة أرقام منها.",
            },
            {
              kind: "text",
              text: "وأحتفظ بهذه السجلات للمدة التي يوجب القانون على المنشآت حفظ دفاترها فيها.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادتان (٦/أ/٥) و(١٥/أ/٦).",
            "قانون التجارة رقم (١٢) لسنة ١٩٦٦، المادة (١٩).",
            "قانون ضريبة الدخل رقم (٣٤) لسنة ٢٠١٤، المادة (٢٣).",
          ],
        },
        {
          id: "protection",
          title: "كيف تُحمى بياناتك",
          blocks: [
            {
              kind: "list",
              items: [
                "كل ما ينتقل بين جهازك وبيني يمرّ عبر اتصال مشفَّر.",
                "يُتحقَّق من كل طلب مقابل حسابك قبل أن يصل إلى عملك، فلا يُعرض عمل شخص على غيره.",
                "تُحفظ ملفاتك في تخزين خاص. والرابط إلى ملف يعمل دقائق معدودة، ولمن يحق له فتحه فقط.",
                "يُفحص الملف الذي تضيفه للتأكد من نوعه الحقيقي، ولا يُشغَّل أبدًا.",
                "تُخزَّن مشفَّرةً الأذونات التي تمنحني إياها لأداة تربطها.",
                "تغيير بريدك الإلكتروني يستلزم التأكيد من العنوانين القديم والجديد. وتغيير كلمة المرور من جلسة مضى عليها أكثر من يوم يستلزم رمزًا يُرسل إلى بريدك.",
                "يمكنك تسجيل الخروج من أجهزتك الأخرى كلّها من الإعدادات.",
                "لا أدوّن ما تسأل عنه أو تضيفه في سجلاتي التقنية.",
              ],
            },
            { kind: "heading", text: "إن حدث خلل" },
            {
              kind: "text",
              text: "إن وقع إخلال بأمن بياناتك وسلامتها من شأنه إحداث ضرر جسيم بك، أبلغتك خلال ٢٤ ساعة من اكتشافه، مع ما يمكنك فعله لحماية نفسك، وأبلغت وحدة حماية البيانات الشخصية خلال ٧٢ ساعة. وأبلّغ المركز الوطني للأمن السيبراني بالحوادث التي تهدد الأمن السيبراني، كما يوجب قانون الأمن السيبراني.",
            },
            {
              kind: "text",
              text: "وإن وجدت ثغرة في أمان Eulen، راسلني على {email}.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المواد (٨/أ) و(٨/ب) و(٩/هـ) و(٢٠).",
            "تعليمات التدابير الأمنية والتقنية والتنظيمية لسنة ٢٠٢٥.",
            "قانون الأمن السيبراني رقم (١٦) لسنة ٢٠١٩، المادة (٨).",
          ],
        },
        {
          id: "device",
          title: "على جهازك",
          blocks: [
            {
              kind: "text",
              text: "لا أضع في متصفحك ملفات تعريف ارتباط. ولا يحمل هذا الموقع ولا التطبيق إعلانات، ولا برمجيات تتتبّعك في مواقع أخرى.",
            },
            {
              kind: "text",
              text: "أداة التحقق من أن من ينشئ الحساب شخص حقيقي تديرها شركة أخرى في صفحات الحساب، وقد تحفظ في متصفحك بيانات خاصة بها لمدة قصيرة.",
            },
            {
              kind: "text",
              text: "يحفظ متصفحك أشياء قليلة ليعمل Eulen: أنك سجّلت الدخول، إلى أن تسجّل الخروج. واختياراتك للّغة والمظهر والصوت. وما كنت تكتبه، إلى أن يُرسل أو تسجّل الخروج.",
            },
            {
              kind: "text",
              text: "ويحفظ كذلك، حتى بعد تسجيل الخروج، الصفحة التي توقفت عندها في كل ملف، برقم الملف لا باسمه ولا بكلماته. ومسح بيانات Eulen من متصفحك يزيل ذلك كلّه.",
            },
            {
              kind: "text",
              text: "لا أطلب موقعك الجغرافي ولا الكاميرا ولا الميكروفون، ولا أرسل إشعارات عبر متصفحك.",
            },
            {
              kind: "text",
              text: "تُقرأ منطقتك الزمنية من جهازك مرة واحدة، لتتبع أيامك وتذكيراتك توقيتك. وبعدها لا يغيّرها أحد سواك.",
            },
            {
              kind: "text",
              text: "ويتذكّر هذا الموقع على جهازك أنك زرته من قبل، ليحسن استقبالك. ولا يرسل ذلك إلى أي مكان.",
            },
          ],
          law: ["قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادة (٩/أ)."],
        },
        {
          id: "rights",
          title: "حقوقك، وأن تسألني عن بياناتك",
          blocks: [
            {
              kind: "text",
              text: "يمنحك القانون هذه الحقوق على بياناتك الشخصية، وممارستها لا تكلّفك شيئًا.",
            },
            {
              kind: "terms",
              rows: [
                {
                  term: "العلم والحصول على نسخة",
                  text: "أن تعلم ما أحتفظ به عنك، وتطّلع عليه، وتحصل على نسخة منه.",
                },
                {
                  term: "سحب الموافقة",
                  text: "أن تسحب موافقة منحتها، في أي وقت، بمراسلتي على {email}. والسحب لا يُبطل ما تمّ قبله، ولا يوقف ما يستند إلى أساس قانوني آخر. ولا يمكن تشغيل Eulen دون معالجة خارج المملكة، فسحب تلك الموافقة يعني إغلاق حسابك.",
                },
                {
                  term: "التصحيح",
                  text: "أن تصحّح ما أحتفظ به أو تكمله أو تحدّثه. ومعظمه تستطيع تغييره بنفسك من الإعدادات.",
                },
                {
                  term: "تخصيص المعالجة",
                  text: "أن تُحصر معالجة بياناتك في نطاق محدد.",
                },
                {
                  term: "المحو",
                  text: "أن تُمحى بياناتك أو يُخفى ما يدل على هويتك فيها، وفق أحكام القانون. وجزء «التصدير والحذف» يبيّن الطريقة.",
                },
                {
                  term: "الاعتراض",
                  text: "أن تعترض على معالجة بياناتك أو على ما أستنتجه عنك، إن لم يكن ضروريًّا لغرضه، أو زاد على متطلباته، أو كان تمييزيًّا أو مجحفًا أو مخالفًا للقانون.",
                },
                {
                  term: "النقل",
                  text: "أن تُنقل نسخة من بياناتك إلى جهة أخرى تكون مسؤولة عنها.",
                },
                {
                  term: "العلم بأي إخلال",
                  text: "أن تعلم بأي خرق أو إخلال بأمن بياناتك وسلامتها.",
                },
              ],
            },
            { kind: "heading", text: "كيف تطلب" },
            {
              kind: "text",
              text: "راسلني على {email} من بريد حسابك، وبيّن ما تطلبه. أؤكد لك استلام الطلب. وقد أطلب منك ما يثبت أن الطلب طلبك، أو أن تملأ نموذجًا قصيرًا، كما ينص القانون.",
            },
            {
              kind: "text",
              text: "أنفّذ الطلب خلال ١٥ يوم عمل تبدأ من اليوم التالي لوصوله. وإن احتجت إلى مدة أطول لسبب مبرَّر، أجاز لي القانون تمديدها مرة واحدة لمدة مماثلة، وأبلغك بالسبب.",
            },
            {
              kind: "text",
              text: "وإن كانت لديك إعاقة تجعل تقديم الطلب أصعب، فأخبرني بما تحتاج إليه وأرتّبه لك.",
            },
            { kind: "heading", text: "إن أردت تقديم شكوى" },
            {
              kind: "text",
              text: "راسلني على {email} واذكر أنها شكوى. أمنحها رقمًا مرجعيًّا وأردّ عليها خلال ١٠ أيام تبدأ من اليوم التالي لتقديمها، بلغة واضحة.",
            },
            {
              kind: "text",
              text: "وإن لم تقتنع بردّي، أو انقضت الأيام العشرة دون ردّ، فلك أن ترفع شكواك إلى وحدة حماية البيانات الشخصية في وزارة الاقتصاد الرقمي والريادة. ولك في كل حال أن تلجأ إلى القضاء.",
            },
          ],
          law: [
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المواد (٤) و(٨/ج) و(٨/د) و(٨/و).",
            "نظام تنظيم حقوق الشخص المعني رقم (٦٨) لسنة ٢٠٢٥، المواد (٣) و(٧) و(٨).",
            "نظام تنظيم آليات وإجراءات عمل وحدة حماية البيانات الشخصية رقم (٩٥) لسنة ٢٠٢٥، المادة (٤).",
          ],
        },
        {
          id: "age",
          title: "السن",
          blocks: [
            {
              kind: "text",
              text: "Eulen لمن أتمّ الثامنة عشرة من عمره، وهي السن التي تكتمل بها في القانون الأردني أهلية الشخص للتصرف عن نفسه. وعند إنشاء حسابك أطلب منك تأكيد ذلك.",
            },
            {
              kind: "text",
              text: "إن كنت دون الثامنة عشرة، فأرجو ألّا تنشئ حسابًا. وإن علمت أن حسابًا يعود لمن هو دون الثامنة عشرة، أغلقته.",
            },
          ],
          law: [
            "القانون المدني رقم (٤٣) لسنة ١٩٧٦، المادة (٤٣).",
            "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادة (٥/أ/٤).",
          ],
        },
        {
          id: "laws",
          title: "التشريعات التي تستند إليها هذه الصفحة",
          blocks: [
            {
              kind: "text",
              text: "هذه تشريعات المملكة الأردنية الهاشمية التي تستند إليها هذه الصفحة، كلٌّ منها بتعديلاته.",
            },
            {
              kind: "terms",
              rows: [
                {
                  term: "دستور المملكة الأردنية الهاشمية",
                  text: "يحمي حرمة الحياة الخاصة وسرية المراسلات ووسائل الاتصال (المادتان ٧ و١٨).",
                },
                {
                  term: "قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣",
                  text: "القانون الأساسي: متى تجوز معالجة البيانات الشخصية، وحقوقك، وواجباتي بصفتي «المسؤول».",
                },
                {
                  term: "نظام تنظيم حقوق الشخص المعني رقم (٦٨) لسنة ٢٠٢٥",
                  text: "كيف تمارس حقوقك، والمدة المتاحة لي للتنفيذ، وكيف تُعالَج الشكاوى.",
                },
                {
                  term: "نظام الإفصاح عن البيانات رقم (٢٨) لسنة ٢٠٢٥",
                  text: "متى يجوز الإفصاح عن البيانات، ولمن.",
                },
                {
                  term: "نظام تنظيم آليات وإجراءات عمل وحدة حماية البيانات الشخصية رقم (٩٥) لسنة ٢٠٢٥",
                  text: "كيف تتلقى الوحدة الشكاوى وتنظر فيها.",
                },
                {
                  term: "تعليمات التدابير الأمنية والتقنية والتنظيمية لسنة ٢٠٢٥",
                  text: "التدابير التي يتخذها المسؤول لحماية البيانات، وكيف يتم المحو.",
                },
                {
                  term: "قانون الأمن السيبراني رقم (١٦) لسنة ٢٠١٩",
                  text: "إبلاغ المركز الوطني للأمن السيبراني بالحوادث الأمنية.",
                },
                {
                  term: "قانون الجرائم الإلكترونية رقم (١٧) لسنة ٢٠٢٣",
                  text: "يجرّم الدخول غير المشروع إلى الأنظمة والبيانات، ويحدد الأوامر التي يصدرها المدّعي العام أو المحكمة.",
                },
                {
                  term: "قانون المعاملات الإلكترونية رقم (١٥) لسنة ٢٠١٥",
                  text: "يمنح السجلات الإلكترونية، والاتفاقات المبرمة إلكترونيًّا، أثرها القانوني.",
                },
                {
                  term: "قانون التجارة رقم (١٢) لسنة ١٩٦٦",
                  text: "مدة حفظ الدفاتر التجارية (المادة ١٩).",
                },
                {
                  term: "قانون ضريبة الدخل رقم (٣٤) لسنة ٢٠١٤",
                  text: "مدة حفظ السجلات الضريبية (المادة ٢٣).",
                },
                {
                  term: "القانون المدني رقم (٤٣) لسنة ١٩٧٦",
                  text: "سن الرشد واكتمال الأهلية (المادة ٤٣).",
                },
              ],
            },
          ],
          law: ["قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادة (٨/ج)."],
        },
        {
          id: "changes",
          title: "التغييرات، وأي النصين يُعتمد",
          blocks: [
            {
              kind: "text",
              text: "حين تتغير هذه الصفحة يتغير التاريخ في أعلاها. وإن مسّ التغيير ما أفعله ببياناتك مساسًا مؤثّرًا، أبلغتك قبل أن يسري، وحيث يشترط القانون موافقتك طلبتها.",
            },
            {
              kind: "text",
              text: "هذه الصفحة مكتوبة بالعربية والإنجليزية. وإن اختلف النصان، فالمعتمد هو النص العربي.",
            },
            {
              kind: "text",
              text: "هذه الصفحة للشرح. وسياسة الخصوصية والشروط هما النصان القانونيان: فإن اختلفت هذه الصفحة عنهما، فهما المعتمدان.",
            },
          ],
          law: ["قانون حماية البيانات الشخصية رقم (٢٤) لسنة ٢٠٢٣، المادتان (٥/ب/٢) و(٨/ج)."],
        },
      ],
    },
    texts: {
      heading: "النصوص القانونية",
      text: "هذه الصفحة هي الشرح الواضح. وهذان هما النصان نفساهما.",
      links: [
        { label: "سياسة الخصوصية", href: "/ar/privacy" },
        { label: "الشروط", href: "/ar/terms" },
      ],
    },
  },
};
