/// <reference lib="dom" />
/**
 * Makes the reader's test files (e2e/fixtures/reader/*.pdf), committed beside this script so every test
 * reads the same bytes: `node e2e/fixtures/reader/make.ts`. Chromium prints them from HTML, which gives
 * real PDFs with a text layer, embedded fonts (Latin and Arabic), an outline from the headings and a
 * link annotation, as a word processor's export has. A scan (pictures of pages, no text) is printed
 * from pictures of text, and a damaged file is a real one cut short. A password-protected file needs
 * an encrypting writer, which Chromium is not: `protected.pdf` is written by `pypdf`
 * (`uv run --with pypdf==6.1.1 python e2e/fixtures/reader/protect.py`).
 */
import { writeFileSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const here = new URL(".", import.meta.url);
const out = (name: string) => new URL(name, here);

/** The sentence a citation in the tests quotes, on the lecture's third page. */
export const CITED =
  "The efficiency of a Carnot engine depends only on the temperatures of its two reservoirs.";

const lecturePages = [
  `<h1>Lecture 4: Thermodynamics</h1>
   <p>This lecture introduces the laws of thermodynamics and the engines that obey them.</p>
   <p>Further reading: <a href="https://example.org/thermodynamics">example.org/thermodynamics</a>.</p>`,
  `<h2>1. The first law</h2>
   <p>Energy is neither created nor destroyed. The change in a system's internal energy equals the heat
   added to it minus the work it does on its surroundings.</p>`,
  `<h2>2. Heat engines</h2>
   <p>A heat engine takes heat from a hot reservoir, turns part of it into work, and gives the rest to a
   cold reservoir. ${CITED} No engine working between the same two reservoirs can do better.</p>`,
  `<h2>3. Entropy</h2>
   <p>Entropy measures how many arrangements of a system's parts give the same state. In an isolated
   system it never decreases.</p>`,
  `<h2>4. The third law</h2>
   <p>As a system approaches absolute zero, its entropy approaches a constant minimum.</p>`,
  `<h2>Summary</h2>
   <p>Energy is conserved; entropy grows; efficiency is bounded by temperature.</p>`,
];

const arabicPages = [
  `<h1>المحاضرة الرابعة: الديناميكا الحرارية</h1>
   <p>تقدّم هذه المحاضرة قوانين الديناميكا الحرارية والآلات التي تخضع لها، مثل محرك Carnot.</p>`,
  `<h2>١. القانون الأول</h2>
   <p>الطاقة لا تفنى ولا تُستحدث. يساوي التغير في الطاقة الداخلية للنظام الحرارةَ المضافة إليه ناقصًا الشغل الذي يبذله.</p>
   <p>تعتمد كفاءة محرك كارنو على درجتي حرارة مستودعيه فقط، وتبلغ نحو 40% في هذا المثال.</p>`,
  `<h2>٢. الإنتروبيا</h2>
   <p>لا تتناقص الإنتروبيا في نظام معزول أبدًا.</p>`,
];

function page(body: string, direction: "ltr" | "rtl", language: string): string {
  return `<section lang="${language}" dir="${direction}" style="break-after: page">${body}</section>`;
}

function htmlOf(pages: string[], direction: "ltr" | "rtl", language: string): string {
  return `<!doctype html><html lang="${language}" dir="${direction}"><head><meta charset="utf-8">
    <style>
      body { font-family: Arial, "Segoe UI", sans-serif; font-size: 14pt; line-height: 1.5; margin: 0; }
      h1 { font-size: 24pt; } h2 { font-size: 18pt; }
      section:last-child { break-after: auto; }
    </style></head><body>${pages.map((body) => page(body, direction, language)).join("")}</body></html>`;
}

const browser = await chromium.launch();
const context = await browser.newContext();
const tab = await context.newPage();

async function print(name: string, html: string) {
  await tab.setContent(html, { waitUntil: "load" });
  const pdf = await tab.pdf({
    format: "A4",
    printBackground: true,
    outline: true,
    tagged: true,
    margin: { top: "2cm", bottom: "2cm", left: "2cm", right: "2cm" },
  });
  writeFileSync(out(name), pdf);
  return pdf;
}

const lecture = await print("lecture.pdf", htmlOf(lecturePages, "ltr", "en"));
await print("arabic.pdf", htmlOf(arabicPages, "rtl", "ar"));

// A long file, for paging through hundreds of pages without drawing them all.
await print(
  "long.pdf",
  htmlOf(
    Array.from(
      { length: 240 },
      (_, index) => `<h2>Page ${index + 1}</h2><p>Section ${index + 1} of the long reader.</p>`,
    ),
    "ltr",
    "en",
  ),
);

// A scan: each page a picture of its words, with no text a reader could select or search.
await tab.setContent(`<canvas id="c" width="1240" height="1754"></canvas>`);
const pictures = await tab.evaluate(
  (lines: string[]) => {
    const canvas = document.querySelector("canvas");
    const pen = canvas?.getContext("2d");
    if (canvas === null || pen === null || pen === undefined) throw new Error("No canvas");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = "#111";
    pen.font = "48px serif";
    lines.forEach((line, index) => pen.fillText(line, 120, 200 + index * 80));
    return canvas.toDataURL("image/png");
  },
  ["Scanned page", "These words are a picture,", "not text."],
);
await tab.setContent(
  `<!doctype html><html><body style="margin:0"><img src="${pictures}" style="width:100%"></body></html>`,
  { waitUntil: "load" },
);
writeFileSync(out("scan.pdf"), await tab.pdf({ format: "A4", printBackground: true }));

// A damaged file: a real PDF cut off after its first kilobytes, so its cross-reference table is gone.
writeFileSync(out("damaged.pdf"), lecture.subarray(0, 4096));

await browser.close();
// Read back, so a failed write is a failure here.
for (const name of ["lecture.pdf", "arabic.pdf", "long.pdf", "scan.pdf", "damaged.pdf"]) {
  readFileSync(out(name));
}
