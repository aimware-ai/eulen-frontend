import type { Scenario } from "./scenario";
import { councilSteps, researchSteps } from "./steps";

/*
 * The hero's seven English conversations (docs/design/39-site-hero-and-footer.md §2.1), written by the
 * team as faithful simulations of what Eulen does: five study moments, one Deep Research run and one
 * Council session. The sources are described, never real titles quoted with words their authors did not
 * write; the facts the answers state are accurate. The Arabic conversations are written on their own,
 * not translated (scenarios-ar.ts), and share these slots one for one.
 */

const LECTURE = "Thermodynamics – Lecture 7";
const READER = "Sociology 101 – Course reader";
const STATS = "Statistics for the Social Sciences";

export const SCENARIOS_EN: readonly Scenario[] = [
  {
    id: "exam",
    mode: "chat",
    question:
      "My thermodynamics exam is on Thursday. From these slides, what will they most likely ask about entropy? Then test me.",
    files: [{ name: "Thermodynamics – Lecture 7.pdf", size: 3_145_728 }],
    status: ["files"],
    answer: `From your slides, three ideas carry most of the weight, and exam questions tend to be built on them.

**1. Entropy change along a reversible path.** Your lecture defines ΔS = ∫ dQ/T and stresses that you integrate along a *reversible* path, even when the real process isn't one [1].

**2. The second law as an inequality.** For an isolated system ΔS ≥ 0, with equality only for reversible processes [2]. Expect a "which of these processes could happen?" question.

**3. Entropy of an ideal gas.** Slide 12 gives ΔS = nCᵥ ln(T₂/T₁) + nR ln(V₂/V₁), the formula most problems on this topic use [3].

**Try these two:**

1. One mole of an ideal gas doubles its volume at constant temperature. What is ΔS of the gas, and why doesn't it matter whether the expansion was reversible?
2. A hot metal block is dropped into a cold lake. Without numbers, explain why the total entropy must rise.

Send me your answers and I'll go through them with you.`,
    citations: [
      {
        n: 1,
        kind: "file",
        title: LECTURE,
        page: 4,
        quote:
          "To find ΔS between two states, integrate dQ/T along any reversible path joining them.",
      },
      {
        n: 2,
        kind: "file",
        title: LECTURE,
        page: 9,
        quote: "For an isolated system ΔS ≥ 0; the equality holds only for reversible processes.",
      },
      {
        n: 3,
        kind: "file",
        title: LECTURE,
        page: 12,
        quote: "Ideal gas: ΔS = nCv ln(T2/T1) + nR ln(V2/V1).",
      },
    ],
  },
  {
    id: "passage",
    mode: "chat",
    question:
      "I don't get this line from my reader: “anomie arises when the regulative norms of society fail to keep pace with changing aspirations.” What does it actually mean?",
    scopes: [{ label: READER, kind: "library_item" }],
    status: ["sources"],
    answer: `It means people feel lost when what they're encouraged to *want* changes faster than the rules that tell them *how much is enough*.

Every society quietly sets limits on what it's reasonable to hope for: how much to earn, how fast to rise. Durkheim's point, as your reader puts it, is that those limits are what keep desire in check [1]. When something shakes them loose, a sudden crash or a sudden boom, hopes are no longer anchored to anything, and that unanchored state is anomie [2].

**A picture that helps:** imagine a game whose scoring rules change every round. You'd keep playing, but you'd never know whether you were winning, and that's exhausting. Anomie is that feeling across a whole society.

The next pages of your reader tie this to Durkheim's study of suicide, where rates rose in times of sudden prosperity as well as in crises [3]. That's the example your tutor will most likely expect.`,
    citations: [
      {
        n: 1,
        kind: "library",
        title: READER,
        page: 143,
        quote: "Society alone can set limits on desires that would otherwise know no bounds.",
      },
      {
        n: 2,
        kind: "library",
        title: READER,
        page: 144,
        quote:
          "When the old limits no longer hold and new ones are not yet fixed, aspirations become boundless.",
      },
      {
        n: 3,
        kind: "library",
        title: READER,
        page: 145,
        quote:
          "Suicide rates rose not only in economic crises but in periods of sudden prosperity.",
      },
    ],
  },
  {
    id: "assignment",
    mode: "chat",
    question:
      "My lab report on enzyme kinetics is due tomorrow. How should I structure the discussion section?",
    status: ["sources"],
    answer: `A strong discussion answers four questions, in this order. Here's how they fit an enzyme kinetics lab.

**1. What did you find?** Open with your key values, Km and Vmax, in a sentence or two, without repeating the results section [1].

**2. What do they mean?** Interpret them. A low Km means the enzyme reaches half its top speed at a low substrate concentration, so it binds the substrate tightly [2]. Say whether your data followed a Michaelis–Menten curve.

**3. How do they compare?** Set your values beside published ones for the same enzyme and explain any gap honestly: temperature, pH and pipetting are the usual suspects [1].

**4. What are the limits, and what next?** Name your largest source of error and one change that would reduce it [3].

Aim for about a page, and write it in your own words. Send me your draft and I'll show you where the argument is thin.`,
    citations: [
      {
        n: 1,
        kind: "web",
        title: "Writing the discussion of a lab report",
        site: "University writing guide",
        quote:
          "Interpret your results, compare them with published values, and explain any discrepancies.",
      },
      {
        n: 2,
        kind: "web",
        title: "Michaelis–Menten kinetics",
        site: "Open biochemistry textbook",
        quote:
          "Km is the substrate concentration at which the reaction runs at half its maximum rate.",
      },
      {
        n: 3,
        kind: "web",
        title: "Common sources of error in enzyme assays",
        site: "Laboratory methods handbook",
        quote:
          "Small errors in temperature or pipetted volume change measured rates more than expected.",
      },
    ],
  },
  {
    id: "unasked",
    mode: "chat",
    question: "This is probably a dumb question, but what does a p-value actually mean?",
    status: ["sources"],
    answer: `It isn't a dumb question. It's one of the most misunderstood ideas in statistics, and plenty of researchers get it wrong.

A p-value answers one narrow question: **if nothing interesting were going on, how surprising would my data be?** [1]

**An example.** You suspect a coin is biased, so you flip it 100 times and get 62 heads. If the coin were fair, 62 or more heads would happen only about 1% of the time. That 1% is the p-value. A small value means your result would be unusual under the boring explanation, which gives you a reason to doubt it [2].

**What it is not:** it isn't the probability that your hypothesis is true, and a p-value above 0.05 doesn't prove there's no effect [3].

Want to see how this works in a t-test from your course?`,
    citations: [
      {
        n: 1,
        kind: "library",
        title: STATS,
        page: 211,
        quote:
          "The p-value is the probability of results at least this extreme if the null hypothesis were true.",
      },
      {
        n: 2,
        kind: "library",
        title: STATS,
        page: 214,
        quote: "A small p-value indicates the data would be unusual under the null hypothesis.",
      },
      {
        n: 3,
        kind: "library",
        title: STATS,
        page: 219,
        quote:
          "A p-value is not the probability that the hypothesis is true, and non-significance is not proof of no effect.",
      },
    ],
  },
  {
    id: "courses",
    mode: "chat",
    question:
      "Which of my readings this week talk about climate policy? I'm taking Economics 201 and Political Science 110.",
    scopes: [
      { label: "Economics 201", kind: "course_context" },
      { label: "Political Science 110", kind: "course_context" },
    ],
    status: ["sources"],
    answer: `Three of this week's readings touch on climate policy, from two different angles.

**Economics 201: how to price the problem**
- *Externalities and market failure* makes the case for a carbon tax: polluters don't pay for the damage they cause, so the market produces too much of it [1].

**Political Science 110: why agreement is hard**
- *Collective action problems* explains why countries hesitate: each pays the full cost of cutting its emissions, while the benefit is shared by everyone [2].
- This week's case study shows how pledge-and-review agreements try to get around that [3].

**Where to start:** read the economics chapter first. It gives you the *what*, and the two politics readings explain why the *what* is so hard to deliver. Together they'd make a strong essay on carbon pricing.`,
    citations: [
      {
        n: 1,
        kind: "library",
        title: "Principles of Economics – Externalities and market failure",
        page: 231,
        quote:
          "When producers do not bear the full cost of pollution, the market produces more of it than is efficient.",
      },
      {
        n: 2,
        kind: "library",
        title: "Collective action problems",
        page: 18,
        quote: "Each state bears the full cost of abatement while the benefits are shared by all.",
      },
      {
        n: 3,
        kind: "library",
        title: "Case study: pledges and international climate agreements",
        page: 4,
        quote:
          "Pledge-and-review systems let each country set its own target and submit it to collective scrutiny.",
      },
    ],
  },
  {
    id: "research",
    mode: "research",
    question: "How strong is the evidence that microplastics harm human health?",
    steps: researchSteps([
      {
        text: "How much microplastic do people take in, and how?",
        query: "human microplastic intake food water air estimates",
        sources: [
          "Estimating human intake of microplastics: a review",
          "Microplastics in drinking water: a health agency assessment",
        ],
        note: "Exposure is near universal, but intake estimates vary widely between methods.",
        state: "supported",
      },
      {
        text: "Where in the body have they been found?",
        query: "microplastics detected human blood placenta tissue",
        sources: [
          "Plastic particles measured in human blood",
          "Microplastics found in human placental tissue",
        ],
        note: "Particles have been measured in blood and in the placenta.",
        state: "supported",
      },
      {
        text: "What harm has been seen in animals and cells?",
        query: "micro nanoplastics toxicity rodent cell studies inflammation",
        sources: ["Toxicity of micro- and nanoplastics in laboratory models: a review"],
        note: "Inflammation and oxidative stress, mostly at doses above typical exposure.",
        state: "supported",
      },
      {
        text: "Is there evidence of harm in people?",
        query: "microplastics human health outcomes observational study",
        sources: ["Microplastics in arterial plaque and later cardiovascular events"],
        note: "One observational study finds an association; causation is not established.",
        state: "open",
      },
    ]),
    answer: `## The short answer
Microplastics are almost certainly in all of us, but whether they harm health at the levels people are exposed to is **not yet established**. The evidence is strong for exposure, suggestive in animals, and only beginning in people.

## What's well established
- **Exposure is widespread.** People take in microplastics through food, drinking water and air, although estimates of how much differ widely depending on the method [1][2].
- **They reach our tissues.** Particles have been measured in human blood and in the placenta [3][4].

## What's suggestive
- In laboratory animals and cell cultures, micro- and nanoplastics cause **inflammation and oxidative stress**, though often at doses well above what people typically encounter [5].

## What's uncertain
- The clearest human signal so far is observational: people whose arterial plaque contained microplastics had more heart attacks and strokes in the following years [6]. That is an **association, not proof of cause**; other differences between the groups could explain it.

## How to read the evidence
The honest position is *concern without proof*. If you write about it, keep three things apart: exposure (strong), plausibility of harm (moderate) and demonstrated harm in people (not yet shown), and say which studies support each.`,
    citations: [
      {
        n: 1,
        kind: "web",
        title: "Estimating human intake of microplastics: a review",
        site: "Environmental science journal",
        quote: "Estimated annual intake varies by more than an order of magnitude between studies.",
      },
      {
        n: 2,
        kind: "web",
        title: "Microplastics in drinking water: a health agency assessment",
        site: "Public health agency report",
        quote: "Current data are insufficient to determine the risk to human health.",
      },
      {
        n: 3,
        kind: "web",
        title: "Plastic particles measured in human blood",
        site: "Environmental health journal",
        quote: "Plastic particles were quantifiable in the blood of most donors tested.",
      },
      {
        n: 4,
        kind: "web",
        title: "Microplastics found in human placental tissue",
        site: "Environmental health journal",
        quote: "Microplastic fragments were identified in human placentas.",
      },
      {
        n: 5,
        kind: "web",
        title: "Toxicity of micro- and nanoplastics in laboratory models: a review",
        site: "Toxicology journal",
        quote: "Effects were frequently observed at concentrations exceeding environmental levels.",
      },
      {
        n: 6,
        kind: "web",
        title: "Microplastics in arterial plaque and later cardiovascular events",
        site: "Medical journal",
        quote:
          "Patients with detectable plastics in plaque had a higher risk of heart attack, stroke or death.",
      },
    ],
  },
  {
    id: "council",
    mode: "council",
    question: "Should I switch from biology to computer science after my first year?",
    steps: councilSteps(
      [
        {
          perspective: "practical",
          conclusion: "Switching now costs about a semester; in third year it could cost a year.",
        },
        {
          perspective: "precision",
          conclusion: "Check which of your credits transfer first: that decides the real cost.",
        },
        {
          perspective: "skeptic",
          conclusion:
            "Make sure you're moving toward computing, not away from one hard biology term.",
        },
        {
          perspective: "lateral",
          conclusion:
            "A computing minor, or computational biology, might give you both without choosing.",
        },
      ],
      [
        {
          perspective: "skeptic",
          note: "The transfer rules matter most: they change the cost more than anything else.",
        },
        { perspective: "precision", note: null },
        { perspective: "lateral", note: null },
        { perspective: "practical", note: null },
      ],
    ),
    answer: `**It's a reasonable move, and the timing is on your side, but test the reason before you commit.**

The four views agreed on more than they disagreed:

- **It's cheapest now.** Switching after first year usually costs about a semester; waiting until third year could cost a full year (practical).
- **The rules set the price.** Find out which of your credits transfer before you decide; that one fact changes the cost the most (precision).
- **It may not be all or nothing.** A computing minor or a double major could give you the skills without leaving biology, and computational biology sits right between the two (lateral).
- **Be sure of the why.** If one hard term is the reason, a new subject may not fix it (skeptic).

**This week:** ask your advisor which credits carry over, take an introductory programming course, and notice whether you're enjoying it or just relieved to be out of biology. That will tell you more than any list of pros and cons.`,
    citations: [],
  },
];
